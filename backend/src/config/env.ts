import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  FIREBASE_SERVICE_ACCOUNT_BASE64: z.string().optional(),
  FIREBASE_PROJECT_ID: z.string().optional(),
  FIREBASE_CLIENT_EMAIL: z.string().optional(),
  FIREBASE_PRIVATE_KEY: z.string().optional(),
  CRON_SECRET: z.string().optional(),
});

export interface Env {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  corsOrigins: string[];
  trustProxy: number;
  cronSecret: string | null;
  firebase: {
    serviceAccountBase64?: string;
    projectId?: string;
    clientEmail?: string;
    privateKey?: string;
  };
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${msg}`);
  }
  const e = parsed.data;
  const corsOrigins = e.CORS_ORIGINS.split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
  if (e.NODE_ENV === 'production' && corsOrigins.some((o) => o === '*')) {
    throw new Error('CORS_ORIGINS must not contain "*" in production');
  }
  const cron = e.CRON_SECRET?.trim();
  if (cron && cron.length < 16) throw new Error('CRON_SECRET must be at least 16 characters');
  return {
    nodeEnv: e.NODE_ENV,
    port: e.PORT,
    corsOrigins,
    trustProxy: e.TRUST_PROXY,
    cronSecret: cron || null,
    firebase: {
      serviceAccountBase64: e.FIREBASE_SERVICE_ACCOUNT_BASE64?.trim() || undefined,
      projectId: e.FIREBASE_PROJECT_ID?.trim() || undefined,
      clientEmail: e.FIREBASE_CLIENT_EMAIL?.trim() || undefined,
      // Env dashboards often store the key with literal "\n" sequences.
      privateKey: e.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n').replace(/^"|"$/g, '') || undefined,
    },
  };
}
