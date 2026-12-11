import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Plus, UtensilsCrossed } from 'lucide-react-native';
import type { MenuItem } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { unitPrice } from '@/lib/dishRules';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { VenueImage } from '@/ui/VenueImage';
import { Stepper } from '../../kit';

// A register holds a few hundred portions at most; the stepper stops well above that.
const MAX_PORTIONS = 99;
// Thin frame round the photo so 5 compact dish cards fit per row with clean visual focus.
const TILE_PAD = 4;

/**
 * One dish on the register. Wide screens put visual focus on the dish photo with a compact name
 * and price strip underneath sized for a 5-column grid; once added, the tile outlines cleanly and
 * swaps + for a compact − count + stepper. Phones (`row`) show a crisp 48 px dish thumbnail.
 */
export function DishTile({
  item,
  currency,
  count,
  soldOut,
  row,
  first,
  onAdd,
  onCount,
}: {
  item: MenuItem;
  currency: string;
  count: number;
  soldOut: boolean;
  row?: boolean;
  first?: boolean;
  onAdd: () => void;
  /** − and + on the tile; 0 takes the dish off the order. */
  onCount: (next: number) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const price = formatMoney(pesewas(unitPrice(item)), currency);
  const name = item.name.en;
  const label = soldOut ? t('ownerPos.soldOutLabel', { name }) : t('ownerPos.add', { name, price });
  const ink = soldOut ? theme.meta : theme.text;
  const stepper =
    count > 0 ? (
      <Stepper
        compact
        label={t('ownerPos.inOrderOf', { name, count })}
        value={count}
        min={0}
        max={MAX_PORTIONS}
        onChange={onCount}
      />
    ) : null;

  if (row) {
    return (
      <View style={[styles.row, !first && { borderTopColor: theme.line, borderTopWidth: 1 }]}>
        <View style={[styles.thumb, { backgroundColor: theme.wash }]}>
          {item.photo ? (
            <VenueImage
              url={item.photo.url}
              alt={item.photo.alt ?? name}
              style={[StyleSheet.absoluteFill, soldOut && styles.faded]}
            />
          ) : (
            <UtensilsCrossed size={18} color={theme.meta} />
          )}
        </View>
        <View style={styles.flex}>
          <Text
            style={[styles.rowName, { color: ink, fontFamily: theme.fonts.strong }]}
            numberOfLines={1}
          >
            {name}
          </Text>
          <Text style={[styles.rowPrice, { color: theme.muted }]} numberOfLines={1}>
            {soldOut ? `${price} · ${t('ownerPos.soldOut')}` : price}
          </Text>
        </View>
        {count > 0 ? (
          <View
            style={[styles.badge, { backgroundColor: theme.text }]}
            accessibilityLabel={t('ownerPos.inOrderOf', { name, count })}
          >
            <Text
              style={[styles.badgeText, { color: theme.surface, fontFamily: theme.fonts.strong }]}
            >
              {count}
            </Text>
          </View>
        ) : null}
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={label}
          disabled={soldOut}
          onPress={onAdd}
          style={[styles.plus, { borderColor: theme.line, backgroundColor: theme.surface }]}
        >
          <Plus size={18} color={ink} strokeWidth={2.2} />
        </PressableScale>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.tile,
        {
          backgroundColor: theme.surface,
          borderColor: count > 0 ? theme.text : theme.line,
          borderWidth: count > 0 ? 2 : 1,
          // The thicker outline must not shift the tile's interior layout.
          padding: count > 0 ? TILE_PAD - 1 : TILE_PAD,
        },
      ]}
    >
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={soldOut}
        onPress={onAdd}
        style={styles.press}
      >
        <View style={[styles.photo, { backgroundColor: theme.wash }]}>
          {item.photo ? (
            <VenueImage
              url={item.photo.url}
              alt={item.photo.alt ?? name}
              style={[StyleSheet.absoluteFill, soldOut && styles.faded]}
            />
          ) : (
            <UtensilsCrossed size={20} color={theme.meta} />
          )}
        </View>
        <View style={styles.copy}>
          <Text
            style={[styles.tileName, { color: ink, fontFamily: theme.fonts.strong }]}
            numberOfLines={1}
          >
            {name}
          </Text>
          <View style={[styles.priceRow, count > 0 && styles.priceRowWithStepper]}>
            <Text
              style={[styles.price, { color: ink, fontFamily: theme.fonts.strong }]}
              numberOfLines={1}
            >
              {soldOut ? t('ownerPos.soldOut') : price}
            </Text>
            {/* Visual + cue only: the entire tile acts as the button. */}
            {count === 0 && !soldOut ? (
              <View
                style={[styles.plusMark, { borderColor: theme.line }]}
                importantForAccessibility="no-hide-descendants"
              >
                <Plus size={14} color={theme.text} strokeWidth={2.2} />
              </View>
            ) : null}
          </View>
        </View>
      </PressableScale>
      {stepper ? (
        <View style={[styles.stepperSpot, { backgroundColor: theme.surface }]}>{stepper}</View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minWidth: 0,
    borderRadius: 10,
    borderCurve: 'continuous',
  },
  press: { gap: 4 },
  photo: {
    aspectRatio: 16 / 10,
    borderRadius: 6,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  faded: { opacity: 0.4 },
  copy: { gap: 2, paddingHorizontal: 3, paddingTop: 2, paddingBottom: 1 },
  tileName: { fontSize: 12.5, lineHeight: 16 },
  // Compact 28 px footer row keeps 5-column cards sleek and leaves clean room for the stepper.
  priceRow: {
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  priceRowWithStepper: { paddingRight: 80 },
  price: { fontSize: 13, lineHeight: 17, fontVariant: ['tabular-nums'], flexShrink: 1 },
  plusMark: {
    width: 26,
    height: 26,
    borderWidth: 1,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperSpot: {
    position: 'absolute',
    right: TILE_PAD,
    bottom: TILE_PAD,
    borderRadius: tokens.owner.controls.radius,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    paddingVertical: 10,
    paddingHorizontal: tokens.space[3],
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: tokens.owner.controls.radius,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  flex: { flex: 1, minWidth: 0, gap: 2 },
  rowName: { fontSize: 14, lineHeight: 19 },
  rowPrice: { fontSize: 13, lineHeight: 17, fontVariant: ['tabular-nums'] },
  badge: {
    minWidth: 26,
    height: 26,
    borderRadius: 6,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] },
  plus: {
    width: 40,
    height: 40,
    borderRadius: tokens.owner.controls.radius,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
