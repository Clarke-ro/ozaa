import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { ownerSessionStorage } from './ownerStorage';
import { ownerRefresher } from './ownerRefresh';
import {
  api,
  ownerAuth,
  setAccessToken,
  setOnGuestUnauthorized,
  setGuestToken,
  setLoyaltyToken as setApiLoyaltyToken,
  setOnUnauthorized,
} from '@/lib/api';
import type { StaffRole } from '@/lib/api/types';

type GuestSessionState = {
  token: string | null;
  slug: string | null;
  tableCode: string | null;
  /** The secret from the table's QR code (?k=), so a run-out visit can start again at that table. */
  tableKey: string | null;
  orderId: string | null;
  loyaltyToken: string | null;
  /** False until the saved visit has been read back (instant on web, a moment on phones). */
  hydrated: boolean;
  markHydrated: () => void;
  saveGuest: (input: {
    token: string;
    slug: string;
    tableCode: string | null;
    tableKey?: string | null;
    orderId?: string | null;
  }) => void;
  setOrderId: (orderId: string) => void;
  setLoyaltyToken: (token: string | null) => void;
  /**
   * The online-ordering link (/slug) was opened. A table visit at this venue ends here, so the
   * customer orders online and never to a table they left. Their own online order is kept.
   */
  startOnlineVisit: (slug: string) => void;
};

type OwnerSessionState = {
  /** Clerk's short-lived token, kept so the first calls after a restart don't wait on Clerk. */
  accessToken: string | null;
  venueId: string | null;
  role: StaffRole | null;
  firstName: string | null;
  /** False until the saved session has been read back, so the layout does not bounce to sign-in. */
  hydrated: boolean;
  /** Transient destination right after login (e.g. /owner/setup after onboarding); never persisted. */
  postLoginHref: string | null;
  markHydrated: () => void;
  saveOwner: (input: {
    accessToken: string;
    venueId: string;
    role: StaffRole;
    firstName: string;
    postLoginHref?: string | null;
  }) => void;
  clearPostLoginHref: () => void;
  /** A new token from Clerk; who is signed in stays the same. */
  saveToken: (accessToken: string) => void;
  switchVenue: (venueId: string) => void;
  clearOwner: () => void;
};

/**
 * The guest's visit: table, order and loyalty sign-in. Saved like the owner's sign-in (web:
 * sessionStorage, so a refresh keeps the order and closing the tab ends the visit; phones: the
 * secure keychain). Only ids and tokens, never a phone number or name (Act 843).
 */
export const useGuestSession = create<GuestSessionState>()(
  persist(
    (set, get) => ({
      token: null,
      slug: null,
      tableCode: null,
      tableKey: null,
      orderId: null,
      loyaltyToken: null,
      hydrated: false,
      markHydrated: () => set({ hydrated: true }),
      saveGuest: ({ token, slug, tableCode, tableKey = null, orderId = null }) => {
        setGuestToken(token);
        set({ token, slug, tableCode, tableKey: tableCode ? tableKey : null, orderId });
      },
      setOrderId: (orderId) => set({ orderId }),
      setLoyaltyToken: (loyaltyToken) => {
        setApiLoyaltyToken(loyaltyToken);
        set({ loyaltyToken });
      },
      startOnlineVisit: (slug) => {
        const state = get();
        if (state.slug !== slug || state.tableCode === null) return;
        setGuestToken(null);
        set({ token: null, tableCode: null, tableKey: null, orderId: null });
      },
    }),
    {
      name: 'cravins-guest-visit',
      storage: createJSONStorage(() => ownerSessionStorage),
      partialize: ({ token, slug, tableCode, tableKey, orderId, loyaltyToken }) => ({
        token,
        slug,
        tableCode,
        tableKey,
        orderId,
        loyaltyToken,
      }),
      onRehydrateStorage: (initial) => (state) => {
        // The API client keeps its own copies of the tokens; hand it the saved ones.
        if (state?.token) setGuestToken(state.token);
        if (state?.loyaltyToken) setApiLoyaltyToken(state.loyaltyToken);
        (state ?? initial).markHydrated();
      },
    },
  ),
);

export const useOwnerSession = create<OwnerSessionState>()(
  persist(
    (set) => ({
      accessToken: null,
      venueId: null,
      role: null,
      firstName: null,
      hydrated: false,
      postLoginHref: null,
      markHydrated: () => set({ hydrated: true }),
      saveOwner: ({ accessToken, venueId, role, firstName, postLoginHref = null }) => {
        setAccessToken(accessToken);
        set({ accessToken, venueId, role, firstName, postLoginHref });
      },
      clearPostLoginHref: () => set({ postLoginHref: null }),
      saveToken: (accessToken) => {
        setAccessToken(accessToken);
        set({ accessToken });
      },
      switchVenue: (venueId) => set({ venueId }),
      clearOwner: () => {
        setAccessToken(null);
        set({
          accessToken: null,
          venueId: null,
          role: null,
          firstName: null,
          postLoginHref: null,
        });
      },
    }),
    {
      name: 'cravins-owner-session',
      storage: createJSONStorage(() => ownerSessionStorage),
      partialize: ({ accessToken, venueId, role, firstName }) => ({
        accessToken,
        venueId,
        role,
        firstName,
      }),
      onRehydrateStorage: (initial) => (state) => {
        // The API client keeps its own copy of the token; hand it the saved one.
        if (state?.accessToken) setAccessToken(state.accessToken);
        // If storage failed there is no state; mark the initial one so sign-in still shows.
        (state ?? initial).markHydrated();
      },
    },
  ),
);

// An expired owner token is swapped for a new one from Clerk behind the scenes
// (src/lib/api/ownerRetry.ts). If the Clerk sign-in has ended, the layout shows sign-in.
setOnUnauthorized(
  ownerRefresher({
    freshToken: () => ownerAuth.getToken({ fresh: true }),
    save: (token) => useOwnerSession.getState().saveToken(token),
    signOut: () => useOwnerSession.getState().clearOwner(),
  }),
);

// A guest's session runs out (or, in the demo, a page reload forgets it). When sending an order
// comes back 401, start a new session for the same venue and table and try
// once more, so a guest never sees "unauthorized" (src/lib/api/guestRetry.ts). A table visit
// needs the QR code's key again; if the owner has made a new QR code since, this fails and the
// guest is asked to scan again.
setOnGuestUnauthorized(async () => {
  const { slug, tableCode, tableKey } = useGuestSession.getState();
  if (!slug) return false;
  const session = await api.createGuestSession({
    venueSlug: slug,
    tableCode: tableCode ?? undefined,
    tableKey: tableCode ? (tableKey ?? undefined) : undefined,
  });
  useGuestSession.getState().saveGuest({ token: session.guestToken, slug, tableCode, tableKey });
  return true;
});
