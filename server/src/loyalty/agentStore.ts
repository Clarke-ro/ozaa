import { randomUUID } from 'node:crypto';
import { and, desc, eq, gte, lte } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import {
  loyaltyAutomationActions,
  loyaltyAutomationConfigs,
  writtenReviews,
} from '../db/schema.ts';
import { Problem } from '../http/problem.ts';
import type {
  LoyaltyActionDecisionInput,
  LoyaltyAutomationAction,
  LoyaltyAutomationScanResult,
  LoyaltyAutomationSettings,
  LoyaltyAutomationsPatch,
  LoyaltyAutomationsView,
  LoyaltyPlaybook,
} from '../shared/types.ts';
import { loadLoyalty } from './store.ts';
import {
  canAfford,
  computeStats,
  DEFAULT_PLAYBOOKS,
  DEFAULT_SETTINGS,
  evaluateCandidates,
  normalizePlaybooks,
  normalizeSettings,
  spentThisMonthPesewas,
  type LowRatingSignal,
} from './agentEngine.ts';
import type { OutreachSender } from './outreachSender.ts';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
type ActionRow = typeof loyaltyAutomationActions.$inferSelect;

function toAction(row: ActionRow): LoyaltyAutomationAction {
  return {
    id: row.id,
    playbook: row.playbook,
    memberId: row.memberId,
    memberName: row.memberName,
    reason: row.reason,
    channel: row.channel,
    rewardLabel: row.rewardLabel,
    estimatedCostPesewas: row.estimatedCostPesewas,
    message: row.message,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    decidedAt: row.decidedAt ? row.decidedAt.toISOString() : null,
  };
}

async function loadConfig(
  tx: Tx,
  venueId: string,
): Promise<{ settings: LoyaltyAutomationSettings; playbooks: LoyaltyPlaybook[] }> {
  const [row] = await tx
    .select()
    .from(loyaltyAutomationConfigs)
    .where(eq(loyaltyAutomationConfigs.venueId, venueId));
  if (!row)
    return { settings: { ...DEFAULT_SETTINGS }, playbooks: normalizePlaybooks(DEFAULT_PLAYBOOKS) };
  return {
    settings: normalizeSettings(row.settings as Partial<LoyaltyAutomationSettings>),
    playbooks: normalizePlaybooks(row.playbooks as LoyaltyPlaybook[]),
  };
}

export async function readAutomationsView(
  tx: Tx,
  venueId: string,
  currency: string,
  nowMs: number,
): Promise<LoyaltyAutomationsView> {
  const [{ settings, playbooks }, rows, record] = await Promise.all([
    loadConfig(tx, venueId),
    tx
      .select()
      .from(loyaltyAutomationActions)
      .where(eq(loyaltyAutomationActions.venueId, venueId))
      .orderBy(desc(loyaltyAutomationActions.createdAt))
      .limit(200),
    loadLoyalty(tx, venueId, currency, 'all'),
  ]);
  const actions = rows.map(toAction);
  const queue = actions.filter((a) => a.status === 'pending');
  const recentLog = actions.filter((a) => a.status !== 'pending').slice(0, 30);
  const stats = computeStats({
    actions,
    members: Object.values(record.members),
    settings,
    nowMs,
  });
  return { settings, playbooks, queue, recentLog, stats };
}

export async function updateAutomationsConfig(
  tx: Tx,
  venueId: string,
  currency: string,
  patch: LoyaltyAutomationsPatch,
  nowMs: number,
): Promise<LoyaltyAutomationsView> {
  const current = await loadConfig(tx, venueId);
  const settings = normalizeSettings({ ...current.settings, ...(patch.settings ?? {}) });
  const playbooks = patch.playbooks ? normalizePlaybooks(patch.playbooks) : current.playbooks;

  await tx
    .insert(loyaltyAutomationConfigs)
    .values({ venueId, settings, playbooks, updatedAt: new Date(nowMs) })
    .onConflictDoUpdate({
      target: loyaltyAutomationConfigs.venueId,
      set: { settings, playbooks, updatedAt: new Date(nowMs) },
    });

  return readAutomationsView(tx, venueId, currency, nowMs);
}

/**
 * Runs the pure retention engine over the venue's opted-in loyalty members and recent low reviews,
 * persisting drafted actions and dispatching any auto-sent actions via OutreachSender.
 */
export async function scanLoyaltyAutomations(
  tx: Tx,
  venue: { id: string; name: string; currency: string },
  sender: OutreachSender,
  nowMs: number,
): Promise<LoyaltyAutomationScanResult> {
  const [{ settings, playbooks }, existingRows, record] = await Promise.all([
    loadConfig(tx, venue.id),
    tx
      .select()
      .from(loyaltyAutomationActions)
      .where(eq(loyaltyAutomationActions.venueId, venue.id))
      .orderBy(desc(loyaltyAutomationActions.createdAt))
      .limit(300),
    loadLoyalty(tx, venue.id, venue.currency, 'all'),
  ]);

  const members = Object.values(record.members);
  const lowRatings = await loadLowRatingSignals(tx, venue.id, members, nowMs);
  const drafted = evaluateCandidates({
    venueName: venue.name,
    settings,
    playbooks,
    members,
    lowRatings,
    existingActions: existingRows.map(toAction),
    nowMs,
  });

  for (const item of drafted) {
    const id = `laa_${randomUUID().slice(0, 12)}`;
    await tx.insert(loyaltyAutomationActions).values({
      id,
      venueId: venue.id,
      memberId: item.memberId,
      memberName: item.memberName,
      playbook: item.playbook,
      reason: item.reason,
      channel: item.channel,
      rewardLabel: item.rewardLabel,
      estimatedCostPesewas: item.estimatedCostPesewas,
      message: item.message,
      status: item.status,
      createdAt: new Date(item.createdAt),
      decidedAt: item.decidedAt ? new Date(item.decidedAt) : null,
    });
    if (item.status === 'sent') {
      const m = record.members[item.memberId];
      if (m) {
        await sender.send({
          venueId: venue.id,
          actionId: id,
          memberId: m.id,
          playbook: item.playbook,
          channel: item.channel,
          phone: m.phone,
          message: item.message,
        });
      }
    }
  }

  const view = await readAutomationsView(tx, venue.id, venue.currency, nowMs);
  return { createdCount: drafted.length, view };
}

export async function decideLoyaltyAction(
  tx: Tx,
  venueId: string,
  currency: string,
  actionId: string,
  input: LoyaltyActionDecisionInput,
  sender: OutreachSender,
  nowMs: number,
): Promise<LoyaltyAutomationAction> {
  const [row] = await tx
    .select()
    .from(loyaltyAutomationActions)
    .where(
      and(eq(loyaltyAutomationActions.id, actionId), eq(loyaltyAutomationActions.venueId, venueId)),
    );
  if (!row) throw new Problem(404, 'action_not_found', 'That outreach item was not found.');
  if (row.status !== 'pending') {
    throw new Problem(
      400,
      'action_already_decided',
      'That outreach item has already been decided.',
    );
  }

  const decidedAt = new Date(nowMs);
  if (input.decision === 'dismiss') {
    const [updated] = await tx
      .update(loyaltyAutomationActions)
      .set({ status: 'dismissed', decidedAt })
      .where(
        and(
          eq(loyaltyAutomationActions.id, actionId),
          eq(loyaltyAutomationActions.venueId, venueId),
          eq(loyaltyAutomationActions.status, 'pending'),
        ),
      )
      .returning();
    if (!updated) {
      throw new Problem(
        400,
        'action_already_decided',
        'That outreach item has already been decided.',
      );
    }
    return toAction(updated);
  }

  // Approve: re-verify Act 843 marketing consent and monthly budget cap right before sending.
  const [{ settings }, allRows, record] = await Promise.all([
    loadConfig(tx, venueId),
    tx.select().from(loyaltyAutomationActions).where(eq(loyaltyAutomationActions.venueId, venueId)),
    loadLoyalty(tx, venueId, currency, { memberId: row.memberId }),
  ]);
  const member = record.members[row.memberId];
  if (!member || !member.consent.marketing) {
    throw new Problem(400, 'consent_required', 'This guest has not opted in to marketing offers.');
  }
  const spent = spentThisMonthPesewas(allRows.map(toAction), nowMs);
  if (!canAfford(row.estimatedCostPesewas, spent, settings.monthlyBudgetPesewas)) {
    throw new Problem(
      400,
      'budget_exceeded',
      'Approving this reward would exceed your monthly cap.',
    );
  }

  const finalMessage = input.message?.trim() || row.message;
  // Claim the pending row atomically before dispatching so concurrent approvals cannot double-send.
  const [updated] = await tx
    .update(loyaltyAutomationActions)
    .set({ status: 'sent', message: finalMessage, decidedAt })
    .where(
      and(
        eq(loyaltyAutomationActions.id, actionId),
        eq(loyaltyAutomationActions.venueId, venueId),
        eq(loyaltyAutomationActions.status, 'pending'),
      ),
    )
    .returning();
  if (!updated) {
    throw new Problem(
      400,
      'action_already_decided',
      'That outreach item has already been decided.',
    );
  }

  await sender.send({
    venueId,
    actionId: row.id,
    memberId: member.id,
    playbook: row.playbook,
    channel: row.channel,
    phone: member.phone,
    message: finalMessage,
  });

  return toAction(updated);
}

async function loadLowRatingSignals(
  tx: Tx,
  venueId: string,
  members: readonly {
    id: string;
    facts: readonly { kind: string; source?: { type: string; orderId?: string } }[];
  }[],
  nowMs: number,
): Promise<LowRatingSignal[]> {
  const orderToMember = new Map<string, string>();
  for (const m of members) {
    for (const f of m.facts) {
      if (f.kind === 'earn' && f.source?.type === 'paid_visit' && f.source.orderId) {
        orderToMember.set(f.source.orderId, m.id);
      }
    }
  }
  if (orderToMember.size === 0) return [];
  const since = new Date(nowMs - 30 * 86_400_000);
  const reviews = await tx
    .select()
    .from(writtenReviews)
    .where(
      and(
        eq(writtenReviews.venueId, venueId),
        lte(writtenReviews.stars, 3),
        gte(writtenReviews.createdAt, since),
      ),
    )
    .orderBy(desc(writtenReviews.createdAt));

  const out: LowRatingSignal[] = [];
  for (const rev of reviews) {
    if (!rev.orderId) continue;
    const memberId = orderToMember.get(rev.orderId);
    if (!memberId) continue;
    out.push({
      memberId,
      stars: rev.stars,
      note: rev.text ?? null,
      createdAt: rev.createdAt.toISOString(),
    });
  }
  return out;
}
