import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ghanaPhone } from '../shared/brand.ts';
import type { Member } from '../shared/factsTypes.ts';
import type { LoyaltyAutomationAction } from '../shared/types.ts';
import {
  canAfford,
  computeStats,
  DEFAULT_PLAYBOOKS,
  DEFAULT_SETTINGS,
  evaluateCandidates,
  isWithinSendingHours,
  normalizePlaybooks,
  normalizeSettings,
  spentThisMonthPesewas,
  type LowRatingSignal,
} from './agentEngine.ts';

const NOW = Date.parse('2026-12-10T14:00:00Z'); // 14:00 Accra (within 09:00–20:00)
const DAY = 86_400_000;

function member(overrides: Partial<Member> & { id: string }): Member {
  return {
    phone: ghanaPhone('+233241000001'),
    firstName: 'Ama',
    birthdayMonthDay: null,
    memberSince: '2026-08-01',
    consent: { marketing: true, at: '2026-08-01T10:00:00Z', textVersion: 'v1' },
    facts: [],
    ...overrides,
  };
}

function paidVisit(id: string, daysAgo: number, amount = 5000): Member['facts'][number] {
  return {
    kind: 'earn',
    id,
    at: new Date(NOW - daysAgo * DAY).toISOString(),
    units: 1,
    source: {
      type: 'paid_visit',
      orderId: `ord_${id}`,
      amountMinor: amount as never,
      currency: 'GHS' as never,
    },
  };
}

test('normalizeSettings enforces Act 843 optedInOnly=true and normalizePlaybooks locks low_rating_recovery approval', () => {
  const s = normalizeSettings({ approvalMode: 'auto', optedInOnly: false, cooldownDays: 7 });
  assert.equal(s.optedInOnly, true);
  assert.equal(s.approvalMode, 'auto');
  assert.equal(s.cooldownDays, 7);

  const p = normalizePlaybooks(
    DEFAULT_PLAYBOOKS.map((pb) =>
      pb.kind === 'low_rating_recovery' ? { ...pb, requiresApproval: false } : pb,
    ),
  );
  const rec = p.find((pb) => pb.kind === 'low_rating_recovery')!;
  assert.equal(rec.requiresApproval, true);
});

test('Act 843 gate: never drafts outreach for members without marketing consent', () => {
  const optedOut = member({
    id: 'mem_no',
    firstName: 'Kwame',
    consent: { marketing: false, at: '2026-08-01T10:00:00Z', textVersion: 'v1' },
    facts: [paidVisit('v1', 30)],
  });
  const optedIn = member({
    id: 'mem_yes',
    firstName: 'Ama',
    facts: [paidVisit('v2', 30)],
  });

  const drafted = evaluateCandidates({
    venueName: "Mama's Kitchen",
    settings: DEFAULT_SETTINGS,
    playbooks: DEFAULT_PLAYBOOKS,
    members: [optedOut, optedIn],
    lowRatings: [],
    existingActions: [],
    nowMs: NOW,
  });

  assert.equal(drafted.length, 1);
  assert.equal(drafted[0]!.memberId, 'mem_yes');
  assert.equal(drafted[0]!.playbook, 'winback');
});

test('Cooldown gate: skips members with a pending or sent action within cooldownDays', () => {
  const m = member({ id: 'mem_1', facts: [paidVisit('v1', 30)] });
  const recentSent: LoyaltyAutomationAction = {
    id: 'act_old',
    playbook: 'winback',
    memberId: 'mem_1',
    memberName: 'Ama',
    reason: 'Inactive',
    channel: 'sms',
    rewardLabel: '15% off',
    estimatedCostPesewas: 1200,
    message: 'Hi',
    status: 'sent',
    createdAt: new Date(NOW - 5 * DAY).toISOString(),
    decidedAt: new Date(NOW - 5 * DAY).toISOString(),
  };

  const blocked = evaluateCandidates({
    venueName: "Mama's Kitchen",
    settings: { ...DEFAULT_SETTINGS, cooldownDays: 14 },
    playbooks: DEFAULT_PLAYBOOKS,
    members: [m],
    lowRatings: [],
    existingActions: [recentSent],
    nowMs: NOW,
  });
  assert.equal(blocked.length, 0);

  // Older than 14 days passes cooldown.
  const expired: LoyaltyAutomationAction = {
    ...recentSent,
    createdAt: new Date(NOW - 16 * DAY).toISOString(),
    decidedAt: new Date(NOW - 16 * DAY).toISOString(),
  };
  const allowed = evaluateCandidates({
    venueName: "Mama's Kitchen",
    settings: { ...DEFAULT_SETTINGS, cooldownDays: 14 },
    playbooks: DEFAULT_PLAYBOOKS,
    members: [m],
    lowRatings: [],
    existingActions: [expired],
    nowMs: NOW,
  });
  assert.equal(allowed.length, 1);
});

test('Monthly budget cap gate: stops drafting when projected spend exceeds monthlyBudgetPesewas', () => {
  const m1 = member({ id: 'mem_1', firstName: 'Ama', facts: [paidVisit('v1', 25)] });
  const m2 = member({ id: 'mem_2', firstName: 'Kofi', facts: [paidVisit('v2', 28)] });
  const alreadySpent: LoyaltyAutomationAction = {
    id: 'act_spent',
    playbook: 'winback',
    memberId: 'mem_other',
    memberName: 'Other',
    reason: 'Inactive',
    channel: 'sms',
    rewardLabel: '15% off',
    estimatedCostPesewas: 3500,
    message: 'Hi',
    status: 'sent',
    createdAt: new Date(NOW - 2 * DAY).toISOString(),
    decidedAt: new Date(NOW - 2 * DAY).toISOString(),
  };
  assert.equal(spentThisMonthPesewas([alreadySpent], NOW), 3500);
  assert.equal(canAfford(1500, 3500, 5000), true);
  assert.equal(canAfford(1501, 3500, 5000), false);

  // Budget is 5000 pesewas (GH₵50), 3500 spent → only 1500 left. Win-back default costs 1200.
  // First member fits (3500 + 1200 = 4700 <= 5000), second does not (4700 + 1200 = 5900 > 5000).
  const drafted = evaluateCandidates({
    venueName: "Mama's Kitchen",
    settings: { ...DEFAULT_SETTINGS, monthlyBudgetPesewas: 5000 },
    playbooks: DEFAULT_PLAYBOOKS,
    members: [m1, m2],
    lowRatings: [],
    existingActions: [alreadySpent],
    nowMs: NOW,
  });
  assert.equal(drafted.length, 1);
});

test('Low-rating recovery ALWAYS stays pending even in auto mode; quiet hours hold auto sends', () => {
  const unhappy = member({ id: 'mem_sad', firstName: 'Efua', facts: [paidVisit('v1', 1)] });
  const birthdayGuest = member({
    id: 'mem_bday',
    firstName: 'Kofi',
    birthdayMonthDay: '12-12', // 2 days from Dec 10
    facts: [paidVisit('v2', 3)],
  });
  const lowRatings: LowRatingSignal[] = [
    {
      memberId: 'mem_sad',
      stars: 2,
      note: 'Order took 35 mins',
      createdAt: new Date(NOW - 1 * DAY).toISOString(),
    },
  ];

  // Daytime auto mode: birthday auto-sends, low-rating stays pending.
  assert.equal(isWithinSendingHours(NOW, DEFAULT_SETTINGS), true);
  const daytime = evaluateCandidates({
    venueName: "Mama's Kitchen",
    settings: { ...DEFAULT_SETTINGS, approvalMode: 'auto' },
    playbooks: DEFAULT_PLAYBOOKS,
    members: [unhappy, birthdayGuest],
    lowRatings,
    existingActions: [],
    nowMs: NOW,
  });
  const recAction = daytime.find((a) => a.memberId === 'mem_sad')!;
  const bdayAction = daytime.find((a) => a.memberId === 'mem_bday')!;
  assert.equal(recAction.playbook, 'low_rating_recovery');
  assert.equal(recAction.status, 'pending');
  assert.equal(bdayAction.playbook, 'birthday');
  assert.equal(bdayAction.status, 'sent');

  // Late night (22:00 Accra): even birthday stays pending during quiet hours.
  const night = Date.parse('2026-12-10T22:00:00Z');
  assert.equal(isWithinSendingHours(night, DEFAULT_SETTINGS), false);
  const nighttime = evaluateCandidates({
    venueName: "Mama's Kitchen",
    settings: { ...DEFAULT_SETTINGS, approvalMode: 'auto' },
    playbooks: DEFAULT_PLAYBOOKS,
    members: [birthdayGuest],
    lowRatings: [],
    existingActions: [],
    nowMs: night,
  });
  assert.equal(nighttime[0]!.status, 'pending');
});

test('VIP milestone triggers on exact multiple of triggerDays and stats attribute returning orders', () => {
  const vip = member({
    id: 'mem_vip',
    firstName: 'Yaw',
    facts: Array.from({ length: 10 }, (_, i) => paidVisit(`v${i}`, 10 - i, 6000)),
  });
  const drafted = evaluateCandidates({
    venueName: "Mama's Kitchen",
    settings: DEFAULT_SETTINGS,
    playbooks: DEFAULT_PLAYBOOKS,
    members: [vip],
    lowRatings: [],
    existingActions: [],
    nowMs: NOW,
  });
  assert.equal(drafted.length, 1);
  assert.equal(drafted[0]!.playbook, 'vip_milestone');
  assert.equal(drafted[0]!.estimatedCostPesewas, 0);

  // Attribution: member received outreach 5 days ago and placed a paid visit 2 days ago (6000 pesewas).
  const sentAction: LoyaltyAutomationAction = {
    id: 'act_1',
    playbook: 'winback',
    memberId: 'mem_vip',
    memberName: 'Yaw',
    reason: 'Inactive',
    channel: 'sms',
    rewardLabel: '15% off',
    estimatedCostPesewas: 1200,
    message: 'Hi',
    status: 'sent',
    createdAt: new Date(NOW - 5 * DAY).toISOString(),
    decidedAt: new Date(NOW - 5 * DAY).toISOString(),
  };
  const stats = computeStats({
    actions: [sentAction],
    members: [vip],
    settings: DEFAULT_SETTINGS,
    nowMs: NOW,
  });
  assert.equal(stats.sentLast30Days, 1);
  assert.equal(stats.returnedGuests30d, 1);
  assert.equal(stats.attributedRevenuePesewas, 6000);
  assert.equal(stats.spentThisMonthPesewas, 1200);
});
