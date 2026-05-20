import type { Bot, Context } from 'grammy';
import { AppError } from '../errors';
import type { NovaPoshtaService } from '../novaposhta/service';
import type { OrdersService } from '../orders/service';
import { parseOrderText } from '../orders/parser';
import { buildValidationError, validateDraft } from '../orders/validator';
import type { AppConfig } from '../config';
import { logger } from '../utils/logger';
import {
  formatError,
  formatHelp,
  formatLast,
  formatStart,
  formatStatus,
  formatSuccess,
} from './formatter';

export interface CommandDeps {
  config: AppConfig;
  novaPoshta: NovaPoshtaService;
  orders: OrdersService;
}

export function registerCommands(bot: Bot, deps: CommandDeps): void {
  bot.command('start', async (ctx) => {
    await replyHtml(ctx, formatStart());
  });

  bot.command('help', async (ctx) => {
    await replyHtml(ctx, formatHelp());
  });

  bot.command('last', async (ctx) => {
    const ttns = await deps.orders.last(5);
    await replyHtml(ctx, formatLast(ttns));
  });

  bot.command('status', async (ctx) => {
    const arg = (ctx.match ?? '').toString().trim();
    if (!arg) {
      await replyHtml(ctx, 'Использование: <code>/status 20451234567890</code>');
      return;
    }
    const ttnNumber = arg.split(/\s+/)[0];
    const known = await deps.orders.findByNumber(ttnNumber);
    if (!known) {
      await replyHtml(
        ctx,
        '⚠️ Эта ТТН не создавалась через бота. Я могу проверять статус только своих ТТН (нужен телефон получателя).',
      );
      return;
    }
    try {
      const status = await deps.novaPoshta.trackDocument(
        ttnNumber,
        known.recipientPhone,
      );
      if (!status) {
        await replyHtml(ctx, 'Нова Пошта не вернула статус для этой ТТН.');
        return;
      }
      await replyHtml(ctx, formatStatus(status));
    } catch (e) {
      await handleError(ctx, e);
    }
  });

  bot.command('ttn', async (ctx) => {
    const text = ctx.message?.text ?? ctx.channelPost?.text ?? '';
    try {
      const draft = parseOrderText(text);
      const validation = validateDraft(draft);
      if (!validation.ok || !validation.order) {
        throw buildValidationError(validation);
      }

      await deps.orders.assertNoDuplicate(validation.order);

      const result = await deps.novaPoshta.createTtn({
        order: validation.order,
        sender: deps.config.novaPoshta.sender,
      });

      await deps.orders.saveTtn({
        ttnNumber: result.ttnNumber,
        telegramUserId: BigInt(ctx.from!.id),
        telegramChatId: BigInt(ctx.chat!.id),
        order: validation.order,
        cityRef: result.cityRef,
        warehouseRef: result.warehouseRef,
        rawRequest: result.rawRequest,
        rawResponse: result.rawResponse,
      });

      logger.info(
        {
          ttn: result.ttnNumber,
          userId: ctx.from?.id,
          chatId: ctx.chat?.id,
        },
        'TTN created',
      );

      await replyHtml(
        ctx,
        formatSuccess({
          order: validation.order,
          ttnNumber: result.ttnNumber,
          mock: deps.config.novaPoshta.mock,
        }),
      );
    } catch (e) {
      await handleError(ctx, e);
    }
  });
}

async function handleError(ctx: Context, e: unknown): Promise<void> {
  if (e instanceof AppError) {
    logger.warn(
      { err: e.message, name: e.name, userId: ctx.from?.id },
      'Handled app error',
    );
    await replyHtml(ctx, formatError(e.toHuman()));
    return;
  }
  const msg = e instanceof Error ? e.message : String(e);
  logger.error({ err: msg }, 'Unhandled error in command');
  await replyHtml(
    ctx,
    formatError({
      reason: 'Внутрішня помилка бота.',
      suggestion: 'Спробуй ще раз. Якщо помилка повторюється — повідом адміністратора.',
    }),
  );
}

async function replyHtml(ctx: Context, html: string): Promise<void> {
  try {
    await ctx.reply(html, {
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      reply_parameters: ctx.message?.message_id
        ? { message_id: ctx.message.message_id }
        : undefined,
    });
  } catch (e) {
    logger.warn({ err: (e as Error).message }, 'Failed to send Telegram reply');
  }
}
