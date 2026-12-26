import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Star, UtensilsCrossed } from 'lucide-react-native';
import { STAR_GOLD } from '@/theme/palette';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { useTheme } from '@/ui/theme';

/** The floating pill in a card's top-left corner: Popular with a star, or the dish's state. */
export type FoodCardTag = {
  label: string;
  /** `accent` is the venue's own badge colour, for an offer's name. */
  tone: 'star' | 'accent' | 'error' | 'warning' | 'quiet';
};

/**
 * Shared dish card used everywhere menus are shown (Register, Owner Menu, Guest Menu, and Online
 * Ordering): a full-width rectangular top food photo (no circular crop, cutout-safe), optional
 * top-left status/popular pill and top-right badge, bold dish name, optional description, and a
 * bottom row with price on the left and the screen's action on the right (+, switch, or + Add).
 */
export function FoodCard({
  photo,
  name,
  description,
  tag,
  badge,
  dim,
  onOpen,
  openLabel,
  disabled,
  price,
  action,
  width,
  cardTestID,
  imageTestID,
}: {
  photo:
    { url: string; alt?: string | null; blurhash?: string; cutout?: boolean } | null | undefined;
  name: string;
  /** Optional short description; omitted on compact counter/builder grids. */
  description?: string | null;
  tag: FoodCardTag | null;
  /** Optional top-right corner overlay on the photo (e.g. Register's in-cart count badge). */
  badge?: ReactNode;
  /** Sold out, paused, or hidden: dims the card. */
  dim: boolean;
  onOpen: () => void;
  openLabel: string;
  disabled?: boolean;
  price: ReactNode;
  action: ReactNode;
  /** A fixed width in a horizontal row; omitted shares the grid column width. */
  width?: number;
  cardTestID?: string;
  imageTestID?: string;
}) {
  const theme = useTheme();
  const cutout = Boolean(photo?.cutout);
  const shownDescription = description?.trim() ?? '';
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
      testID={cardTestID}
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.line },
        width ? { width } : styles.fill,
        dim && styles.dimCard,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={openLabel}
        disabled={disabled}
        onPress={onOpen}
        style={({ pressed }) => [styles.topTap, pressed && styles.pressed]}
      >
        <View testID={imageTestID} style={[styles.photoWrap, { backgroundColor: theme.wash }]}>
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
            <UtensilsCrossed size={24} color={theme.meta} strokeWidth={1.8} />
          )}

          {tag ? (
            <View
              style={[
                styles.statusPill,
                { backgroundColor: theme.surface, borderColor: theme.line },
              ]}
            >
              {tag.tone === 'star' ? <Star size={11} color={STAR_GOLD} fill={STAR_GOLD} /> : null}
              <Text
                numberOfLines={1}
                style={[styles.statusText, { color: tagInk, fontFamily: theme.fonts.strong }]}
              >
                {tag.label}
              </Text>
            </View>
          ) : null}

          {badge ? <View style={styles.badgeSlot}>{badge}</View> : null}
        </View>

        <View style={styles.body}>
          <Text
            numberOfLines={1}
            style={[
              styles.name,
              { color: dim ? theme.meta : theme.text, fontFamily: theme.fonts.strong },
            ]}
          >
            {name}
          </Text>
          {shownDescription ? (
            <Text numberOfLines={2} style={[styles.description, { color: theme.meta }]}>
              {shownDescription}
            </Text>
          ) : null}
        </View>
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
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden',
  },
  fill: { flex: 1, minWidth: 0 },
  dimCard: { opacity: 0.6 },
  topTap: { width: '100%' },
  pressed: { opacity: 0.88 },
  photoWrap: {
    width: '100%',
    aspectRatio: 1.18,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photo: { width: '100%', height: '100%' },
  cutoutPhoto: { width: '86%', height: '86%' },
  statusPill: {
    position: 'absolute',
    top: 8,
    left: 8,
    maxWidth: '78%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
  },
  statusText: { fontSize: 11, lineHeight: 14, flexShrink: 1 },
  badgeSlot: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  body: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 4,
    gap: 2,
  },
  name: { fontSize: 13.5, lineHeight: 18 },
  description: { fontSize: 12, lineHeight: 16 },
  foot: {
    paddingHorizontal: 10,
    paddingBottom: 10,
    paddingTop: 4,
    minHeight: 40,
    marginTop: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  price: { flexShrink: 1, minWidth: 0 },
});
