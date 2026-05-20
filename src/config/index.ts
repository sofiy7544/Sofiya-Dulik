import 'dotenv/config';
import { z } from 'zod';

const numericList = z
  .string()
  .transform((s) => s.split(',').map((p) => p.trim()).filter(Boolean))
  .pipe(z.array(z.string().regex(/^\d+$/, 'must be a numeric Telegram id')));

const schema = z.object({
  TELEGRAM_BOT_TOKEN: z.string().min(20, 'TELEGRAM_BOT_TOKEN looks invalid'),
  ALLOWED_USER_IDS: numericList,
  ALLOWED_CHAT_ID: z
    .string()
    .optional()
    .transform((v) => (v && v.trim().length > 0 ? v.trim() : undefined))
    .refine((v) => v === undefined || /^-?\d+$/.test(v), {
      message: 'ALLOWED_CHAT_ID must be a numeric Telegram chat id',
    }),

  NOVA_POSHTA_API_KEY: z.string().min(10, 'NOVA_POSHTA_API_KEY is required'),
  NOVA_POSHTA_API_URL: z
    .string()
    .url()
    .default('https://api.novaposhta.ua/v2.0/json/'),
  NOVA_POSHTA_MOCK: z
    .string()
    .default('false')
    .transform((v) => v.toLowerCase() === 'true' || v === '1'),

  NP_SENDER_REF: z.string().uuid('NP_SENDER_REF must be a UUID'),
  NP_SENDER_CONTACT_REF: z.string().uuid('NP_SENDER_CONTACT_REF must be a UUID'),
  NP_SENDER_CITY_REF: z.string().uuid('NP_SENDER_CITY_REF must be a UUID'),
  NP_SENDER_WAREHOUSE_REF: z.string().uuid('NP_SENDER_WAREHOUSE_REF must be a UUID'),
  NP_SENDER_PHONE: z.string().regex(/^380\d{9}$/, 'NP_SENDER_PHONE must be in 380XXXXXXXXX format'),

  DATABASE_URL: z.string().url(),

  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace'])
    .default('info'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('production'),
  RATE_LIMIT_PER_MINUTE: z
    .string()
    .default('10')
    .transform((v) => parseInt(v, 10))
    .pipe(z.number().int().positive().max(120)),
});

export type AppConfig = {
  telegram: {
    token: string;
    allowedUserIds: Set<bigint>;
    allowedChatId: bigint | undefined;
  };
  novaPoshta: {
    apiKey: string;
    apiUrl: string;
    mock: boolean;
    sender: {
      counterpartyRef: string;
      contactPersonRef: string;
      cityRef: string;
      warehouseRef: string;
      phone: string;
    };
  };
  databaseUrl: string;
  logLevel: string;
  nodeEnv: 'development' | 'production' | 'test';
  rateLimitPerMinute: number;
};

let cached: AppConfig | undefined;

export function loadConfig(): AppConfig {
  if (cached) return cached;

  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }

  const env = parsed.data;
  cached = {
    telegram: {
      token: env.TELEGRAM_BOT_TOKEN,
      allowedUserIds: new Set(env.ALLOWED_USER_IDS.map((id) => BigInt(id))),
      allowedChatId: env.ALLOWED_CHAT_ID ? BigInt(env.ALLOWED_CHAT_ID) : undefined,
    },
    novaPoshta: {
      apiKey: env.NOVA_POSHTA_API_KEY,
      apiUrl: env.NOVA_POSHTA_API_URL,
      mock: env.NOVA_POSHTA_MOCK,
      sender: {
        counterpartyRef: env.NP_SENDER_REF,
        contactPersonRef: env.NP_SENDER_CONTACT_REF,
        cityRef: env.NP_SENDER_CITY_REF,
        warehouseRef: env.NP_SENDER_WAREHOUSE_REF,
        phone: env.NP_SENDER_PHONE,
      },
    },
    databaseUrl: env.DATABASE_URL,
    logLevel: env.LOG_LEVEL,
    nodeEnv: env.NODE_ENV,
    rateLimitPerMinute: env.RATE_LIMIT_PER_MINUTE,
  };

  return cached;
}
