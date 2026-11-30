import { StyleSheet, View } from 'react-native';
import type { VenuePublic } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { ActiveOrderStrip } from '@/features/history';
import { useStoreLayout } from '@/features/menu';

/**
 * The top of the online page's white panel: the order being followed, if any. The venue's name
 * is in the top bar and offers are the banners below, so there is no photo or name block here
 * (Clarke, 30 Nov 2026).
 */
export function OnlineHero({ venue }: { venue: VenuePublic }) {
  const { wide } = useStoreLayout();
  return (
    <View style={[styles.top, wide && styles.topWide]}>
      <ActiveOrderStrip slug={venue.slug} />
    </View>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: tokens.grid.mobile.margin, paddingTop: tokens.space[3] },
  topWide: { paddingTop: tokens.space[5] },
});
