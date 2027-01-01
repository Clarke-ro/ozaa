import { useQuery } from '@tanstack/react-query';
import { create } from 'zustand';
import { api } from '@/lib/api';
import { useGuestSession } from '@/features/session';
import { buildGuestNotes, unseenGuestNotes, type GuestNote } from './guestNotes';
import { guestKeys } from '@/lib/queryKeys';
import { POLL_MS } from '@/lib/polling';

/** When the guest last opened Notifications, for this visit. */
export const useGuestNotesSeen = create<{ at: number | null; mark: (at: number) => void }>(
  (set) => ({ at: null, mark: (at) => set({ at }) }),
);

/** The guest's notifications and how many are new. Reads the same cache as Status. */
export function useGuestNotes(slug: string): {
  notes: GuestNote[];
  unseen: number;
  loading: boolean;
} {
  const orderId = useGuestSession((s) => (s.slug === slug ? s.orderId : null));
  const hydrated = useGuestSession((s) => s.hydrated);
  const seen = useGuestNotesSeen((s) => s.at);
  const order = useQuery({
    queryKey: guestKeys.order(orderId),
    queryFn: () => api.getOrder(orderId ?? ''),
    enabled: Boolean(orderId),
    refetchInterval: POLL_MS.guest,
  });
  const notes = buildGuestNotes({
    order: order.data ?? null,
  });
  return {
    notes,
    unseen: unseenGuestNotes(notes, seen),
    loading: !hydrated || (Boolean(orderId) && order.isLoading),
  };
}
