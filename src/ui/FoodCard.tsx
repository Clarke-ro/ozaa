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
  compact = false,
  inlineFooter = false,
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
  /** Half-size compact card proportions for the Menu Studio grid and iPhone mockup grid. */
  compact?: boolean;
  /** Owner Menu card: taller photo + single narrow row with dish name left and price right. */
  inlineFooter?: boolean;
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
        (compact || inlineFooter) && styles.cardCompact,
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
        <View
          testID={imageTestID}
          style={[
            styles.photoWrap,
            compact && !inlineFooter && styles.photoWrapCompact,
            inlineFooter && styles.photoWrapShowcase,
            { backgroundColor: theme.wash },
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
            <UtensilsCrossed size={compact ? 18 : 24} color={theme.meta} strokeWidth={1.8} />
          )}

          {tag ? (
            <View
              style={[
                styles.statusPill,
                (compact || inlineFooter) && styles.statusPillCompact,
                { backgroundColor: theme.surface, borderColor: theme.line },
              ]}
            >
              {tag.tone === 'star' ? (
                <Star size={compact || inlineFooter ? 9 : 11} color={STAR_GOLD} fill={STAR_GOLD} />
              ) : null}
              <Text
                numberOfLines={1}
                style={[
                  styles.statusText,
                  (compact || inlineFooter) && styles.statusTextCompact,
                  { color: tagInk, fontFamily: theme.fonts.strong },
                ]}
              >
                {tag.label}
              </Text>
            </View>
          ) : null}

          {badge ? <View style={styles.badgeSlot}>{badge}</View> : null}
        </View>

        {inlineFooter ? (
          <View style={styles.inlineRow}>
            <Text
              numberOfLines={1}
              style={[
                styles.inlineName,
                { color: dim ? theme.meta : theme.text, fontFamily: theme.fonts.strong },
              ]}
            >
              {name}
            </Text>
            <View style={styles.inlinePrice}>{price}</View>
          </View>
        ) : (
          <View style={[styles.body, compact && styles.bodyCompact]}>
            <Text
              numberOfLines={1}
              style={[
                styles.name,
                compact && styles.nameCompact,
                { color: dim ? theme.meta : theme.text, fontFamily: theme.fonts.strong },
              ]}
            >
              {name}
            </Text>
            {shownDescription ? (
              <Text
                numberOfLines={compact ? 1 : 2}
                style={[styles.description, compact && styles.descCompact, { color: theme.meta }]}
              >
                {shownDescription}
              </Text>
            ) : null}
          </View>
        )}
      </Pressable>

      {inlineFooter ? null : (
        <View style={[styles.foot, compact && styles.footCompact]}>
          <View style={styles.price}>{price}</View>
          {action}
        </View>
      )}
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
  cardCompact: { borderRadius: 10 },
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
  photoWrapCompact: { aspectRatio: 1.6 },
  photoWrapShowcase: { aspectRatio: 1.15 },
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
  statusPillCompact: { top: 5, left: 5, paddingHorizontal: 5, paddingVertical: 1, gap: 3 },
  statusText: { fontSize: 11, lineHeight: 14, flexShrink: 1 },
  statusTextCompact: { fontSize: 9.5, lineHeight: 12 },
  badgeSlot: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 7,
  },
  inlineName: { flex: 1, minWidth: 0, fontSize: 12, lineHeight: 16 },
  inlinePrice: { flexShrink: 0 },
  body: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 4,
    gap: 2,
  },
  bodyCompact: { paddingHorizontal: 7, paddingTop: 6, paddingBottom: 2, gap: 1 },
  name: { fontSize: 13.5, lineHeight: 18 },
  nameCompact: { fontSize: 12, lineHeight: 15 },
  description: { fontSize: 12, lineHeight: 16 },
  descCompact: { fontSize: 10.5, lineHeight: 14 },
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
  footCompact: {
    paddingHorizontal: 7,
    paddingBottom: 6,
    paddingTop: 2,
    minHeight: 28,
    gap: 4,
  },
  price: { flexShrink: 1, minWidth: 0 },
});
