import pino from 'pino';

const level = process.env.LOG_LEVEL ?? 'info';
const isDev = process.env.NODE_ENV === 'development';

export const logger = pino({
  level,
  base: { service: 'novaposhta-telegram-bot' },
  redact: {
    paths: [
      'apiKey',
      'ApiKey',
      'TELEGRAM_BOT_TOKEN',
      'NOVA_POSHTA_API_KEY',
      '*.apiKey',
      '*.ApiKey',
      'requestBody.apiKey',
      'requestBody.ApiKey',
      'req.headers.authorization',
    ],
    censor: '[REDACTED]',
  },
  transport: isDev
    ? {
        target: 'pino-pretty',
        options: { colorize: true, translateTime: 'SYS:HH:MM:ss.l' },
      }
    : undefined,
});
