import { Bot, GrammyError, HttpError } from 'grammy';
import type { AppConfig } from '../config';
import type { NovaPoshtaService } from '../novaposhta/service';
import type { OrdersService } from '../orders/service';
import { logger } from '../utils/logger';
import { RateLimiter } from '../utils/rateLimit';
import { registerCommands } from './commands';
import { authMiddleware, rateLimitMiddleware } from './middleware';

export interface BuildBotDeps {
  config: AppConfig;
  novaPoshta: NovaPoshtaService;
  orders: OrdersService;
}

export function buildBot(deps: BuildBotDeps): Bot {
  const bot = new Bot(deps.config.telegram.token);
  const limiter = new RateLimiter(deps.config.rateLimitPerMinute, 60_000);

  bot.use(authMiddleware(deps.config));
  bot.use(rateLimitMiddleware(limiter));

  registerCommands(bot, deps);

  bot.catch((err) => {
    const e = err.error;
    if (e instanceof GrammyError) {
      logger.error({ description: e.description, code: e.error_code }, 'Telegram API error');
    } else if (e instanceof HttpError) {
      logger.error({ err: e.message }, 'Telegram transport error');
    } else {
      logger.error({ err: e instanceof Error ? e.message : String(e) }, 'Unknown bot error');
    }
  });

  return bot;
}

export async function configureBotCommands(bot: Bot): Promise<void> {
  await bot.api.setMyCommands([
    { command: 'ttn', description: 'Создать ТТН по тексту заказа' },
    { command: 'last', description: 'Последние 5 ТТН' },
    { command: 'status', description: 'Проверить статус: /status <номер>' },
    { command: 'help', description: 'Формат заказа и команды' },
    { command: 'start', description: 'Описание бота' },
  ]);
}
