import { StyleSheet, View } from 'react-native';
import type { VenuePublic } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { useTheme } from '@/ui/theme';
import { VenueImage } from '@/ui/VenueImage';
import { VenueLogo } from '@/features/venue';

/**
 * The online page's banner: the venue's photo with rounded corners and its round logo in the
 * bottom-left corner. Taller on wide screens.
 */
export function OnlineBanner({ venue, wide }: { venue: VenuePublic; wide: boolean }) {
  const theme = useTheme();
  const inset = wide ? tokens.space[6] : tokens.space[4];
  return (
    <View style={[styles.banner, { height: wide ? 300 : 168, backgroundColor: theme.wash }]}>
      <VenueImage
        url={venue.banner.url}
        alt={venue.banner.alt ?? venue.name}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.logo, { start: inset, bottom: inset }]}>
        <VenueLogo venue={venue} size={wide ? 104 : 72} ring />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    overflow: 'hidden',
    borderRadius: tokens.radius.lg,
    borderCurve: 'continuous',
  },
  logo: { position: 'absolute' },
});
