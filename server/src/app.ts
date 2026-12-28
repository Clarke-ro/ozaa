import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { compress } from 'hono/compress';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { readGuestToken } from './guest/token.ts';
import { isTimeout } from './http/outbound.ts';
import {
  clientIp,
  GUEST_IP_WRITES_PER_MIN,
  GUEST_NEW_VISITS_PER_MIN,
  GUEST_SESSION_WRITES_PER_MIN,
  type GuestLimits,
  OWNER_CALLS_PER_MIN,
  PUBLIC_READS_PER_MIN,
  slidingWindow,
  WEBHOOKS_PER_MIN,
} from './http/rateLimit.ts';
import type { PaymentService } from './payments.ts';
import type { Log } from './log.ts';
import { Problem, problemResponse } from './http/problem.ts';
import { guestRoutes, type GuestDeps } from './routes/guest.ts';
import { guestExtraRoutes } from './routes/guestExtras.ts';
import { guestSessionRoutes } from './routes/guestSession.ts';
import { ownerFeedbackRoutes } from './routes/ownerFeedback.ts';
import { ownerRoutes, type OwnerRouteDeps } from './routes/owner.ts';
import { staffPinRoutes } from './routes/staffPin.ts';
import { mediaRoutes } from './routes/media.ts';
import { dashboardMemo, ownerDeskRoutes } from './routes/ownerDesk.ts';
import { ownerLoyaltyRoutes } from './routes/ownerLoyalty.ts';
import { ownerLoyaltyAutomationsRoutes } from './routes/ownerLoyaltyAutomations.ts';
import { ownerLinkRoutes } from './routes/ownerLinks.ts';
import { ownerChannelRoutes } from './routes/ownerChannels.ts';
import { ownerAddOnRoutes } from './routes/ownerAddOns.ts';
import { ownerMenuRoutes } from './routes/ownerMenu.ts';
import { ownerMenuImportRoutes, type OwnerMenuImportDeps } from './routes/ownerMenuImport.ts';
import { ownerPhotoStudioRoutes, type OwnerPhotoStudioDeps } from './routes/ownerPhotoStudio.ts';
import { ownerStockRoutes } from './routes/ownerStock.ts';
import { ownerReservationRoutes } from './routes/ownerReservations.ts';
import { ownerEventsRoutes } from './routes/ownerEvents.ts';
import { createVenueEventHub } from './live/venueEvents.ts';
import { touchMenu } from './venues/menuVersion.ts';
import { queueChannelMenuSync } from './connectors/autoSync.ts';
import { chowdeckWebhookRoutes } from './connectors/chowdeck/webhook.ts';
import { ownerBusinessRoutes } from './routes/ownerBusiness.ts';
import { ownerOnboardingRoutes } from './routes/ownerOnboarding.ts';
import { meRoutes } from './routes/me.ts';
import { ownerCounterMomoRoutes } from './routes/ownerCounterMomo.ts';
import { ownerOrderEntryRoutes } from './routes/ownerOrderEntry.ts';
import { ownerActivityRoutes } from './routes/ownerActivity.ts';
import { activityAuditMiddleware } from './activity/auditMiddleware.ts';
import { ownerPromoRoutes } from './routes/ownerPromos.ts';
import { ownerStaffRoutes } from './routes/ownerStaff.ts';
import { ownerTablesRoutes } from './routes/ownerTables.ts';
import { ownerVenueRoutes } from './routes/ownerVenue.ts';
import { loyaltyRoutes } from './routes/loyalty.ts';
import { otpRoutes, type OtpDeps } from './routes/otp.ts';
import { paymentRoutes } from './routes/payments.ts';

export function createApp(deps: {
  /** Guest calls (sessions, venues, menu, orders, bill, payments). Missing in the health-only tests. */
  guest?: GuestDeps;
  payments: PaymentService;
  /** Owner and staff calls. Missing in the tests that don't sign anyone in. */
  owner?: Omit<OwnerRouteDeps, 'log'>;
  /** Guest phone codes for loyalty. Missing in tests that don't use them. */
  otp?: Omit<OtpDeps, 'log'>;
  allowedOrigins: string[];
  log: Log;
  /**
   * Guest write caps. Defaults suit a busy venue on one shared Wi-Fi address. Tests pass small
   * numbers so they can prove the cap without hundreds of requests.
   */
  guestLimits?: GuestLimits;

  /** Throws when the database doesn't answer. Used by the health check. */
  ping: () => Promise<void>;
  /**
   * Outside channels (CONNECTORS_ENABLED, off by default). When on, Chowdeck's webhook is
   * answered; when off, it isn't there at all, so nothing from Chowdeck reaches the database.
   */
  connectorsEnabled?: boolean;
  /** Sends unexpected errors to monitoring (Sentry). Missing in tests and without a DSN. */
  report?: (error: Error) => void;
  /** Optional overrides for menu import AI reading, browser rendering, daily cap, source storage and URL fetching. */
  menuImport?: Pick<
    OwnerMenuImportDeps,
    | 'aiReader'
    | 'browserRenderer'
    | 'menuImportDailyLimit'
    | 'fetchWebsite'
    | 'resolveHost'
    | 'sourceStorage'
  >;
  /** Optional overrides for Photo Studio engine, monthly allowances and photo fetch. */
  photoStudio?: Pick<OwnerPhotoStudioDeps, 'studioEngine' | 'studioLimits' | 'fetchPhoto'>;
}) {
  const app = new Hono().basePath('/v1');
  // Any Problem thrown in a route becomes the contract's error shape; anything else is logged
  // without its details (they can hold personal data) and answered with a plain 500.
  app.onError((error, c) => {
    if (error instanceof Problem) return problemResponse(c, error);
    if (isTimeout(error)) {
      deps.log({ event: 'upstream_timeout', errorType: error.name });
      return c.json(
        {
          type: 'https://cravins.app/problems/upstream_timeout',
          title: 'A service took too long. Try again.',
          status: 503,
          code: 'upstream_timeout',
        },
        503,
        { 'Content-Type': 'application/problem+json' },
      );
    }
    deps.log({ event: 'server_error', errorType: error.name });
    deps.report?.(error);
    return c.json(
      {
        type: 'https://cravins.app/problems/server_error',
        title: 'Something went wrong.',
        status: 500,
        code: 'server_error',
      },
      500,
      { 'Content-Type': 'application/problem+json' },
    );
  });
  // Answers are JSON for our own apps: no framing, no sniffing, no referrer, HTTPS remembered.
  // Cross-origin reads stay allowed (CORS below decides who), so CORP is left off.
  app.use(
    '*',
    secureHeaders({ crossOriginResourcePolicy: false, crossOriginEmbedderPolicy: false }),
  );
  // Staff polls used to send hundreds of kilobytes of JSON every few seconds. Gzip shrinks that
  // when the phone asks for it. SSE streams (/events) skip compression so nudges flush at once.
  const gzip = compress();
  app.use('*', async (c, next) => {
    if (c.req.path.endsWith('/events')) return next();
    return gzip(c, next);
  });
  // Heroku ends HTTPS at its router and says how the request came in. A plain-HTTP call would
  // have sent its token in the clear, so it is refused rather than answered.
  app.use('*', async (c, next) => {
    if (c.req.header('x-forwarded-proto') === 'http') {
      throw new Problem(400, 'https_required', 'Use https.');
    }
    await next();
  });
  // The biggest real request (a venue's settings) is a few KB; nothing needs more than this.
  app.use(
    '*',
    bodyLimit({
      maxSize: 256 * 1024,
      onError: () => {
        throw new Problem(413, 'too_large', 'That request is too big.');
      },
    }),
  );
  // Guests need no sign-in. Many phones share one public address (a venue's Wi-Fi, or a mobile
  // network), so a visit is counted on that phone's session, and the address is only a high
  // backstop. Starting a visit has no session yet, so that one stays per address, at a level a
  // whole dining room can pass. Staff calls need a Clerk sign-in, Paystack's webhook is checked
  // by signature, and phone codes have their own limits, so those are left out.
  const now = deps.guest?.now ?? Date.now;
  const limits = deps.guestLimits ?? {};
  const sessionWrites = slidingWindow({
    limit: limits.sessionWritesPerMinute ?? GUEST_SESSION_WRITES_PER_MIN,
    windowMs: 60_000,
    now,
  });
  const guestWrites = slidingWindow({
    limit: limits.ipWritesPerMinute ?? GUEST_IP_WRITES_PER_MIN,
    windowMs: 60_000,
    now,
  });
  const newVisits = slidingWindow({
    limit: limits.newVisitsPerMinute ?? GUEST_NEW_VISITS_PER_MIN,
    windowMs: 60_000,
    now,
  });
  const publicReads = slidingWindow({
    limit: limits.publicReadsPerMinute ?? PUBLIC_READS_PER_MIN,
    windowMs: 60_000,
    now,
  });
  const ownerCalls = slidingWindow({
    limit: limits.ownerCallsPerMinute ?? OWNER_CALLS_PER_MIN,
    windowMs: 60_000,
    now,
  });
  const eventOpens = slidingWindow({
    limit: 60,
    windowMs: 60_000,
    now,
  });
  const webhookCalls = slidingWindow({
    limit: limits.webhooksPerMinute ?? WEBHOOKS_PER_MIN,
    windowMs: 60_000,
    now,
  });
  const limited = (path: string): never => {
    deps.log({ event: 'rate_limited', path });
    throw new Problem(429, 'rate_limited', 'Too many requests. Wait a minute and try again.');
  };
  app.use('*', async (c, next) => {
    const path = c.req.path;
    const method = c.req.method;
    if (method === 'OPTIONS') return next();
    const ip = clientIp(c.req.header('x-forwarded-for'));
    // Backstops against abusive floods on public reads, owner endpoints, SSE opens, and webhooks.
    if (method === 'GET' && path.startsWith('/v1/venues/')) {
      if (!publicReads.hit(ip)) limited(path);
    } else if (path.startsWith('/v1/owner/') && path.endsWith('/events')) {
      if (!eventOpens.hit(ip)) limited(path);
    } else if (path.startsWith('/v1/owner/')) {
      if (!ownerCalls.hit(ip)) limited(path);
    } else if (path.startsWith('/v1/webhooks/')) {
      if (!webhookCalls.hit(ip)) limited(path);
    }
    const write = method !== 'GET';
    const exempt =
      path.startsWith('/v1/owner') ||
      path.startsWith('/v1/webhooks') ||
      path.startsWith('/v1/auth/otp');
    if (write && !exempt) {
      if (path === '/v1/guest-sessions') {
        if (!newVisits.hit(ip)) limited(path);
      } else {
        const header = c.req.header('Authorization');
        const token = header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : undefined;
        const sessionId = deps.guest
          ? readGuestToken(deps.guest.guestSecret, token, now())?.sid
          : null;
        if (sessionId && !sessionWrites.hit(sessionId)) limited(path);
        if (!guestWrites.hit(ip)) limited(path);
      }
    }
    await next();
  });
  app.use(
    '*',
    cors({
      origin: deps.allowedOrigins,
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      allowHeaders: [
        'Authorization',
        'Content-Type',
        'Idempotency-Key',
        'If-None-Match',
        'X-Loyalty-Token',
      ],
      exposeHeaders: ['ETag'],
    }),
  );

  // Heroku and uptime checks call this. It says only whether the database answers: never the
  // error itself, which can hold the database address.
  app.get('/health', async (c) => {
    try {
      await deps.ping();
      return c.json({ status: 'ok' });
    } catch {
      deps.log({ event: 'health_database_unreachable' });
      return c.json({ status: 'database_unreachable' }, 503);
    }
  });

  // A staff change or live venue nudge (new order, waiter call, payment) clears the shared home
  // page so SSE-triggered refetches and sidebar badges see fresh counts at once instead of reading
  // a 4-second cached answer and waiting for the next fallback poll.
  const dashboardCache = deps.owner ? dashboardMemo(deps.owner.now) : null;
  if (dashboardCache) {
    app.use('/owner/*', async (c, next) => {
      await next();
      if (c.req.method !== 'GET' && c.res.status < 400) dashboardCache.clear();
    });
  }

  // Live updates hub (BUILD.md 9.7b): nudges open owner/kitchen streams when orders, calls or
  // notifications change. One in-memory hub per dyno.
  const events = createVenueEventHub(deps.owner?.now ?? now);
  const nudge: typeof events.nudge = (venueId, kind) => {
    dashboardCache?.clear();
    events.nudge(venueId, kind);
  };

  // Every successful change to a venue's sections, dishes or add-on groups moves its menu version
  // (Menu.updatedAt), so channels such as Chowdeck can tell they are out of date (BUILD.md 5b.9).
  // One rule here instead of a call in each handler, so a new menu route can't forget it.
  const owner = deps.owner ? { ...deps.owner, nudge } : null;
  if (owner) {
    // Hono wildcard `/owner/venues/:venueId/*` matches both the venue root and nested routes.
    app.use('/owner/venues/:venueId/*', activityAuditMiddleware(owner));
    app.use('/owner/venues/:venueId/menu/*', async (c, next) => {
      await next();
      if (c.req.method !== 'GET' && c.res.status < 400) {
        const venueId = c.req.param('venueId');
        await touchMenu(owner.db, venueId, owner.now());
        if (deps.connectorsEnabled) {
          await queueChannelMenuSync(owner.db, venueId, owner.now());
        }
      }
    });
  }

  const guest = deps.guest ? { ...deps.guest, nudge, limits: deps.guestLimits } : null;
  if (guest) {
    app.route('/', guestSessionRoutes(guest));
    app.route('/', guestRoutes(guest));
    app.route('/', guestExtraRoutes(guest));
    if (guest.loyaltyKey) app.route('/', loyaltyRoutes({ ...guest, loyaltyKey: guest.loyaltyKey }));
    app.route('/', paymentRoutes({ ...guest, payments: deps.payments, log: deps.log }));
  }
  if (deps.otp) app.route('/', otpRoutes({ ...deps.otp, log: deps.log }));
  if (owner) app.route('/', ownerRoutes({ ...owner, log: deps.log }));
  if (owner) app.route('/', ownerEventsRoutes({ ...owner, events }));
  if (owner) app.route('/', ownerMenuRoutes(owner));
  if (owner)
    app.route(
      '/',
      ownerMenuImportRoutes({
        ...owner,
        connectorsEnabled: deps.connectorsEnabled,
        ...deps.menuImport,
      }),
    );
  if (owner)
    app.route(
      '/',
      ownerPhotoStudioRoutes({
        ...owner,
        connectorsEnabled: deps.connectorsEnabled,
        ...deps.photoStudio,
      }),
    );
  if (owner) app.route('/', ownerAddOnRoutes(owner));
  if (owner) app.route('/', mediaRoutes(owner));
  if (owner) app.route('/', ownerTablesRoutes(owner));
  if (owner)
    app.route('/', ownerDeskRoutes({ ...owner, dashboardCache: dashboardCache ?? undefined }));
  if (owner) app.route('/', ownerStaffRoutes(owner));
  if (owner) app.route('/', ownerFeedbackRoutes(owner));
  if (owner) app.route('/', ownerLoyaltyRoutes(owner));
  if (owner) app.route('/', ownerLoyaltyAutomationsRoutes({ ...owner, log: deps.log }));
  if (owner) app.route('/', ownerPromoRoutes(owner));
  if (owner) app.route('/', ownerActivityRoutes(owner));
  if (owner) app.route('/', ownerLinkRoutes(owner));
  if (owner) app.route('/', ownerChannelRoutes(owner));
  if (owner) app.route('/', ownerStockRoutes(owner));
  if (owner) app.route('/', ownerReservationRoutes(owner));
  if (owner && deps.connectorsEnabled)
    app.route('/', chowdeckWebhookRoutes({ ...owner, log: deps.log, report: deps.report }));
  if (owner) app.route('/', ownerOrderEntryRoutes(owner));
  if (owner)
    app.route('/', ownerCounterMomoRoutes({ ...owner, payments: deps.payments, log: deps.log }));
  if (owner) app.route('/', ownerBusinessRoutes(owner));
  if (owner) app.route('/', ownerOnboardingRoutes(owner));
  if (owner) app.route('/', meRoutes(owner));
  if (owner) app.route('/', staffPinRoutes(owner));
  if (owner) app.route('/', ownerVenueRoutes(owner));

  return app;
}
