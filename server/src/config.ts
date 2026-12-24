import { z } from 'zod';

const schema = z.object({
  // Optional, sandbox only. Payments use each venue's own keys (Settings > Integrations); these
  // two only connect the sample venues while SEED_SAMPLES=true, so a test payment can be tried
  // before any owner signs in. A live key (sk_live_…) is refused, so real money can't move.
  PAYSTACK_SECRET_KEY: z
    .string()
    .startsWith('sk_test_', { error: 'PAYSTACK_SECRET_KEY must be a test key (sk_test_…).' })
    .optional(),
  PAYSTACK_PUBLIC_KEY: z
    .string()
    .startsWith('pk_test_', { error: 'PAYSTACK_PUBLIC_KEY must be a test key (pk_test_…).' })
    .optional(),
  // Seals each venue's Paystack secret key in the database (src/secrets/sealed.ts). 64 hex
  // characters. Losing or changing it means every venue has to connect Paystack again.
  ENCRYPTION_KEY: z
    .string({
      error:
        'ENCRYPTION_KEY is missing. Put 64 random hex characters in server/.env (openssl rand -hex 32).',
    })
    .regex(/^[0-9a-fA-F]{64}$/, {
      error: 'ENCRYPTION_KEY must be 64 hex characters (openssl rand -hex 32).',
    }),
  // Postgres, e.g. Supabase's pooled connection string (Project Settings > Database). Holds a
  // password, so it lives in server/.env and Vercel's settings, never in git or a log.
  DATABASE_URL: z
    .string({
      error: 'DATABASE_URL is missing. Put your Postgres connection string in server/.env.',
    })
    .regex(/^postgres(ql)?:\/\//, {
      error: 'DATABASE_URL must start with postgres:// or postgresql://.',
    }),
  // Connections this process keeps open. Supabase's session pooler on a small plan allows 15, and
  // during a deploy the old and new server overlap while the release step migrates: 6 + 6 + 1
  // fits. Raise it only after checking that pooler's limit.
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(20).default(6),
  // Signs guest tokens (src/guest/token.ts). A long random string; changing it ends every visit.
  GUEST_TOKEN_SECRET: z
    .string({ error: 'GUEST_TOKEN_SECRET is missing. Put a long random string in server/.env.' })
    .min(32, { error: 'GUEST_TOKEN_SECRET must be at least 32 characters.' }),
  // Clerk's secret key (sk_test_… for the development instance). Checks owner and staff sign-ins.
  // Without it the server still serves guests, and owner calls answer "sign-in not set up".
  CLERK_SECRET_KEY: z
    .string()
    .startsWith('sk_', { error: 'CLERK_SECRET_KEY must start with sk_.' })
    .optional(),
  // Supabase Storage for owner photo uploads (src/media/storage.ts). The URL is public; the secret
  // key (sb_secret_… or the service_role key) signs one-file upload URLs and stays on the server.
  // Without both, uploads answer "not set up" and everything else works.
  SUPABASE_URL: z.url().optional(),
  SUPABASE_SECRET_KEY: z.string().min(20).optional(),
  MEDIA_BUCKET: z.string().default('media'),
  // Optional separate Supabase Storage bucket for temporary menu source files (PDF/CSV/Excel/Word).
  // Falls back to MEDIA_BUCKET when unset.
  MENU_SOURCE_BUCKET: z.string().min(1).optional(),
  // Error monitoring (Sentry). Off without it. A DSN only lets you send errors, so it isn't a secret.
  SENTRY_DSN: z.url().optional(),
  SENTRY_ENVIRONMENT: z.string().default('production'),
  // Arkesel SMS, for the codes guests get when joining loyalty. The sender ID must be approved in
  // Arkesel's dashboard. SMS_DAILY_LIMIT is how many loyalty texts one venue may send per
  // rolling day. SMS_GLOBAL_DAILY_LIMIT is how many all venues together may send; when it is hit
  // the server logs otp_global_daily_limit. Arkesel's own balance is the last cost stop.
  ARKESEL_API_KEY: z.string().min(8).optional(),
  ARKESEL_SENDER_ID: z.string().min(3).max(11).default('Cravins'),
  SMS_DAILY_LIMIT: z.coerce.number().int().positive().default(300),
  SMS_GLOBAL_DAILY_LIMIT: z.coerce.number().int().positive().default(1_000),
  // Optional AI menu-reading keys (Gemini 2.5 Flash primary, Claude Sonnet fallback).
  // Without them, CSV/Excel/Word/text/link imports still work deterministically.
  GEMINI_API_KEY: z.string().min(10).optional(),
  ANTHROPIC_API_KEY: z.string().min(10).optional(),
  FAL_API_KEY: z.string().min(10).optional(),
  // Optional headless-browser rendering for JavaScript-rendered restaurant menu websites
  // (e.g. React/Vite SPAs). Set either Browserless or Cloudflare Browser Rendering.
  BROWSERLESS_TOKEN: z.string().min(8).optional(),
  BROWSERLESS_BASE_URL: z.url().optional(),
  CLOUDFLARE_ACCOUNT_ID: z.string().min(8).optional(),
  CLOUDFLARE_API_TOKEN: z.string().min(8).optional(),
  MENU_IMPORTS_DAILY_LIMIT: z.coerce.number().int().positive().default(20),
  PHOTO_STUDIO_CUTOUTS_MONTHLY: z.coerce.number().int().nonnegative().default(50),
  PHOTO_STUDIO_RETOUCHES_MONTHLY: z.coerce.number().int().nonnegative().default(15),
  PHOTO_STUDIO_SAMPLES_MONTHLY: z.coerce.number().int().nonnegative().default(10),
  PORT: z.coerce.number().int().positive().default(4000),
  // Where Paystack sends a card payer back: {SITE_URL}/{venueSlug}/pay (api/openapi.yaml).
  SITE_URL: z.url().default('http://localhost:8081'),
  // Outside channels (Chowdeck, BUILD.md 5b.11). Off unless set to exactly "true": while off,
  // Chowdeck's webhook isn't there and nothing is sent to Chowdeck. Test keys only either way.
  CONNECTORS_ENABLED: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  // Browsers allowed to call this server, comma separated.
  ALLOWED_ORIGINS: z
    .string()
    .default('http://localhost:8081')
    .transform((s) =>
      s
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
    ),
});

export type Config = z.infer<typeof schema> & {
  /** Optional add-on env vars that were malformed and safely ignored instead of crashing boot. */
  ignoredOptionalKeys: string[];
};

const OPTIONAL_MIN_LENGTH: Record<string, number> = {
  SUPABASE_SECRET_KEY: 20,
  MENU_SOURCE_BUCKET: 1,
  ARKESEL_API_KEY: 8,
  GEMINI_API_KEY: 10,
  ANTHROPIC_API_KEY: 10,
  FAL_API_KEY: 10,
  BROWSERLESS_TOKEN: 8,
  CLOUDFLARE_ACCOUNT_ID: 8,
  CLOUDFLARE_API_TOKEN: 8,
};

const OPTIONAL_URLS = new Set(['SUPABASE_URL', 'SENTRY_DSN', 'BROWSERLESS_BASE_URL']);

function cleanEnv(raw: Record<string, string | undefined>): {
  env: Record<string, string | undefined>;
  ignoredOptionalKeys: string[];
} {
  const env: Record<string, string | undefined> = {};
  const ignoredOptionalKeys: string[] = [];

  for (const [key, value] of Object.entries(raw)) {
    if (value === undefined) continue;
    const trimmed = value.trim();
    if (!trimmed) continue;

    if (OPTIONAL_URLS.has(key)) {
      const candidate =
        key === 'BROWSERLESS_BASE_URL' &&
        !/^https?:\/\//i.test(trimmed) &&
        !trimmed.includes(' ') &&
        trimmed.includes('.')
          ? `https://${trimmed}`
          : trimmed;
      if (z.url().safeParse(candidate).success) {
        env[key] = candidate;
      } else {
        ignoredOptionalKeys.push(key);
      }
      continue;
    }

    const minLen = OPTIONAL_MIN_LENGTH[key];
    if (minLen !== undefined) {
      if (trimmed.length >= minLen) {
        env[key] = trimmed;
      } else {
        ignoredOptionalKeys.push(key);
      }
      continue;
    }

    env[key] = trimmed;
  }

  return { env, ignoredOptionalKeys };
}

function formatConfigError(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const key = issue.path.join('.');
      if (!key || issue.message.includes(key)) return issue.message;
      return `${key}: ${issue.message}`;
    })
    .join('\n');
}

/** Reads server/.env. Errors name the setting, never its value, so the key never lands in a log. */
export function readConfig(env: Record<string, string | undefined> = process.env): Config {
  const cleaned = cleanEnv(env);
  const parsed = schema.safeParse(cleaned.env);
  if (!parsed.success) throw new Error(formatConfigError(parsed.error));
  return { ...parsed.data, ignoredOptionalKeys: cleaned.ignoredOptionalKeys };
}

/** Only the database address, for `npm run db:migrate`, which needs nothing else. */
export function readDatabaseUrl(env: Record<string, string | undefined> = process.env): string {
  const cleaned = cleanEnv(env);
  const parsed = schema.pick({ DATABASE_URL: true }).safeParse(cleaned.env);
  if (!parsed.success) throw new Error(formatConfigError(parsed.error));
  return parsed.data.DATABASE_URL;
}
