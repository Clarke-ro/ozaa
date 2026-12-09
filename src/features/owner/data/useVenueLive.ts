import { useEffect, useState } from 'react';
import { focusManager, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { DEMO } from '@/lib/demo';
import { useOwnerSession } from '@/features/session';
import { invalidateOwnerQueries } from './invalidateOwnerQueries';
import { liveKeys } from './liveKeys';
import { useLiveState } from './liveState';

// The real server has no stream until BUILD.md 9.7b. Asking for it there only logs 404s (which
// e2e/pay-in-person.spec.ts fails on), so real-server builds keep polling every 5 s until then.
// 9.7b turns this on everywhere.
const LIVE_UPDATES_ENABLED = DEMO;

/**
 * Keeps one live stream open for the venue while staff are signed in and the app is in front
 * (BUILD.md 9.7). Each nudge refreshes the lists it names; the screens' own polls slow to 30 s
 * while it is open. In the background it closes, like polling (src/lib/queryLifecycle.ts).
 * Mounted once, in the owner layout.
 */
export function useVenueLive(): void {
  const venueId = useOwnerSession((state) => state.venueId);
  // Only whether someone is signed in: a fresh token each hour must not reopen the stream.
  const signedIn = useOwnerSession((state) => Boolean(state.accessToken));
  const setState = useLiveState((store) => store.set);
  const client = useQueryClient();
  const [inFront, setInFront] = useState(() => focusManager.isFocused());

  useEffect(() => focusManager.subscribe(setInFront), []);

  useEffect(() => {
    if (!LIVE_UPDATES_ENABLED || !venueId || !signedIn || !inFront) {
      setState('down');
      return;
    }
    const stop = api.ownerWatchVenue(venueId, {
      onState: setState,
      onEvent: (event) => invalidateOwnerQueries(client, liveKeys(event.kind, venueId)),
    });
    return () => {
      stop();
      setState('down');
    };
  }, [venueId, signedIn, inFront, client, setState]);
}
