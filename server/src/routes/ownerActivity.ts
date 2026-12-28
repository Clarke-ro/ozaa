import { Hono } from 'hono';
import {
  and,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNull,
  lt,
  lte,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { z } from 'zod';
import { recordActivity, rowToEntry, staffActor } from '../activity/log.ts';
import { activityLog } from '../db/schema.ts';
import { body, Problem } from '../http/problem.ts';
import { roleAt, ROLES, signedIn, type OwnerDeps } from '../owner/staff.ts';
import {
  ACTIVITY_CATEGORIES,
  canLogShiftNote,
  decodeActivityCursor,
  encodeActivityCursor,
  shiftNoteAction,
  shiftNoteTitle,
  visibleCategoriesForRole,
} from '../shared/activityLog.ts';
import type { ActivityCategory } from '../shared/types.ts';
import { venueRowById } from '../venues/venueData.ts';

const VALID_CATEGORIES = new Set<string>(ACTIVITY_CATEGORIES);

const shiftNoteBody = z
  .object({
    kind: z.enum(['shift_start', 'shift_end', 'handover', 'note']),
    note: z.string().trim().min(1).max(280),
  })
  .strict();

function parseIso(raw: string | undefined): Date | undefined {
  if (raw === undefined) return undefined;
  if (Number.isNaN(Date.parse(raw))) {
    throw new Problem(400, 'validation', 'Use a date like 2026-12-28T09:00:00Z.');
  }
  return new Date(raw);
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

/**
 * Persistent restaurant log book (api/openapi.yaml owner-activity).
 * Enforces staff role category visibility, 2-hour delay (`visibleAfter <= now`) on private guest
 * feedback, keyset cursor pagination, and Act 843 zero-PII output.
 */
export function ownerActivityRoutes(deps: OwnerDeps) {
  const app = new Hono();
  const { db } = deps;

  app.get('/owner/venues/:venueId/activity', async (c) => {
    const who = await signedIn(c, deps);
    const venueId = c.req.param('venueId') ?? '';
    const role = roleAt(who, venueId, ROLES.orders);
    await venueRowById(db, venueId);

    const allowed = visibleCategoriesForRole(role);
    const allowedSet = new Set<string>(allowed);

    const categoryRaw = c.req.query('category');
    if (categoryRaw !== undefined && !VALID_CATEGORIES.has(categoryRaw)) {
      throw new Problem(400, 'validation', 'Pick a valid log book category.');
    }
    const category = categoryRaw as ActivityCategory | undefined;

    const since = parseIso(c.req.query('since'));
    const until = parseIso(c.req.query('until'));
    const actorId = c.req.query('actorId')?.trim() || undefined;
    const qRaw = c.req.query('q');
    if (qRaw !== undefined && qRaw.length > 100) {
      throw new Problem(400, 'validation', 'Search text is too long.');
    }
    const q = qRaw?.trim() || undefined;

    const limitRaw = c.req.query('limit');
    let limit = 50;
    if (limitRaw !== undefined) {
      const parsed = Number(limitRaw);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
        throw new Problem(400, 'validation', 'Limit must be a whole number from 1 to 100.');
      }
      limit = parsed;
    }

    const cursorRaw = c.req.query('cursor');
    const cursor = cursorRaw !== undefined ? decodeActivityCursor(cursorRaw) : null;
    if (cursorRaw !== undefined && !cursor) {
      throw new Problem(400, 'validation', 'That page link is no longer valid.');
    }

    const nowDate = new Date(deps.now());
    const baseConditions: SQL[] = [
      eq(activityLog.venueId, venueId),
      inArray(activityLog.category, [...allowed]),
      or(isNull(activityLog.visibleAfter), lte(activityLog.visibleAfter, nowDate))!,
    ];
    if (since) baseConditions.push(gte(activityLog.occurredAt, since));
    if (until) baseConditions.push(lt(activityLog.occurredAt, until));
    if (actorId) baseConditions.push(eq(activityLog.actorId, actorId));
    if (q) {
      const pattern = `%${escapeLike(q)}%`;
      baseConditions.push(
        or(
          ilike(activityLog.title, pattern),
          ilike(activityLog.detail, pattern),
          ilike(activityLog.action, pattern),
          ilike(activityLog.actorName, pattern),
          ilike(activityLog.tableCode, pattern),
        )!,
      );
    }

    // Category counts cover the active time window, actor, search, and role visibility (not category filter).
    const countRows = await db
      .select({
        category: activityLog.category,
        n: sql<number>`count(*)::int`,
      })
      .from(activityLog)
      .where(and(...baseConditions))
      .groupBy(activityLog.category);

    const countsByCategory: Record<string, number> = {};
    for (const row of countRows) countsByCategory[row.category] = Number(row.n);

    // Asking for a category this role may not see returns an empty page cleanly.
    if (category && !allowedSet.has(category)) {
      return c.json({ items: [], countsByCategory, nextCursor: null });
    }

    const listConditions: SQL[] = [...baseConditions];
    if (category) listConditions.push(eq(activityLog.category, category));
    if (cursor) {
      const cursorDate = new Date(cursor.occurredAt);
      listConditions.push(
        or(
          lt(activityLog.occurredAt, cursorDate),
          and(eq(activityLog.occurredAt, cursorDate), lt(activityLog.id, cursor.id)),
        )!,
      );
    }

    const rows = await db
      .select()
      .from(activityLog)
      .where(and(...listConditions))
      .orderBy(desc(activityLog.occurredAt), desc(activityLog.id))
      .limit(limit + 1);

    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const last = pageRows[pageRows.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeActivityCursor({ occurredAt: last.occurredAt.toISOString(), id: last.id })
        : null;

    return c.json({
      items: pageRows.map(rowToEntry),
      countsByCategory,
      nextCursor,
    });
  });

  app.post('/owner/venues/:venueId/activity/shift-notes', async (c) => {
    const who = await signedIn(c, deps);
    const venueId = c.req.param('venueId') ?? '';
    const role = roleAt(who, venueId, ROLES.moveOrder);
    if (!canLogShiftNote(role)) {
      throw new Problem(403, 'forbidden', 'Your role cannot add log book entries.');
    }
    await venueRowById(db, venueId);
    const input = await body(c, shiftNoteBody);
    const entry = await recordActivity(deps, {
      venueId,
      category: 'shift',
      action: shiftNoteAction(input.kind),
      title: shiftNoteTitle(input.kind, who.user.firstName),
      detail: input.note,
      actor: staffActor(who, role),
      target: { type: 'staff', id: who.user.id },
    });
    return c.json(entry, 201);
  });

  return app;
}
