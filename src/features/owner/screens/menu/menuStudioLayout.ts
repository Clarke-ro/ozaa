import { foodCardColumns } from '@/ui/foodCardColumns';
import { tokens } from '@/theme/tokens';

export type StudioTool = 'template' | 'layout' | 'color' | 'font' | 'brand' | 'reorder';

export type StudioWorkspaceState = {
  /** True when the right Customize studio is expanded and the left dish grid is collapsed. */
  customizing: boolean;
  activeTool: StudioTool;
};

export const INITIAL_STUDIO_STATE: StudioWorkspaceState = {
  customizing: false,
  activeTool: 'template',
};

/** Flips between default split view (dishes + preview + narrow dock) and expanded Customize view. */
export function toggleCustomize(state: StudioWorkspaceState): StudioWorkspaceState {
  return { ...state, customizing: !state.customizing };
}

/** Expands Customize mode (collapsing the dish grid) and focuses the chosen customization tool. */
export function pickStudioTool(
  _state: StudioWorkspaceState,
  activeTool: StudioTool,
): StudioWorkspaceState {
  return { customizing: true, activeTool };
}

/** Restores the dish grid and collapses the right Customize studio back to its narrow icon dock. */
export function collapseCustomize(state: StudioWorkspaceState): StudioWorkspaceState {
  return { ...state, customizing: false };
}

const STUDIO_GAP = 10;
// Compact half-size mini card floor inside the split Menu Studio so cards stay small and the
// preview + customization dock gets generous space (Clarke, 31 Dec 2026).
const STUDIO_CARD_MIN = 138;

/**
 * Compact dish grid column count on the Owner Menu page:
 * - In the desktop split Menu Studio (`split = true`), fits 3 compact mini cards per row (~145-170 px)
 *   and 4 on very wide shelves (>= 600 px) so cards stay half-size beside the live phone preview.
 * - Outside split mode (phones/tablets), uses standard responsive FoodCard columns.
 */
export function studioGridColumns(width: number, split: boolean): number {
  if (!Number.isFinite(width) || width <= 0) return 2;
  if (split) {
    return foodCardColumns(width, STUDIO_GAP, 4, STUDIO_CARD_MIN, 2);
  }
  return foodCardColumns(width, tokens.space[4]);
}
