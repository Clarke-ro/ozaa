import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Plus, UtensilsCrossed } from 'lucide-react-native';
import type { MenuItem } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { guestFont, useTheme } from '@/ui/theme';
import { DishPrice } from './DishPrice';
import { priceFrom } from './guestMenu';

/**
 * A card's width in a sideways row: two and a bit on a phone, so the row reads as scrollable;
 * about a grid column's width on wide screens.
 */
export function useStoreCardWidth(): number {
  const { width } = useWindowDimensions();
  return width >= 900 ? 220 : 168;
}

/**
 * One dish on the online page, laid out like a storefront grid (Clarke, 2026-11-30): a square
 * photo with rounded corners and no frame, the name under it, then a tinted price chip with a +.
 * The chip adds straight away when nothing has to be chosen; otherwise the dish opens.
 */
export function StoreDishCard({
  item,
  currency,
  onOpen,
  onAdd,
  back = null,
  label = null,
  width,
}: {
  item: MenuItem;
  currency: string;
  onOpen: () => void;
  /** Null when the dish needs a choice first or is sold out. */
  onAdd: (() => void) | null;
  /** "17:00" when a sold-out dish comes back by itself. */
  back?: string | null;
  /** An offer's name on the photo, e.g. "Jollof Tuesday". */
  label?: string | null;
  /** A fixed width in a sideways row; missing fills its grid column. */
  width?: number;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const off = !item.available;
  const tag = off
    ? back
      ? t('menu.backAt', { time: back })
      : t('menu.soldOut')
    : label
      ? label
      : item.badges.includes('popular')
        ? t('menu.popular')
        : null;

  return (
    <View style={[styles.card, width ? { width } : styles.fill]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={off ? `${item.name.en}, ${t('menu.soldOut')}` : item.name.en}
        onPress={onOpen}
        style={({ pressed }) => [styles.open, pressed && styles.pressed]}
      >
        <View style={[styles.photo, { backgroundColor: theme.wash }]}>
          {item.photo ? (
            <VenueImage
              url={item.photo.url}
              alt={item.photo.alt ?? item.name.en}
              blurhash={item.photo.blurhash}
              style={[StyleSheet.absoluteFill, off && styles.dim]}
            />
          ) : (
            <UtensilsCrossed size={28} color={theme.meta} />
          )}
          {tag ? (
            <Text
              variant="caption"
              style={[
                styles.tag,
                off
                  ? { color: theme.error, backgroundColor: theme.white }
                  : { color: theme.badgeInk, backgroundColor: theme.tint },
              ]}
            >
              {tag}
            </Text>
          ) : null}
        </View>
        <Text variant="body" numberOfLines={2} style={styles.name}>
          {item.name.en}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          onAdd
            ? t('menu.addA11y', { name: item.name.en })
            : t('menu.chooseA11y', { name: item.name.en })
        }
        onPress={onAdd ?? onOpen}
        disabled={off}
        style={({ pressed }) => [
          styles.price,
          { backgroundColor: pressed ? theme.line : theme.tint },
        ]}
      >
        <DishPrice item={item} currency={currency} from={priceFrom(item)} />
        {off ? null : <Plus size={16} color={theme.ink} strokeWidth={2.5} />}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: tokens.space[2] },
  fill: { flex: 1, minWidth: 0 },
  open: { gap: tokens.space[2] },
  pressed: { opacity: 0.85 },
  photo: {
    aspectRatio: 1,
    borderRadius: tokens.radius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dim: { opacity: 0.45 },
  tag: {
    position: 'absolute',
    top: tokens.space[2],
    end: tokens.space[2],
    overflow: 'hidden',
    borderRadius: tokens.radius.full,
    paddingHorizontal: tokens.space[2],
    paddingVertical: 2,
    fontFamily: guestFont.strong,
  },
  name: { fontFamily: guestFont.strong },
  price: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[1] + 2,
    minHeight: 32,
    paddingHorizontal: tokens.space[3],
    borderRadius: tokens.radius.md,
  },
});
