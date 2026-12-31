import { useWindowDimensions } from 'react-native';
import { tokens } from '@/theme/tokens';

/** Mobile-first guest menu column max width, even on desktop browsers (Clarke, 31 Dec 2026). */
export const MOBILE_PANEL_MAX = 560;
/** Alias kept for shared storefront bar/footer/banner alignment with the mobile-first column. */
export const PANEL_MAX = MOBILE_PANEL_MAX;
/** From this width the browser has room beside the mobile-first menu for the desktop QR card. */
export const STORE_WIDE = 900;
const GAP = tokens.space[3] + 2;

/**
 * Mobile-first sizes for the guest menu across phones and desktop browsers: a centered 560 px
 * column on wide screens (edge to edge on phones), crisp section headings, and proportionate
 * sideways cards inside the column.
 */
export function useStoreLayout() {
  const { width } = useWindowDimensions();
  const wide = width >= STORE_WIDE;
  const gutter = wide ? tokens.space[6] : 0;
  const inner = Math.min(width - gutter * 2, MOBILE_PANEL_MAX) - tokens.grid.mobile.margin * 2;
  return {
    wide,
    /** Outer canvas space either side of the mobile-first column on desktop. */
    gutter,
    /** Section titles: Most ordered, Full menu, Mains… */
    heading: { fontSize: 21, lineHeight: 27 },
    /** Sideways card width inside the mobile-first column (two cards + peek). */
    cardWidth: Math.min(184, Math.max(156, Math.floor((inner - GAP) * 0.48))),
    gap: GAP,
  };
}
