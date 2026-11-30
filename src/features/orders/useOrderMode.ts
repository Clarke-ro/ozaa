import { create } from 'zustand';
import type { OrderMode } from './orderMode';

type ModeState = {
  /** The guest's last choice per venue slug. Not personal data, kept in memory only. */
  bySlug: Record<string, OrderMode>;
  setMode: (slug: string, mode: OrderMode) => void;
};

/**
 * Pickup or Delivery, chosen at the top of the online page and again in checkout. One store, so
 * both places always show the same choice (BUILD.md 5b.7).
 */
export const useOrderMode = create<ModeState>((set) => ({
  bySlug: {},
  setMode: (slug, mode) => set((state) => ({ bySlug: { ...state.bySlug, [slug]: mode } })),
}));

/** The chosen mode for a venue, pickup until the guest picks. */
export const chosenMode = (state: ModeState, slug: string): OrderMode =>
  state.bySlug[slug] ?? 'pickup';
