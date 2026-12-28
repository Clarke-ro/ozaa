import { Hono, type Context } from 'hono';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { recordActivity, staffActor } from '../activity/log.ts';
import { diningTables } from '../db/schema.ts';
import { newTableKey } from '../guest/tableKey.ts';
import { body, Problem } from '../http/problem.ts';
import { roleAt, ROLES, signedIn, type OwnerDeps } from '../owner/staff.ts';
import { qrSvg } from '../shared/qrSvg.ts';
import { tableLink } from '../shared/tableLink.ts';
import type { Table } from '../shared/types.ts';
import { venueRowById } from '../venues/venueData.ts';

// A table code goes into the QR address (/slug/t/CODE), so keep it to letters, digits and dashes.
const code = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9-]{1,12}$/, 'Use up to 12 letters, digits or dashes.');
const createBody = z.object({ codes: z.array(code).min(1).max(200) });
// TablePatch: a missing field keeps what the table has; null (or a blank area) clears it.
const patchBody = z
  .object({
    label: z.string().trim().min(1).max(30),
    area: z.string().trim().max(30).nullable(),
    seats: z.number().int().min(1).max(20).nullable(),
  })
  .partial()
  .refine((patch) => Object.keys(patch).length > 0);

/** Tables and their QR stickers (api/openapi.yaml owner tables). */
export function ownerTablesRoutes(deps: OwnerDeps & { siteUrl: string }) {
  const app = new Hono();
  const { db } = deps;

  const venueFor = async (c: Context, allowed: typeof ROLES.orders) => {
    const venueId = c.req.param('venueId') ?? '';
    const who = await signedIn(c, deps);
    const role = roleAt(who, venueId, allowed);
    const venue = await venueRowById(db, venueId);
    return { venue, who, role };
  };
  const tableOf = (slug: string, row: typeof diningTables.$inferSelect): Table => ({
    id: row.id,
    code: row.code,
    label: row.label ?? `Table ${row.code}`,
    // The QR holds the real app's table page and the table's key: scanning it starts a visit.
    qrUrl: tableLink(deps.siteUrl, slug, row.code, row.secret),
    area: row.area,
    seats: row.seats,
  });

  // Every staff member sees the tables (the floor and the orders desk name them).
  app.get('/owner/venues/:venueId/tables', async (c) => {
    const { venue } = await venueFor(c, ROLES.orders);
    const rows = await db
      .select()
      .from(diningTables)
      .where(eq(diningTables.venueId, venue.id))
      .orderBy(asc(diningTables.createdAt));
    // "2" before "10": tables sort by their number when they have one.
    rows.sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }));
    return c.json({ items: rows.map((row) => tableOf(venue.slug, row)) });
  });

  /** Adds tables. A code that already exists is kept as it is, so "add 1 to 20" is safe to repeat. */
  app.post('/owner/venues/:venueId/tables', async (c) => {
    const { venue, who, role } = await venueFor(c, ROLES.menu);
    const codes = [...new Set((await body(c, createBody)).codes)];
    const inserted = await db
      .insert(diningTables)
      .values(
        codes.map((tableCode) => ({
          id: `tbl_${crypto.randomUUID().replaceAll('-', '')}`,
          venueId: venue.id,
          code: tableCode,
          label: `Table ${tableCode}`,
        })),
      )
      .onConflictDoNothing()
      .returning({ id: diningTables.id, code: diningTables.code });
    if (inserted.length > 0) {
      await recordActivity(deps, {
        venueId: venue.id,
        category: 'table',
        action: 'table.created',
        title:
          inserted.length === 1
            ? `Added Table ${inserted[0]!.code}`
            : `Added ${inserted.length} tables`,
        detail: inserted.map((t) => t.code).join(', '),
        actor: staffActor(who, role),
        target: inserted.length === 1 ? { type: 'table', id: inserted[0]!.id } : null,
        tableCode: inserted.length === 1 ? inserted[0]!.code : null,
      });
    }
    const rows = await db
      .select()
      .from(diningTables)
      .where(and(eq(diningTables.venueId, venue.id), inArray(diningTables.code, codes)));
    return c.json(
      {
        items: codes.map((tableCode) =>
          tableOf(
            venue.slug,
            rows.find((row) => row.code === tableCode)!,
          ),
        ),
      },
      201,
    );
  });

  /** A table's name, area and seats (BUILD.md 9b.5). Owners and managers, like adding tables. */
  app.patch('/owner/venues/:venueId/tables/:tableId', async (c) => {
    const { venue, who, role } = await venueFor(c, ROLES.menu);
    const patch = await body(c, patchBody);
    const change = {
      ...patch,
      ...(patch.area !== undefined ? { area: patch.area || null } : {}),
    };
    const [row] = await db
      .update(diningTables)
      .set(change)
      .where(and(eq(diningTables.id, c.req.param('tableId')), eq(diningTables.venueId, venue.id)))
      .returning();
    if (!row) throw new Problem(404, 'not_found', 'That table is gone.');
    await recordActivity(deps, {
      venueId: venue.id,
      category: 'table',
      action: 'table.updated',
      title: `Updated ${row.label ?? `Table ${row.code}`}`,
      detail:
        [row.area, row.seats ? `${row.seats} seats` : null].filter(Boolean).join(' · ') || null,
      actor: staffActor(who, role),
      target: { type: 'table', id: row.id },
      tableCode: row.code,
    });
    return c.json(tableOf(venue.slug, row));
  });

  /**
   * A new key for the table, so a new QR code. The old code stops working, and so does every
   * visit started with it (src/guest/checkGuest.ts), for when a code was copied or misused.
   */
  app.post('/owner/venues/:venueId/tables/:tableId/new-key', async (c) => {
    const { venue, who, role } = await venueFor(c, ROLES.menu);
    const [row] = await db
      .update(diningTables)
      .set({ secret: newTableKey() })
      .where(and(eq(diningTables.id, c.req.param('tableId')), eq(diningTables.venueId, venue.id)))
      .returning();
    if (!row) throw new Problem(404, 'not_found', 'That table is gone.');
    await recordActivity(deps, {
      venueId: venue.id,
      category: 'table',
      action: 'table.qr_rotated',
      title: `Rotated QR code for ${row.label ?? `Table ${row.code}`}`,
      detail: 'Previous table QR and active scans ended',
      actor: staffActor(who, role),
      target: { type: 'table', id: row.id },
      tableCode: row.code,
    });
    return c.json(tableOf(venue.slug, row));
  });

  /** The QR code as SVG, the same drawing the app shows. PNG and PDF come later. */
  app.get('/owner/venues/:venueId/tables/:tableId/qr', async (c) => {
    const { venue } = await venueFor(c, ROLES.menu);
    const format = c.req.query('format') ?? 'svg';
    if (format !== 'svg')
      throw new Problem(
        400,
        'format_not_ready',
        'Download the SVG for now; it prints sharp at any size.',
      );
    const [row] = await db
      .select()
      .from(diningTables)
      .where(and(eq(diningTables.id, c.req.param('tableId')), eq(diningTables.venueId, venue.id)));
    if (!row) throw new Problem(404, 'not_found', 'That table is gone.');
    return c.body(qrSvg(tableLink(deps.siteUrl, venue.slug, row.code, row.secret), 512), 200, {
      'Content-Type': 'image/svg+xml',
    });
  });

  return app;
}
