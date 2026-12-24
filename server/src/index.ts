import { serve } from '@hono/node-server';
import { sql } from 'drizzle-orm';
import { createApp } from './app.ts';
import { readConfig } from './config.ts';
import { connect } from './db/client.ts';
import { paymentStore } from './db/paymentStore.ts';
import { createLog } from './log.ts';
import { paymentService } from './payments.ts';
import { paystackClient } from './paystack.ts';
import { encryptionKey } from './secrets/sealed.ts';
import { venuePaystack } from './venues/venuePaystack.ts';
import { venueChowdeck } from './venues/venueChowdeck.ts';
import { clerkVerifier } from './owner/clerk.ts';
import { clerkAdmin } from './owner/clerkAdmin.ts';
import { arkeselSender } from './sms/arkesel.ts';
import { supabaseStorage } from './media/storage.ts';
import { sweepUnusedUploads } from './media/sweep.ts';
import { sentryReport } from './monitor.ts';
import { stopGracefully } from './shutdown.ts';
import { chowdeckApi } from './connectors/chowdeck/client.ts';
import { chowdeckConnector } from './connectors/chowdeck/connector.ts';
import { runDueJobs } from './connectors/outbox.ts';
import { createConnectorRegistry } from './connectors/registry.ts';
import { pruneRetention } from './privacy/retention.ts';
import { createMenuAiReader } from './menuImport/aiReader.ts';
import { createBrowserRenderer } from './menuImport/browserRender.ts';
import { createPhotoStudioEngine } from './photoStudio/engine.ts';

const config = readConfig();
const log = createLog();
if (config.ignoredOptionalKeys.length > 0) {
  log({ event: 'optional_config_ignored', keys: config.ignoredOptionalKeys.join(',') });
}
const report = config.SENTRY_DSN
  ? sentryReport(config.SENTRY_DSN, config.SENTRY_ENVIRONMENT)
  : undefined;
// Errors outside a request (a timer, a forgotten promise) are reported too, then logged by name only.
process.on('unhandledRejection', (reason) => {
  const error = reason instanceof Error ? reason : new Error('Unhandled rejection');
  log({ event: 'unhandled_rejection', errorType: error.name });
  report?.(error);
});
const { db, close } = connect(config.DATABASE_URL, config.DATABASE_POOL_MAX);
const chowdeckKeys = venueChowdeck({ db, key: encryptionKey(config.ENCRYPTION_KEY) });
// Each payment is charged with the Paystack key of the venue whose bill it is.
const venueKeys = venuePaystack({
  db,
  key: encryptionKey(config.ENCRYPTION_KEY),
  client: (secret) => paystackClient(secret),
});
const payments = paymentService({
  paystackFor: (slug) => venueKeys.forVenueSlug(slug),
  store: paymentStore(db),
  siteUrl: config.SITE_URL,
});
const storage =
  config.SUPABASE_URL && config.SUPABASE_SECRET_KEY
    ? supabaseStorage({
        url: config.SUPABASE_URL,
        secretKey: config.SUPABASE_SECRET_KEY,
        bucket: config.MEDIA_BUCKET,
        log,
      })
    : null;
const menuSourceStorage =
  config.SUPABASE_URL &&
  config.SUPABASE_SECRET_KEY &&
  config.MENU_SOURCE_BUCKET &&
  config.MENU_SOURCE_BUCKET !== config.MEDIA_BUCKET
    ? supabaseStorage({
        url: config.SUPABASE_URL,
        secretKey: config.SUPABASE_SECRET_KEY,
        bucket: config.MENU_SOURCE_BUCKET,
        log,
      })
    : storage;
const app = createApp({
  guest: {
    db,
    guestSecret: config.GUEST_TOKEN_SECRET,
    now: Date.now,
    loyaltyKey: encryptionKey(config.ENCRYPTION_KEY),
  },
  payments,
  otp: {
    db,
    now: Date.now,
    hashSecret: config.GUEST_TOKEN_SECRET,
    loyaltyKey: encryptionKey(config.ENCRYPTION_KEY),
    sms: config.ARKESEL_API_KEY
      ? arkeselSender({ apiKey: config.ARKESEL_API_KEY, sender: config.ARKESEL_SENDER_ID })
      : null,
    dailyLimit: config.SMS_DAILY_LIMIT,
    globalDailyLimit: config.SMS_GLOBAL_DAILY_LIMIT,
    guestSecret: config.GUEST_TOKEN_SECRET,
  },
  owner: {
    db,
    // Clerk's tokens name the site that asked for them (azp); only our own sites count.
    verify: config.CLERK_SECRET_KEY
      ? clerkVerifier({
          secretKey: config.CLERK_SECRET_KEY,
          authorizedParties: config.ALLOWED_ORIGINS,
        })
      : null,
    now: Date.now,
    venueKeys,
    chowdeckKeys,
    paystackClient: (secret) => paystackClient(secret),
    siteUrl: config.SITE_URL,
    clerkAdmin: config.CLERK_SECRET_KEY ? clerkAdmin(config.CLERK_SECRET_KEY) : null,
    storage,
  },
  allowedOrigins: config.ALLOWED_ORIGINS,
  log,
  report,
  ping: async () => {
    await db.execute(sql`select 1`);
  },
  connectorsEnabled: config.CONNECTORS_ENABLED,
  menuImport: {
    sourceStorage: menuSourceStorage,
    aiReader: createMenuAiReader({
      geminiApiKey: config.GEMINI_API_KEY,
      anthropicApiKey: config.ANTHROPIC_API_KEY,
    }),
    browserRenderer: createBrowserRenderer({
      browserlessToken: config.BROWSERLESS_TOKEN,
      browserlessBaseUrl: config.BROWSERLESS_BASE_URL,
      cloudflareAccountId: config.CLOUDFLARE_ACCOUNT_ID,
      cloudflareApiToken: config.CLOUDFLARE_API_TOKEN,
    }),
    menuImportDailyLimit: config.MENU_IMPORTS_DAILY_LIMIT,
  },
  photoStudio: {
    studioEngine: createPhotoStudioEngine({
      falApiKey: config.FAL_API_KEY,
      geminiApiKey: config.GEMINI_API_KEY,
    }),
    studioLimits: {
      cutouts: config.PHOTO_STUDIO_CUTOUTS_MONTHLY,
      retouches: config.PHOTO_STUDIO_RETOUCHES_MONTHLY,
      samples: config.PHOTO_STUDIO_SAMPLES_MONTHLY,
    },
  },
});

// Every minute, ask Paystack about payments still open after 5 minutes (BUILD.md 5.4), in case
// the guest left or the webhook never came. One round at a time; the logs carry counts only.
let rechecking = false;
const recheck = setInterval(() => {
  if (rechecking) return;
  rechecking = true;
  payments
    .recheckStale((error) =>
      report?.(error instanceof Error ? error : new Error('Payment re-check failed')),
    )
    .then(({ checked, errors }) => {
      if (checked > 0) log({ event: 'payments_rechecked', checked, errors });
    })
    .catch((error: unknown) => {
      log({
        event: 'payments_recheck_failed',
        errorType: error instanceof Error ? error.name : 'unknown',
      });
      report?.(error instanceof Error ? error : new Error('Payment re-check failed'));
    })
    .finally(() => {
      rechecking = false;
    });
}, 60_000);
recheck.unref();

// With CONNECTORS_ENABLED, every 20 seconds send what outside channels are waiting for (accept,
// ready, reject, menus). One round at a time; the logs carry counts only.
const registry = config.CONNECTORS_ENABLED
  ? createConnectorRegistry([
      chowdeckConnector({ db, store: chowdeckKeys, api: chowdeckApi(), now: Date.now }),
    ])
  : null;
const connectors = registry?.all() ?? null;
let sending = false;
const outbox = connectors
  ? setInterval(() => {
      if (sending) return;
      sending = true;
      runDueJobs({ db, connectors, now: Date.now() })
        .then((done) => {
          if (done.sent + done.retrying + done.failed > 0)
            log({ event: 'connector_jobs', ...done });
        })
        .catch((error: unknown) => {
          log({
            event: 'connector_jobs_failed',
            errorType: error instanceof Error ? error.name : 'unknown',
          });
          report?.(error instanceof Error ? error : new Error('Connector outbox failed'));
        })
        .finally(() => {
          sending = false;
        });
    }, 20_000)
  : null;
outbox?.unref();

// Every hour, anonymise guest PII older than 90 days (Act 843), prune old operational rows, and
// delete photo uploads no dish, venue or profile ever used (they may carry EXIF and GPS).
let pruning = false;
const retention = setInterval(() => {
  if (pruning) return;
  pruning = true;
  const now = Date.now();
  pruneRetention(db, now)
    .then(async (pruned) => {
      const unusedUploadsDeleted = storage ? await sweepUnusedUploads(db, storage, now) : 0;
      const summary = { ...pruned, unusedUploadsDeleted };
      const total = Object.values(summary).reduce((sum, n) => sum + n, 0);
      if (total > 0) log({ event: 'retention_pruned', ...summary });
    })
    .catch((error: unknown) => {
      log({
        event: 'retention_prune_failed',
        errorType: error instanceof Error ? error.name : 'unknown',
      });
      report?.(error instanceof Error ? error : new Error('Retention prune failed'));
    })
    .finally(() => {
      pruning = false;
    });
}, 60 * 60_000);
retention.unref();

const server = serve({ fetch: app.fetch, port: config.PORT }, ({ port }) => {
  log({
    event: 'server_started',
    port,
    mode: 'paystack_test',
    connectors: config.CONNECTORS_ENABLED,
  });
});

// Heroku sends SIGTERM on every deploy and daily restart, then kills the process 30 s later. Stop
// taking requests, give the ones in flight (a payment mid-way to Paystack) 20 s, then always close
// the database connections, so the pooler has room for the new server (src/shutdown.ts).
process.once('SIGTERM', () => {
  log({ event: 'server_stopping' });
  clearInterval(recheck);
  if (outbox) clearInterval(outbox);
  clearInterval(retention);
  void stopGracefully({
    server: server as unknown as Parameters<typeof stopGracefully>[0]['server'],
    closeDb: close,
    graceMs: 20_000,
    exit: (code) => process.exit(code),
  });
});
