import { Pressable, StyleSheet, Text as Span, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Plus, UtensilsCrossed } from 'lucide-react-native';
import type { MenuItem } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { onSale, unitPrice } from '@/lib/dishRules';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { useTheme } from '@/ui/theme';
import { lineCap } from '../../pos/register';

// Same threshold as Owner Menu: 5 or fewer portions left shows "3 left".
const LOW_STOCK = 5;

/**
 * Clean Register dish card: full-width rectangular top food image (no circular crop, no zoom),
 * 1-line dish name, and a bottom row with tabular price on the left and a solid Cravins-orange
 * square "+" button on the right. Scoped to Register only so Guest Menu and Owner Menu are untouched.
 */
export function DishTile({
  item,
  currency,
  count,
  soldOut,
  disabled = false,
  onAdd,
}: {
  item: MenuItem;
  currency: string;
  count: number;
  soldOut: boolean;
  /** True once a counter order has already been created and is waiting on payment. */
  disabled?: boolean;
  onAdd: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const money = (amount: number) => formatMoney(pesewas(amount), currency);
  const price = money(unitPrice(item));
  const name = item.name.en;
  const cutout = Boolean(item.photo?.cutout);
  const atCap = count >= lineCap(item);
  const addDisabled = soldOut || atCap || disabled;
  const addLabel = soldOut
    ? t('ownerPos.soldOutLabel', { name })
    : t('ownerPos.add', { name, price });

  const statusTag = soldOut
    ? { label: t('ownerPos.soldOut'), ink: theme.error }
    : item.stockCount != null && item.stockCount <= LOW_STOCK
      ? { label: t('ownerMenu.left', { count: item.stockCount }), ink: theme.warning }
      : null;

  return (
    <View
      testID={`pos-dish-card-${item.id}`}
      style={[
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.line,
        },
        soldOut && styles.dimCard,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={soldOut ? addLabel : name}
        disabled={addDisabled}
        onPress={onAdd}
        style={({ pressed }) => [styles.topTap, pressed && styles.pressed]}
      >
        <View
          testID={`pos-dish-image-${item.id}`}
          style={[styles.photoWrap, { backgroundColor: theme.wash }]}
        >
          {item.photo ? (
            <VenueImage
              url={item.photo.url}
              alt={item.photo.alt ?? name}
              blurhash={item.photo.blurhash}
              transparent={cutout}
              fit={cutout ? 'contain' : 'cover'}
              style={cutout ? styles.cutoutPhoto : styles.photo}
            />
          ) : (
            <UtensilsCrossed size={24} color={theme.meta} strokeWidth={1.8} />
          )}

          {statusTag ? (
            <View
              style={[
                styles.statusPill,
                { backgroundColor: theme.surface, borderColor: theme.line },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[styles.statusText, { color: statusTag.ink, fontFamily: theme.fonts.strong }]}
              >
                {statusTag.label}
              </Text>
            </View>
          ) : null}

          {count > 0 && !soldOut ? (
            <View
              accessibilityLabel={t('ownerPos.inOrderOf', { name, count })}
              style={[styles.countBadge, { backgroundColor: theme.fill }]}
            >
              <Text
                style={[styles.countText, { color: theme.onFill, fontFamily: theme.fonts.strong }]}
              >
                {count}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.nameWrap}>
          <Text
            numberOfLines={1}
            style={[
              styles.name,
              {
                color: soldOut ? theme.meta : theme.text,
                fontFamily: theme.fonts.strong,
              },
            ]}
          >
            {name}
          </Text>
        </View>
      </Pressable>

      <View style={styles.foot}>
        <Text
          numberOfLines={1}
          style={[styles.price, { color: theme.text, fontFamily: theme.fonts.strong }]}
        >
          {price}
          {onSale(item) ? (
            <Span style={[styles.was, { color: theme.meta }]}>{` ${money(item.pricePesewas)}`}</Span>
          ) : null}
        </Text>
        {!soldOut ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={addLabel}
            disabled={addDisabled}
            hitSlop={6}
            onPress={onAdd}
            style={({ pressed }) => [
              styles.addBtn,
              {
                backgroundColor: addDisabled
                  ? theme.wash
                  : pressed
                    ? theme.pressed
                    : theme.fill,
              },
            ]}
          >
            <Plus
              size={16}
              color={addDisabled ? theme.meta : theme.onFill}
              strokeWidth={2.5}
            />
          </PressableScale>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 0,
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden',
  },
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
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
  },
  statusText: { fontSize: 11, lineHeight: 14 },
  countBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontSize: 11.5, lineHeight: 15, fontVariant: ['tabular-nums'] },
  nameWrap: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 4,
  },
  name: { fontSize: 13.5, lineHeight: 18 },
  foot: {
    paddingHorizontal: 10,
    paddingBottom: 10,
    paddingTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 'auto',
  },
  price: {
    flexShrink: 1,
    minWidth: 0,
    fontSize: 13.5,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
  was: { fontSize: 11.5, textDecorationLine: 'line-through' },
  addBtn: {
    width: 30,
    height: 30,
    borderRadius: tokens.owner.controls.radius,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
