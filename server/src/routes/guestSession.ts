import { Hono } from 'hono';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { diningTables, visits } from '../db/schema.ts';
import { sameTableKey, tableKeyTag } from '../guest/tableKey.ts';
import { LINK_GUEST_TTL_MS, signGuestToken, TABLE_GUEST_TTL_MS } from '../guest/token.ts';
import { body, Problem } from '../http/problem.ts';
import { clientIp, GUEST_LINK_VISITS_PER_MIN, slidingWindow } from '../http/rateLimit.ts';
import { publicVenue, venueRowBySlug } from '../venues/venueData.ts';
import type { GuestDeps } from './guest.ts';

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const sessionBody = z.object({
  venueSlug: slug,
  tableCode: z.string().min(1).max(12).optional(),
  // The table's key from the QR code (?k=…). Checked below, so any short text is accepted here.
  tableKey: z.string().max(64).optional(),
  language: z.string().optional(),
});

/** POST /guest-sessions: a guest scans a table's QR code, or opens the venue's link. */
export function guestSessionRoutes(deps: GuestDeps) {
  const app = new Hono();
  const { db } = deps;
  const linkVisits = slidingWindow({
    limit: deps.limits?.linkVisitsPerMinute ?? GUEST_LINK_VISITS_PER_MIN,
    windowMs: 60_000,
    now: deps.now,
  });

  app.post('/guest-sessions', async (c) => {
    const input = await body(c, sessionBody);
    const row = await venueRowBySlug(db, input.venueSlug);
    let table: typeof diningTables.$inferSelect | null = null;
    if (input.tableCode) {
      [table = null] = await db
        .select()
        .from(diningTables)
        .where(and(eq(diningTables.venueId, row.id), eq(diningTables.code, input.tableCode)));
      if (!table)
        throw new Problem(404, 'venue_not_found', 'That table code is not at this venue.');
      // The code is printed on the table and easy to guess; the key in the QR code is not.
      if (!sameTableKey(input.tableKey, table.secret))
        throw new Problem(
          403,
          'table_key_invalid',
          'This table’s QR code has changed. Scan the code on your table again, or ask a member of staff.',
        );
    } else if (!linkVisits.hit(clientIp(c.req.header('x-forwarded-for')))) {
      throw new Problem(429, 'rate_limited', 'Too many requests. Wait a minute and try again.');
    }
    // One row per scan or opened link, for "visitors today". No personal data: venue, table, time.
    await db.insert(visits).values({
      id: `vis_${crypto.randomUUID().replaceAll('-', '')}`,
      venueId: row.id,
      tableCode: table?.code ?? null,
      source: table ? 'table' : 'link',
      startedAt: new Date(deps.now()),
    });
    const exp = deps.now() + (table ? TABLE_GUEST_TTL_MS : LINK_GUEST_TTL_MS);
    const guestToken = signGuestToken(deps.guestSecret, {
      venueId: row.id,
      tableCode: table?.code ?? null,
      exp,
      ...(table ? { keyTag: tableKeyTag(table.secret) } : {}),
    });
    return c.json(
      {
        guestToken,
        expiresAt: new Date(exp).toISOString(),
        venue: await publicVenue(db, row, deps.now()),
        // The guest's copy of the table: never its key.
        ...(table
          ? {
              table: {
                id: table.id,
                code: table.code,
                label: table.label ?? `Table ${table.code}`,
              },
            }
          : {}),
      },
      201,
    );
  });

  return app;
}
