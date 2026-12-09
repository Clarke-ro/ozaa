import { create } from 'zustand';
import { ownerPollMs, type LiveState } from '@/lib/live/pollMs';

/** Whether the owner's live stream is open right now. Set by useVenueLive, read by the polls. */
export const useLiveState = create<{ state: LiveState; set: (state: LiveState) => void }>(
  (set) => ({
    state: 'down',
    set: (state) => set({ state }),
  }),
);

/** How often this owner screen should poll now: 30 s while live, `downMs` (5 s) otherwise. */
export function useOwnerPollMs(downMs?: number): number {
  return ownerPollMs(
    useLiveState((store) => store.state),
    downMs,
  );
}
