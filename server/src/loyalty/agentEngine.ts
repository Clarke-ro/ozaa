import type { Member } from '../shared/factsTypes.ts';
import type {
  LoyaltyAutomationAction,
  LoyaltyAutomationSettings,
  LoyaltyAutomationsStats,
  LoyaltyPlaybook,
  LoyaltyPlaybookKind,
} from '../shared/types.ts';

const DAY = 86_400_000;
const ATTRIBUTION_WINDOW_MS = 14 * DAY;

/** A private low-star review linked to an opted-in loyalty member. */
export type LowRatingSignal = {
  memberId: string;
  stars: number;
  note: string | null;
  createdAt: string;
};

export type CandidateAction = Omit<LoyaltyAutomationAction, 'id'>;

export const DEFAULT_SETTINGS: LoyaltyAutomationSettings = {
  approvalMode: 'ask_first',
  monthlyBudgetPesewas: 50_000, // GH₵500
  cooldownDays: 14,
  quietStartHour: 9,
  quietEndHour: 20,
  optedInOnly: true,
};

export const DEFAULT_PLAYBOOKS: LoyaltyPlaybook[] = [
  {
    kind: 'winback',
    enabled: true,
    triggerDays: 21,
    rewardLabel: '15% off next order',
    rewardPercent: 15,
    rewardPesewas: 1_200,
    channel: 'sms',
    requiresApproval: false,
  },
  {
    kind: 'birthday',
    enabled: true,
    triggerDays: 3,
    rewardLabel: 'Free drink or dessert',
    rewardPesewas: 1_500,
    channel: 'whatsapp',
    requiresApproval: false,
  },
  {
    kind: 'vip_milestone',
    enabled: true,
    triggerDays: 10,
    rewardLabel: '+2 bonus stamps',
    bonusStamps: 2,
    rewardPesewas: 0,
    channel: 'sms',
    requiresApproval: false,
  },
  {
    kind: 'low_rating_recovery',
    enabled: true,
    triggerDays: 7,
    rewardLabel: 'GH₵25 voucher',
    rewardPesewas: 2_500,
    channel: 'sms',
    requiresApproval: true,
  },
];

const PLAYBOOK_ORDER: readonly LoyaltyPlaybookKind[] = [
  'low_rating_recovery',
  'birthday',
  'vip_milestone',
  'winback',
];

/** Normalizes settings and enforces Ghana Act 843 (optedInOnly is always true). */
export function normalizeSettings(
  raw?: Partial<LoyaltyAutomationSettings> | null,
): LoyaltyAutomationSettings {
  return {
    approvalMode: raw?.approvalMode === 'auto' ? 'auto' : 'ask_first',
    monthlyBudgetPesewas: Math.max(
      0,
      Math.round(raw?.monthlyBudgetPesewas ?? DEFAULT_SETTINGS.monthlyBudgetPesewas),
    ),
    cooldownDays: clampInt(raw?.cooldownDays ?? DEFAULT_SETTINGS.cooldownDays, 1, 90),
    quietStartHour: clampInt(raw?.quietStartHour ?? DEFAULT_SETTINGS.quietStartHour, 0, 23),
    quietEndHour: clampInt(raw?.quietEndHour ?? DEFAULT_SETTINGS.quietEndHour, 0, 23),
    optedInOnly: true,
  };
}

/** Normalizes the 4 playbooks and forces human approval on low_rating_recovery. */
export function normalizePlaybooks(raw?: readonly LoyaltyPlaybook[] | null): LoyaltyPlaybook[] {
  const byKind = new Map((raw ?? []).map((item) => [item.kind, item]));
  return DEFAULT_PLAYBOOKS.map((base) => {
    const pick = byKind.get(base.kind);
    if (!pick) return { ...base };
    return {
      ...base,
      ...pick,
      triggerDays: clampInt(pick.triggerDays ?? base.triggerDays, 1, 180),
      rewardPesewas: Math.max(0, Math.round(pick.rewardPesewas ?? base.rewardPesewas ?? 0)),
      requiresApproval: base.kind === 'low_rating_recovery' ? true : Boolean(pick.requiresApproval),
    };
  });
}

/** Ghana (Africa/Accra) is GMT / UTC+0 year-round with no daylight saving time. */
export function isWithinSendingHours(nowMs: number, settings: LoyaltyAutomationSettings): boolean {
  const hour = new Date(nowMs).getUTCHours();
  if (settings.quietStartHour <= settings.quietEndHour) {
    return hour >= settings.quietStartHour && hour < settings.quietEndHour;
  }
  return hour >= settings.quietStartHour || hour < settings.quietEndHour;
}

export function spentThisMonthPesewas(
  actions: readonly LoyaltyAutomationAction[],
  nowMs: number,
): number {
  const now = new Date(nowMs);
  const ym = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  let total = 0;
  for (const a of actions) {
    if (a.status !== 'sent') continue;
    const at = a.decidedAt ?? a.createdAt;
    if (at.startsWith(ym)) total += a.estimatedCostPesewas;
  }
  return total;
}

export function canAfford(
  costPesewas: number,
  spentPesewas: number,
  budgetPesewas: number,
): boolean {
  return spentPesewas + costPesewas <= budgetPesewas;
}

/**
 * Deterministic retention engine. Evaluates opted-in members against enabled playbooks while
 * enforcing all 5 guardrails: Act 843 consent, guest cooldown, monthly budget cap, human approval
 * on low-rating recovery, and quiet hours.
 */
export function evaluateCandidates(input: {
  venueName: string;
  settings: LoyaltyAutomationSettings;
  playbooks: readonly LoyaltyPlaybook[];
  members: readonly Member[];
  lowRatings: readonly LowRatingSignal[];
  existingActions: readonly LoyaltyAutomationAction[];
  nowMs: number;
}): CandidateAction[] {
  const settings = normalizeSettings(input.settings);
  const playbooks = new Map(normalizePlaybooks(input.playbooks).map((p) => [p.kind, p]));
  const cooldownStart = input.nowMs - settings.cooldownDays * DAY;
  const nowIso = new Date(input.nowMs).toISOString();
  const canAutoSend =
    settings.approvalMode === 'auto' && isWithinSendingHours(input.nowMs, settings);

  // Track projected monthly spend (already sent + currently pending + newly drafted).
  let projectedSpend = spentThisMonthPesewas(input.existingActions, input.nowMs);
  for (const a of input.existingActions) {
    if (a.status === 'pending') projectedSpend += a.estimatedCostPesewas;
  }

  const recentMemberIds = new Set<string>();
  for (const a of input.existingActions) {
    if (a.status !== 'pending' && a.status !== 'sent') continue;
    if (Date.parse(a.decidedAt ?? a.createdAt) >= cooldownStart) recentMemberIds.add(a.memberId);
  }

  const lowRatingByMember = new Map<string, LowRatingSignal>();
  for (const r of input.lowRatings) {
    if (r.stars <= 3 && !lowRatingByMember.has(r.memberId)) lowRatingByMember.set(r.memberId, r);
  }

  const drafted: CandidateAction[] = [];
  for (const kind of PLAYBOOK_ORDER) {
    const pb = playbooks.get(kind);
    if (!pb?.enabled) continue;
    const cost = pb.rewardPesewas ?? 0;

    for (const member of input.members) {
      // Guardrail 1 (Act 843): never contact guests without marketing consent.
      if (!member.consent.marketing) continue;
      // Guardrail 2: cooldown + max one outreach per guest per scan.
      if (recentMemberIds.has(member.id)) continue;
      // Guardrail 3: monthly reward budget cap (whole pesewas).
      if (!canAfford(cost, projectedSpend, settings.monthlyBudgetPesewas)) continue;

      const memberActions = input.existingActions.filter((a) => a.memberId === member.id);
      const match = matchPlaybook(
        kind,
        pb,
        member,
        lowRatingByMember.get(member.id),
        memberActions,
        input.venueName,
        input.nowMs,
      );
      if (!match) continue;

      // Guardrails 4 & 5: low_rating_recovery always requires approval; auto-send respects quiet hours.
      const auto = canAutoSend && !pb.requiresApproval && kind !== 'low_rating_recovery';
      drafted.push({
        playbook: kind,
        memberId: member.id,
        memberName: member.firstName?.trim() || 'Guest',
        reason: match.reason,
        channel: pb.channel,
        rewardLabel: pb.rewardLabel,
        estimatedCostPesewas: cost,
        message: match.message.slice(0, 400),
        status: auto ? 'sent' : 'pending',
        createdAt: nowIso,
        decidedAt: auto ? nowIso : null,
      });
      recentMemberIds.add(member.id);
      projectedSpend += cost;
    }
  }
  return drafted;
}

export function computeStats(input: {
  actions: readonly LoyaltyAutomationAction[];
  members: readonly Member[];
  settings: LoyaltyAutomationSettings;
  nowMs: number;
}): LoyaltyAutomationsStats {
  const since30d = input.nowMs - 30 * DAY;
  const memberById = new Map(input.members.map((m) => [m.id, m]));
  let pendingCount = 0;
  let sentLast30Days = 0;
  const returned = new Set<string>();
  let attributedRevenuePesewas = 0;

  for (const a of input.actions) {
    if (a.status === 'pending') pendingCount += 1;
    if (a.status !== 'sent') continue;
    const sentAt = Date.parse(a.decidedAt ?? a.createdAt);
    if (sentAt < since30d) continue;
    sentLast30Days += 1;

    const m = memberById.get(a.memberId);
    if (!m) continue;
    const nextVisit = m.facts.find(
      (f) =>
        f.kind === 'earn' &&
        f.source.type === 'paid_visit' &&
        Date.parse(f.at) > sentAt &&
        Date.parse(f.at) <= sentAt + ATTRIBUTION_WINDOW_MS,
    );
    if (nextVisit && nextVisit.kind === 'earn' && nextVisit.source.type === 'paid_visit') {
      returned.add(m.id);
      attributedRevenuePesewas += Number(nextVisit.source.amountMinor);
    }
  }

  return {
    pendingCount,
    sentLast30Days,
    returnedGuests30d: returned.size,
    attributedRevenuePesewas,
    spentThisMonthPesewas: spentThisMonthPesewas(input.actions, input.nowMs),
    monthlyBudgetPesewas: input.settings.monthlyBudgetPesewas,
  };
}

function matchPlaybook(
  kind: LoyaltyPlaybookKind,
  pb: LoyaltyPlaybook,
  member: Member,
  lowRating: LowRatingSignal | undefined,
  priorActions: readonly LoyaltyAutomationAction[],
  venueName: string,
  nowMs: number,
): { reason: string; message: string } | null {
  const name = member.firstName?.trim() || 'there';
  const visits = member.facts.filter((f) => f.kind === 'earn' && f.source.type === 'paid_visit');

  if (kind === 'low_rating_recovery') {
    if (!lowRating) return null;
    const ratingMs = Date.parse(lowRating.createdAt);
    if (nowMs - ratingMs > pb.triggerDays * DAY) return null;
    if (
      priorActions.some(
        (a) => a.playbook === 'low_rating_recovery' && Date.parse(a.createdAt) >= ratingMs,
      )
    ) {
      return null;
    }
    const quote = lowRating.note ? ` · "${lowRating.note.slice(0, 60)}"` : '';
    return {
      reason: `${lowRating.stars}-star private rating${quote}`,
      message: `Hi ${name}, sorry your last visit at ${venueName} fell short. Here is ${pb.rewardLabel} on us next time.`,
    };
  }

  if (kind === 'birthday') {
    if (!member.birthdayMonthDay) return null;
    if (
      priorActions.some(
        (a) => a.playbook === 'birthday' && nowMs - Date.parse(a.createdAt) < 300 * DAY,
      )
    ) {
      return null;
    }
    const days = daysUntilMonthDay(member.birthdayMonthDay, nowMs);
    if (days === null || days < 0 || days > pb.triggerDays) return null;
    const when =
      days === 0 ? 'Birthday today' : `Birthday in ${days} ${days === 1 ? 'day' : 'days'}`;
    return {
      reason: when,
      message: `Happy early birthday ${name}! Drop by ${venueName} this week for ${pb.rewardLabel.toLowerCase()} on us.`,
    };
  }

  if (kind === 'vip_milestone') {
    if (visits.length === 0 || visits.length % pb.triggerDays !== 0) return null;
    const lastMs = Math.max(...visits.map((v) => Date.parse(v.at)));
    if (
      priorActions.some((a) => a.playbook === 'vip_milestone' && Date.parse(a.createdAt) >= lastMs)
    ) {
      return null;
    }
    return {
      reason: `Reached ${visits.length} paid visits`,
      message: `Thank you for ${visits.length} visits at ${venueName}, ${name}! Enjoy ${pb.rewardLabel} on your card.`,
    };
  }

  // winback
  if (visits.length === 0) return null;
  const lastMs = Math.max(...visits.map((v) => Date.parse(v.at)));
  const idleDays = Math.floor((nowMs - lastMs) / DAY);
  if (idleDays < pb.triggerDays) return null;
  return {
    reason: `${idleDays} days since last visit`,
    message: `Hi ${name}, we miss you at ${venueName}! Enjoy ${pb.rewardLabel.toLowerCase()} this week.`,
  };
}

function daysUntilMonthDay(mmdd: string, nowMs: number): number | null {
  const [mStr, dStr] = mmdd.split('-');
  const month = Number(mStr);
  const day = Number(dStr);
  if (!month || !day) return null;
  const now = new Date(nowMs);
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  let target = Date.UTC(now.getUTCFullYear(), month - 1, day);
  if (target < todayUtc) target = Date.UTC(now.getUTCFullYear() + 1, month - 1, day);
  return Math.round((target - todayUtc) / DAY);
}

function clampInt(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}
