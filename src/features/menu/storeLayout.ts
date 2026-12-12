import { useWindowDimensions } from 'react-native';
import { tokens } from '@/theme/tokens';

/** The online page's white panel is never wider than this (design canvas, 30 Nov 2026). */
export const PANEL_MAX = 1240;
/** From this width the online page is laid out for desktop. */
export const STORE_WIDE = 900;
const GAP = tokens.space[4];

/**
 * Sizes for the online page's storefront layout (design canvas, Clarke 30 Nov 2026): grey page
 * with a white panel (edge to edge on phones), big section titles, and sideways cards as wide as
 * a grid column on desktop (four to a row).
 */
export function useStoreLayout() {
  const { width } = useWindowDimensions();
  const wide = width >= STORE_WIDE;
  const gutter = wide ? tokens.space[6] : 0;
  const inner = Math.min(width - gutter * 2, PANEL_MAX) - tokens.grid.mobile.margin * 2;
  return {
    wide,
    /** Grey space either side of the panel. */
    gutter,
    /** Section titles: Most ordered, Full menu, Mains… */
    heading: wide ? { fontSize: 32, lineHeight: 40 } : { fontSize: 24, lineHeight: 30 },
    /** A card in a sideways row: two and a bit on a phone, a grid column on desktop. */
    cardWidth: wide ? Math.floor((inner - GAP * 3) / 4) : 176,
    gap: GAP,
  };
}
