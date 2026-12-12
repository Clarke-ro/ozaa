import { StyleSheet, View } from 'react-native';
import { UtensilsCrossed } from 'lucide-react-native';
import type { MenuItem } from '@/lib/api/types';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { VenueImage } from '@/ui/VenueImage';

// Largest plate on a wide register. Narrow columns (phones) shrink it to fit.
const PLATE_MAX = 124;
// Dish photos are mostly a plate shot from above on a table. A slight zoom inside the circle
// trims the table edge so the dish reads as a round plate (Clarke's inspiration, 11 Dec 2026).
const ZOOM = 1.13;

/**
 * The dish photo as a round plate with a soft shadow. When the dish is in the order, a dark ring
 * goes round the plate and a count badge sits on its top right. The badge is for the eye only:
 * the stepper under the dish already tells screen readers the count.
 */
export function DishPlate({
  item,
  count,
  soldOut,
}: {
  item: MenuItem;
  count: number;
  soldOut: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={styles.box}>
      <View
        style={[
          styles.plate,
          { backgroundColor: theme.wash },
          count > 0 && { outlineColor: theme.text, outlineWidth: 2.5, outlineStyle: 'solid' },
          soldOut && styles.faded,
        ]}
      >
        {item.photo ? (
          <VenueImage
            url={item.photo.url}
            alt={item.photo.alt ?? item.name.en}
            style={styles.photo}
          />
        ) : (
          <UtensilsCrossed size={24} color={theme.meta} />
        )}
      </View>
      {count > 0 ? (
        <View
          style={[styles.badge, { backgroundColor: theme.text, borderColor: theme.surface }]}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          <Text
            style={[styles.badgeText, { color: theme.surface, fontFamily: theme.fonts.strong }]}
          >
            {count}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', maxWidth: PLATE_MAX, aspectRatio: 1 },
  plate: {
    flex: 1,
    borderRadius: 999,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 8px 18px rgba(17, 17, 17, 0.14)',
    outlineOffset: 4,
  },
  photo: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    transform: [{ scale: ZOOM }],
  },
  faded: { opacity: 0.4 },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 28,
    height: 28,
    paddingHorizontal: 7,
    borderRadius: 999,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 13, lineHeight: 17, fontVariant: ['tabular-nums'] },
});
