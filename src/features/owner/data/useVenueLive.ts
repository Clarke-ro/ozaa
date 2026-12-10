import { useEffect, useState } from 'react';
import { focusManager, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useOwnerSession } from '@/features/session';
import { invalidateOwnerQueries } from './invalidateOwnerQueries';
import { liveKeys } from './liveKeys';
import { useLiveState } from './liveState';

/**
 * Keeps one live stream open for the venue while staff are signed in and the app is in front
 * (BUILD.md 9.7 & 9.7b). Each nudge refreshes the lists it names; the screens' own polls slow
 * to 30 s while it is open. In the background it closes, like polling (src/lib/queryLifecycle.ts).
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
    if (!venueId || !signedIn || !inFront) {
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
