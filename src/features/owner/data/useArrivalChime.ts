import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAudioPlayer } from 'expo-audio';
import { api } from '@/lib/api';
import { useOwnerSession } from '@/features/session';
import { chimeStep, type ChimeState } from '../desk/arrivals';
import { latestUpdatedAt } from '../desk/mergeOrders';
import { ownerKeys } from './keys';
import { useOwnerPrefs } from './ownerPrefs';
import { useOwnerPollMs } from './liveState';

const CHIME = require('../../../../assets/sounds/new-order.wav');

/**
 * Rings once when new orders arrive, on any owner screen, while the app is open.
 * Browsers only allow sound after someone has tapped the page, which signing in already does.
 */
export function useArrivalChime() {
  // Slower while the live stream is open; see useVenueLive.
  const pollMs = useOwnerPollMs();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const role = useOwnerSession((state) => state.role);
  const on = useOwnerPrefs((state) => state.chime);
  const hearsOrders =
    role === 'owner' || role === 'manager' || role === 'waiter' || role === 'kitchen';
  const player = useAudioPlayer(CHIME);
  // After the first answer, each poll asks only for orders changed since the newest one we have.
  // The venue id is stored with it so a location switch does not reuse the previous watermark.
  const since = useRef<{ venueId: string; at?: string }>({ venueId: '' });

  const orders = useQuery({
    queryKey: ownerKeys.liveOrders(venueId),
    queryFn: async () => {
      const startedAtVenue = since.current.venueId;
      const mine = startedAtVenue === venueId ? since.current.at : undefined;
      const page = await api.ownerListOrders(venueId, { live: true, updatedSince: mine });
      const latest = latestUpdatedAt(page.items);
      // A slow answer from the previous venue must not wipe this venue's watermark.
      const currentVenue = since.current.venueId;
      const claim =
        currentVenue === venueId || (mine === undefined && currentVenue === startedAtVenue);
      if (claim) since.current = { venueId, at: latest ?? mine };
      return page;
    },
    enabled: Boolean(venueId) && hearsOrders,
    refetchInterval: pollMs,
  });

  const seen = useRef<ChimeState>({ orders: null });
  // A new venue (location switch) starts fresh, so its existing orders don't ring.
  useEffect(() => {
    seen.current = { orders: null };
  }, [venueId]);

  useEffect(() => {
    const step = chimeStep(seen.current, {
      // A switched-off query can still return cached data, so check the role here too.
      orderIds: hearsOrders && orders.data ? orders.data.items.map((order) => order.id) : null,
      on,
    });
    seen.current = step.state;
    if (step.ring) {
      void player.seekTo(0);
      player.play();
    }
  }, [orders.data, hearsOrders, on, player]);
}
