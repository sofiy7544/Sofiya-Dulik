import type { Context, MiddlewareFn } from 'grammy';
import type { AppConfig } from '../config';
import { logger } from '../utils/logger';
import type { RateLimiter } from '../utils/rateLimit';

/**
 * Allow only whitelisted user IDs.
 * If ALLOWED_CHAT_ID is set, also restrict to that chat.
 * Unauthorized users get a one-line reply; bots / channel posts are ignored.
 */
export function authMiddleware(config: AppConfig): MiddlewareFn<Context> {
  return async (ctx, next) => {
    const userId = ctx.from?.id;
    const chatId = ctx.chat?.id;

    if (!userId || ctx.from?.is_bot) return;

    if (config.telegram.allowedChatId !== undefined && chatId !== undefined) {
      if (BigInt(chatId) !== config.telegram.allowedChatId) {
        logger.debug({ chatId }, 'Ignored message from non-allowed chat');
        return;
      }
    }

    if (!config.telegram.allowedUserIds.has(BigInt(userId))) {
      logger.warn(
        { userId, username: ctx.from?.username, chatId },
        'Unauthorized user tried to use the bot',
      );
      try {
        await ctx.reply('⛔ Нет доступа.', {
          reply_parameters: ctx.message?.message_id
            ? { message_id: ctx.message.message_id }
            : undefined,
        });
      } catch {
        /* ignore — bot might not have permission to reply in this chat */
      }
      return;
    }

    return next();
  };
}

export function rateLimitMiddleware(limiter: RateLimiter): MiddlewareFn<Context> {
  return async (ctx, next) => {
    const userId = ctx.from?.id;
    if (!userId) return next();
    const { allowed, retryAfterMs } = limiter.tryConsume(String(userId));
    if (!allowed) {
      const seconds = Math.ceil(retryAfterMs / 1000);
      await ctx.reply(`⏳ Слишком часто. Попробуй через ${seconds} с.`, {
        reply_parameters: ctx.message?.message_id
          ? { message_id: ctx.message.message_id }
          : undefined,
      });
      return;
    }
    return next();
  };
}
