import type { FloorStatus } from '../../floor/floorStatus';

/** The i18n key for each status word, so a table never rests on colour alone. */
export const STATUS_LABEL: Record<FloorStatus, string> = {
  free: 'owner.free',
  seated: 'owner.seated',
  ordered: 'owner.ordered',
  waiting_to_pay: 'owner.waitingPay',
  needs_waiter: 'owner.needsWaiter',
};
