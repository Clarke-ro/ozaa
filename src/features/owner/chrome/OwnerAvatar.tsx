import { StyleSheet, View } from 'react-native';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { fontFamily, useTheme } from '@/ui/theme';

/** The signed-in person's round photo, or the first letter of their name when they have none. */
export function OwnerAvatar({
  url,
  name,
  size,
}: {
  url: string | null;
  name: string;
  size: number;
}) {
  const theme = useTheme();
  const initial = name.trim().slice(0, 1).toUpperCase();
  return (
    <View
      style={[
        styles.circle,
        { width: size, height: size, backgroundColor: theme.wash, borderColor: theme.line },
      ]}
    >
      {url ? (
        // The name sits right beside it, so the photo needs no words of its own.
        <VenueImage url={url} alt="" style={StyleSheet.absoluteFill} />
      ) : (
        <Text style={[styles.initial, { color: theme.text, fontSize: size * 0.44 }]}>
          {initial}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { fontFamily: fontFamily.strong },
});
