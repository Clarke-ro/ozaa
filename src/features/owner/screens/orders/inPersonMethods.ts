import type { GuestPayMethods, ManualPaymentMethod } from '@/lib/api/types';
import { MANUAL_MOMO_ENABLED } from '@/lib/features';

/**
 * The in-person payment methods staff can record for counter and table bills.
 * Standalone manual MoMo (`momo_merchant`) is off while Paystack handles Mobile Money;
 * if all manual methods are switched off, cash stays available as a last-resort fallback.
 */
export function inPersonMethods(
  methods: GuestPayMethods | undefined,
  flags: { manualMomo: boolean } = { manualMomo: MANUAL_MOMO_ENABLED },
): ManualPaymentMethod[] {
  const list: ManualPaymentMethod[] = [];
  if (methods?.cash !== false) list.push('cash');
  if (methods?.cardMachine) list.push('card_machine');
  if (methods?.bankTransfer) list.push('bank_transfer');
  if (flags.manualMomo && methods?.momo) list.push('momo_merchant');
  return list.length > 0 ? list : ['cash'];
}
