import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Star, UtensilsCrossed } from 'lucide-react-native';
import { STAR_GOLD } from '@/theme/palette';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { useTheme } from '@/ui/theme';

/** The note in a card's top corner: Popular with a star, or the dish's state. */
export type FoodCardTag = {
  label: string;
  /** `accent` is the venue's own badge colour, for an offer's name. */
  tone: 'star' | 'accent' | 'error' | 'warning' | 'quiet';
};

// Largest photo on a wide card. Narrow cards (phones) shrink it to fit.
const PHOTO_MAX = 116;
// Dish photos are mostly a plate shot from above. A slight zoom inside the circle trims the
// table edge so the dish reads as a round plate.
const ZOOM = 1.13;

/**
 * One dish as a white card (Clarke's inspiration, 12 Dec 2026). The register, the Menu page, the
 * guest menu and online ordering all use it: a note in the top corner, the photo as a round
 * plate, a bold name, two lines of description, then the price on the left and the screen's
 * own button on the right (Add, − 2 +, or the on-the-menu switch).
 */
export function FoodCard({
  photo,
  name,
  description,
  tag,
  dim,
  onOpen,
  openLabel,
  disabled,
  price,
  action,
  width,
}: {
  photo:
    { url: string; alt?: string | null; blurhash?: string; cutout?: boolean } | null | undefined;
  name: string;
  description?: string | null;
  tag: FoodCardTag | null;
  /** Sold out, paused or hidden: the photo and name fade. */
  dim: boolean;
  onOpen: () => void;
  openLabel: string;
  disabled?: boolean;
  price: ReactNode;
  action: ReactNode;
  /** A fixed width in a sideways row; missing shares the row's width. */
  width?: number;
}) {
  const theme = useTheme();
  const cutout = Boolean(photo?.cutout);
  const tagInk = !tag
    ? theme.meta
    : tag.tone === 'star'
      ? theme.text
      : tag.tone === 'accent'
        ? theme.badgeInk
        : tag.tone === 'error'
          ? theme.error
          : tag.tone === 'warning'
            ? theme.warning
            : theme.meta;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.line },
        width ? { width } : styles.fill,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={openLabel}
        disabled={disabled}
        onPress={onOpen}
        style={({ pressed }) => [styles.open, pressed && styles.pressed]}
      >
        <View style={styles.tagRow}>
          {tag ? (
            <>
              {tag.tone === 'star' ? <Star size={13} color={STAR_GOLD} fill={STAR_GOLD} /> : null}
              <Text
                numberOfLines={1}
                style={[styles.tag, { color: tagInk, fontFamily: theme.fonts.strong }]}
              >
                {tag.label}
              </Text>
            </>
          ) : null}
        </View>
        <View style={styles.plateRow}>
          <View
            style={[
              cutout ? styles.cutoutPlate : [styles.plate, { backgroundColor: theme.wash }],
              dim && styles.dim,
            ]}
          >
            {photo ? (
              <VenueImage
                url={photo.url}
                alt={photo.alt ?? name}
                blurhash={photo.blurhash}
                transparent={cutout}
                fit={cutout ? 'contain' : 'cover'}
                style={cutout ? styles.cutoutPhoto : styles.photo}
              />
            ) : (
              <UtensilsCrossed size={24} color={theme.meta} />
            )}
          </View>
        </View>
        <Text
          numberOfLines={1}
          style={[
            styles.name,
            { color: dim ? theme.meta : theme.text, fontFamily: theme.fonts.strong },
          ]}
        >
          {name}
        </Text>
        <Text numberOfLines={2} style={[styles.description, { color: theme.meta }]}>
          {description ?? ''}
        </Text>
      </Pressable>
      <View style={styles.foot}>
        <View style={styles.price}>{price}</View>
        {action}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 12,
    gap: 8,
    borderRadius: 20,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    boxShadow: '0 4px 14px rgba(17, 17, 17, 0.06)',
  },
  fill: { flex: 1, minWidth: 0 },
  open: { gap: 6 },
  pressed: { opacity: 0.85 },
  tagRow: { height: 18, flexDirection: 'row', alignItems: 'center', gap: 4 },
  tag: { fontSize: 12, lineHeight: 16, flexShrink: 1 },
  plateRow: { alignItems: 'center', paddingBottom: 4 },
  plate: {
    width: '100%',
    maxWidth: PHOTO_MAX,
    aspectRatio: 1,
    borderRadius: 999,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 8px 16px rgba(17, 17, 17, 0.16)',
  },
  cutoutPlate: {
    width: '100%',
    maxWidth: PHOTO_MAX,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photo: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    transform: [{ scale: ZOOM }],
  },
  cutoutPhoto: {
    width: '100%',
    height: '100%',
    filter: 'drop-shadow(0 8px 14px rgba(17, 17, 17, 0.15))',
  },
  dim: { opacity: 0.45 },
  name: { fontSize: 15, lineHeight: 20 },
  // Two lines are always kept, so cards in a row line up even when a dish has no description.
  description: { fontSize: 12, lineHeight: 16, minHeight: 32 },
  foot: {
    minHeight: 30,
    marginTop: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  price: { flexShrink: 1, minWidth: 0 },
});
