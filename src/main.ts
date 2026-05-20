import { PrismaClient } from '@prisma/client';
import { loadConfig } from './config';
import { logger } from './utils/logger';
import { NovaPoshtaClient } from './novaposhta/client';
import { NovaPoshtaService } from './novaposhta/service';
import { OrdersService } from './orders/service';
import { buildBot, configureBotCommands } from './bot';

async function main(): Promise<void> {
  const config = loadConfig();
  logger.info(
    {
      nodeEnv: config.nodeEnv,
      allowedUsers: config.telegram.allowedUserIds.size,
      allowedChatId: config.telegram.allowedChatId?.toString() ?? null,
      rateLimit: config.rateLimitPerMinute,
      npMock: config.novaPoshta.mock,
    },
    'Starting Nova Poshta Telegram bot',
  );

  const prisma = new PrismaClient({
    log: [{ level: 'error', emit: 'event' }, { level: 'warn', emit: 'event' }],
  });

  await prisma.$connect();
  logger.info('Connected to PostgreSQL');

  const npClient = new NovaPoshtaClient({
    apiKey: config.novaPoshta.apiKey,
    apiUrl: config.novaPoshta.apiUrl,
    prisma,
    mock: config.novaPoshta.mock,
  });
  const novaPoshta = new NovaPoshtaService(npClient);
  const orders = new OrdersService(prisma);

  const bot = buildBot({ config, novaPoshta, orders });

  await configureBotCommands(bot);

  const stop = async (signal: string) => {
    logger.info({ signal }, 'Shutting down');
    try {
      await bot.stop();
    } catch (e) {
      logger.warn({ err: (e as Error).message }, 'Error stopping bot');
    }
    try {
      await prisma.$disconnect();
    } catch (e) {
      logger.warn({ err: (e as Error).message }, 'Error disconnecting Prisma');
    }
    process.exit(0);
  };

  process.once('SIGINT', () => void stop('SIGINT'));
  process.once('SIGTERM', () => void stop('SIGTERM'));

  bot.start({
    drop_pending_updates: true,
    allowed_updates: ['message', 'edited_message'],
    onStart: (me) => {
      logger.info({ username: me.username, id: me.id }, 'Bot is up and polling');
    },
  });
}

main().catch((err) => {
  logger.fatal(
    { err: err instanceof Error ? err.message : String(err), stack: err instanceof Error ? err.stack : undefined },
    'Fatal error during startup',
  );
  process.exit(1);
});
