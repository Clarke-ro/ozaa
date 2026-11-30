import { StyleSheet, View } from 'react-native';
import type { VenuePublic } from '@/lib/api/types';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { VenueImage } from '@/ui/VenueImage';

/** The venue's round logo, or its initials in the venue colour when it has none. */
export function VenueLogo({
  venue,
  size,
  ring = false,
}: {
  venue: Pick<VenuePublic, 'logo' | 'name' | 'initials'>;
  size: number;
  /** A white ring, for a logo that sits on a photo. */
  ring?: boolean;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.logo,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.fill },
        ring && { borderWidth: Math.max(3, size / 24), borderColor: theme.white },
      ]}
    >
      {venue.logo ? (
        <VenueImage url={venue.logo.url} alt={venue.logo.alt ?? venue.name} style={styles.image} />
      ) : (
        <Text variant={size >= 64 ? 'title' : 'body-strong'} style={{ color: theme.onFill }}>
          {venue.initials ?? venue.name.slice(0, 2).toUpperCase()}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
});
