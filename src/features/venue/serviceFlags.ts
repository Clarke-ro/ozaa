import { EVENTS_ENABLED, RESERVATIONS_ENABLED } from '@/lib/features';

/**
 * Services whose UI is hidden behind a disabled feature flag. Unlike NOT_BUILT (which shows a
 * "Coming later" row in owner settings), flagged-off services disappear from both guest and owner
 * views while keeping all underlying code and API data intact.
 */
export function isServiceFlaggedOff(
  id: string,
  flags: { reservations: boolean; events: boolean } = {
    reservations: RESERVATIONS_ENABLED,
    events: EVENTS_ENABLED,
  },
): boolean {
  if (id === 'reserve') return !flags.reservations;
  if (id === 'events') return !flags.events;
  return false;
}
