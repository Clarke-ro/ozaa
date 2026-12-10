import { ApiError } from '@/lib/api/errors';
import type {
  LoyaltyActionDecisionInput,
  LoyaltyAutomationAction,
  LoyaltyAutomationScanResult,
  LoyaltyAutomationSettings,
  LoyaltyAutomationsPatch,
  LoyaltyAutomationsView,
  LoyaltyPlaybook,
} from '@/lib/api/types';

type VenueAutomationState = {
  settings: LoyaltyAutomationSettings;
  playbooks: LoyaltyPlaybook[];
  actions: LoyaltyAutomationAction[];
};

const HOUR = 3_600_000;
const DAY = 86_400_000;

function defaultPlaybooks(): LoyaltyPlaybook[] {
  return [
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
}

function seedVenueState(now: number): VenueAutomationState {
  return {
    settings: {
      approvalMode: 'ask_first',
      monthlyBudgetPesewas: 50_000,
      cooldownDays: 14,
      quietStartHour: 9,
      quietEndHour: 20,
      optedInOnly: true,
    },
    playbooks: defaultPlaybooks(),
    actions: [
      {
        id: 'laa_seed_1',
        playbook: 'winback',
        memberId: 'mem_ama',
        memberName: 'Ama Mensah',
        reason: '24 days since last visit',
        channel: 'sms',
        rewardLabel: '15% off next order',
        estimatedCostPesewas: 1_200,
        message:
          "Hi Ama, we miss you at Mama's Kitchen! Enjoy 15% off your next Jollof & chicken order this week.",
        status: 'pending',
        createdAt: new Date(now - 3 * HOUR).toISOString(),
        decidedAt: null,
      },
      {
        id: 'laa_seed_2',
        playbook: 'birthday',
        memberId: 'mem_kofi',
        memberName: 'Kofi Boateng',
        reason: 'Birthday in 3 days',
        channel: 'whatsapp',
        rewardLabel: 'Free drink or dessert',
        estimatedCostPesewas: 1_500,
        message:
          "Happy early birthday Kofi! Drop by Mama's Kitchen this week for a chilled Sobolo on us.",
        status: 'pending',
        createdAt: new Date(now - 2 * HOUR).toISOString(),
        decidedAt: null,
      },
      {
        id: 'laa_seed_3',
        playbook: 'low_rating_recovery',
        memberId: 'mem_efua',
        memberName: 'Efua Darko',
        reason: '2-star private rating · "Order took 35 mins"',
        channel: 'sms',
        rewardLabel: 'GH₵25 voucher',
        estimatedCostPesewas: 2_500,
        message:
          'Hi Efua, sorry for the wait on your last visit. Here is a GH₵25 voucher on your next meal.',
        status: 'pending',
        createdAt: new Date(now - HOUR).toISOString(),
        decidedAt: null,
      },
      {
        id: 'laa_seed_4',
        playbook: 'vip_milestone',
        memberId: 'mem_yaw',
        memberName: 'Yaw Osei',
        reason: 'Reached 10 paid visits',
        channel: 'sms',
        rewardLabel: '+2 bonus stamps',
        estimatedCostPesewas: 0,
        message:
          "Thank you for 10 visits at Mama's Kitchen, Yaw! Enjoy +2 bonus stamps on your card.",
        status: 'sent',
        createdAt: new Date(now - 6 * HOUR).toISOString(),
        decidedAt: new Date(now - 2 * HOUR).toISOString(),
      },
      {
        id: 'laa_seed_5',
        playbook: 'winback',
        memberId: 'mem_abena',
        memberName: 'Abena K.',
        reason: '26 days since last visit',
        channel: 'sms',
        rewardLabel: '15% off next order',
        estimatedCostPesewas: 1_400,
        message: "Hi Abena, we miss you at Mama's Kitchen! Enjoy 15% off next order this week.",
        status: 'sent',
        createdAt: new Date(now - 2 * DAY).toISOString(),
        decidedAt: new Date(now - DAY).toISOString(),
      },
    ],
  };
}

/** Stateful mock backing the Agentic Loyalty endpoints during local frontend work. */
export function createMockLoyaltyAutomations(now: () => number) {
  const byVenue = new Map<string, VenueAutomationState>();
  let seq = 1;

  const stateFor = (venueId: string): VenueAutomationState => {
    let state = byVenue.get(venueId);
    if (!state) {
      state = seedVenueState(now());
      byVenue.set(venueId, state);
    }
    return state;
  };

  const viewFor = (venueId: string): LoyaltyAutomationsView => {
    const state = stateFor(venueId);
    const queue = state.actions.filter((a) => a.status === 'pending');
    const recentLog = state.actions.filter((a) => a.status !== 'pending');
    const sent = recentLog.filter((a) => a.status === 'sent');
    const spentThisMonthPesewas = sent.reduce((sum, a) => sum + a.estimatedCostPesewas, 12_600);
    return {
      settings: { ...state.settings, optedInOnly: true },
      playbooks: state.playbooks.map((p) => ({ ...p })),
      queue: queue.map((a) => ({ ...a })),
      recentLog: recentLog.map((a) => ({ ...a })),
      stats: {
        pendingCount: queue.length,
        sentLast30Days: sent.length + 16,
        returnedGuests30d: 18,
        attributedRevenuePesewas: 214_000,
        spentThisMonthPesewas,
        monthlyBudgetPesewas: state.settings.monthlyBudgetPesewas,
      },
    };
  };

  return {
    get(venueId: string): LoyaltyAutomationsView {
      return viewFor(venueId);
    },
    patch(venueId: string, patch: LoyaltyAutomationsPatch): LoyaltyAutomationsView {
      const state = stateFor(venueId);
      if (patch.settings) {
        state.settings = {
          ...state.settings,
          ...patch.settings,
          optedInOnly: true,
        };
      }
      if (patch.playbooks) {
        state.playbooks = patch.playbooks.map((pb) => ({
          ...pb,
          requiresApproval: pb.kind === 'low_rating_recovery' ? true : pb.requiresApproval,
        }));
      }
      return viewFor(venueId);
    },
    scan(venueId: string): LoyaltyAutomationScanResult {
      const state = stateFor(venueId);
      const winback = state.playbooks.find((p) => p.kind === 'winback');
      if (!winback?.enabled) return { createdCount: 0, view: viewFor(venueId) };
      const id = `laa_scan_${seq++}`;
      const ts = new Date(now()).toISOString();
      const auto = state.settings.approvalMode === 'auto' && !winback.requiresApproval;
      state.actions.unshift({
        id,
        playbook: 'winback',
        memberId: `mem_scan_${seq}`,
        memberName: 'Nana Adjei',
        reason: `${winback.triggerDays + 5} days since last visit`,
        channel: winback.channel,
        rewardLabel: winback.rewardLabel,
        estimatedCostPesewas: winback.rewardPesewas ?? 1_200,
        message: `Hi Nana, we miss you at Mama's Kitchen! Enjoy ${winback.rewardLabel.toLowerCase()} this week.`,
        status: auto ? 'sent' : 'pending',
        createdAt: ts,
        decidedAt: auto ? ts : null,
      });
      return { createdCount: 1, view: viewFor(venueId) };
    },
    decide(
      venueId: string,
      actionId: string,
      input: LoyaltyActionDecisionInput,
    ): LoyaltyAutomationAction {
      const state = stateFor(venueId);
      const item = state.actions.find((a) => a.id === actionId);
      if (!item) throw new ApiError(404, 'action_not_found', 'That outreach item was not found.');
      if (item.status !== 'pending') {
        throw new ApiError(
          400,
          'action_already_decided',
          'That outreach item has already been decided.',
        );
      }
      if (input.decision === 'approve') {
        const view = viewFor(venueId);
        if (
          view.stats.spentThisMonthPesewas + item.estimatedCostPesewas >
          state.settings.monthlyBudgetPesewas
        ) {
          throw new ApiError(
            400,
            'budget_exceeded',
            'Approving this reward would exceed your monthly cap.',
          );
        }
        item.status = 'sent';
        if (input.message?.trim()) item.message = input.message.trim();
      } else {
        item.status = 'dismissed';
      }
      item.decidedAt = new Date(now()).toISOString();
      return { ...item };
    },
  };
}
