import type { Db } from '../db/client.ts';
import { activityLog } from '../db/schema.ts';
import type { Nudge } from '../live/venueEvents.ts';
import type { SignedIn } from '../owner/staff.ts';
import { trimLogText } from '../shared/activityLog.ts';
import type {
  ActivityActorType,
  ActivityCategory,
  ActivityLogEntry,
  ActivityTargetType,
  StaffRole,
} from '../shared/types.ts';

export type ActivityActorInput = {
  type: ActivityActorType;
  id?: string | null;
  name?: string | null;
  role?: StaffRole | null;
};

export type RecordActivityInput = {
  venueId: string;
  category: ActivityCategory;
  action: string;
  title: string;
  detail?: string | null;
  actor: ActivityActorInput;
  target?: { type: ActivityTargetType; id: string } | null;
  amountPesewas?: number | null;
  tableCode?: string | null;
  orderNumber?: number | null;
  /** Set to feedback.visibleAfter (+2h) for private guest notes so staff cannot trace the sender. */
  visibleAfter?: Date | null;
  occurredAt?: Date;
};

export type ActivityRow = typeof activityLog.$inferSelect;

export function staffActor(who: Pick<SignedIn, 'user'>, role: StaffRole): ActivityActorInput {
  return {
    type: 'staff',
    id: who.user.id,
    name: who.user.firstName,
    role,
  };
}

export const GUEST_ACTOR: ActivityActorInput = {
  type: 'guest',
  id: null,
  name: null,
  role: null,
};

export const SYSTEM_ACTOR: ActivityActorInput = {
  type: 'system',
  id: null,
  name: null,
  role: null,
};

export function channelActor(label: string): ActivityActorInput {
  return {
    type: 'channel',
    id: null,
    name: label,
    role: null,
  };
}

export function rowToEntry(row: ActivityRow): ActivityLogEntry {
  return {
    id: row.id,
    category: row.category,
    action: row.action,
    title: row.title,
    detail: row.detail ?? null,
    actor: {
      type: row.actorType,
      id: row.actorId ?? null,
      // Act 843: never expose guest names in the log book.
      name: row.actorType === 'guest' ? null : (row.actorName ?? null),
      role: row.actorRole ?? null,
    },
    target: row.targetType && row.targetId ? { type: row.targetType, id: row.targetId } : null,
    amountPesewas: row.amountPesewas ?? null,
    tableCode: row.tableCode ?? null,
    orderNumber: row.orderNumber ?? null,
    occurredAt: row.occurredAt.toISOString(),
  };
}

/**
 * Appends one immutable operational event to the restaurant log book and nudges open live streams.
 * Always call AFTER the main write succeeds (and never on idempotent retries).
 */
export async function recordActivity(
  deps: { db: Db; now: () => number; nudge?: Nudge },
  input: RecordActivityInput,
): Promise<ActivityLogEntry> {
  const id = `log_${crypto.randomUUID().replaceAll('-', '')}`;
  const occurredAt = input.occurredAt ?? new Date(deps.now());
  const title = trimLogText(input.title, 140) ?? input.action;
  const detail = trimLogText(input.detail, 280);
  // Enforce Act 843 zero-PII rule: guest actors never carry an id or name.
  const actorId = input.actor.type === 'guest' ? null : (input.actor.id ?? null);
  const actorName = input.actor.type === 'guest' ? null : trimLogText(input.actor.name, 40);
  const actorRole = input.actor.type === 'staff' ? (input.actor.role ?? null) : null;
  const amountPesewas =
    typeof input.amountPesewas === 'number' && Number.isInteger(input.amountPesewas)
      ? input.amountPesewas
      : null;

  const [row] = await deps.db
    .insert(activityLog)
    .values({
      id,
      venueId: input.venueId,
      category: input.category,
      action: input.action,
      title,
      detail,
      actorType: input.actor.type,
      actorId,
      actorName,
      actorRole,
      targetType: input.target?.type ?? null,
      targetId: input.target?.id ?? null,
      amountPesewas,
      tableCode: input.tableCode ?? null,
      orderNumber: input.orderNumber ?? null,
      visibleAfter: input.visibleAfter ?? null,
      occurredAt,
    })
    .returning();

  // Delayed entries (like private guest feedback) should not nudge staff immediately.
  if (!input.visibleAfter || input.visibleAfter.getTime() <= deps.now()) {
    deps.nudge?.(input.venueId, ['activity']);
  }
  return rowToEntry(row!);
}
