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
// A thin frame round the photo, so the tile is mostly picture and only a line or two of words.
const TILE_PAD = 6;

/**
 * One dish on the register (Register v2, Clarke's POS inspiration, 8 Dec 2026). Wide screens: a
 * tile with the photo, the name, and a bold price with a + beside it; tapping it adds one. Once it
 * is in the order the tile is outlined in black and − count + takes the +'s place. Phones (`row`): a list row with a +
 * button and the count; − and + for a dish already added are in the order sheet. A sold-out
 * dish is greyed and can't be added. Black, not orange: orange is kept for the one Charge
 * button (brand.md).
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
        <View style={styles.flex}>
          <Text variant="body-strong" style={{ color: ink }} numberOfLines={2}>
            {name}
          </Text>
          <Text variant="caption" style={{ color: theme.muted }}>
            {soldOut ? `${price} · ${t('ownerPos.soldOut')}` : price}
          </Text>
        </View>
        {count > 0 ? (
          <View
            style={[styles.badge, { backgroundColor: theme.text }]}
            accessibilityLabel={t('ownerPos.inOrderOf', { name, count })}
          >
            <Text style={[styles.badgeText, { color: theme.surface }]}>{count}</Text>
          </View>
        ) : null}
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={label}
          disabled={soldOut}
          onPress={onAdd}
          style={[styles.plus, { borderColor: theme.line, backgroundColor: theme.surface }]}
        >
          <Plus size={20} color={ink} />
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
          // The thicker outline must not push the tile's content about.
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
            <UtensilsCrossed size={24} color={theme.meta} />
          )}
        </View>
        <View style={styles.copy}>
          <Text variant="body" style={{ color: ink }} numberOfLines={1}>
            {name}
          </Text>
          <View style={styles.priceRow}>
            <Text variant="body-strong" style={[styles.price, { color: ink }]}>
              {soldOut ? t('ownerPos.soldOut') : price}
            </Text>
            {/* A plain + says "tap to add" (Clarke, 8 Dec 2026). It is drawn, not a button:
                the whole tile is the button. */}
            {count === 0 && !soldOut ? (
              <View
                style={[styles.plusMark, { borderColor: theme.line }]}
                importantForAccessibility="no-hide-descendants"
              >
                <Plus size={18} color={theme.text} />
              </View>
            ) : null}
          </View>
        </View>
      </PressableScale>
      {stepper ? (
        // In the +'s place, so the tile keeps its height. A sibling of the tile's button: a
        // button can't hold other buttons.
        <View style={[styles.stepperSpot, { backgroundColor: theme.surface }]}>{stepper}</View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // CardGrid gives each cell an equal share only when the card itself flexes.
  tile: {
    flex: 1,
    minWidth: 0,
    borderRadius: tokens.radius.md,
    borderCurve: 'continuous',
    gap: tokens.space[1],
  },
  press: { gap: tokens.space[1] + 2 },
  photo: {
    aspectRatio: 4 / 3,
    borderRadius: tokens.radius.sm,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  faded: { opacity: 0.4 },
  copy: { gap: 2, paddingLeft: tokens.space[1] },
  // As tall as the stepper, so a tile looks the same before and after it is added.
  priceRow: {
    minHeight: tokens.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  price: { fontSize: 17, lineHeight: 22, fontVariant: ['tabular-nums'] },
  plusMark: {
    width: 36,
    height: 36,
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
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
    paddingVertical: tokens.space[3],
    paddingHorizontal: tokens.space[4],
  },
  flex: { flex: 1, minWidth: 0 },
  badge: {
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 13, lineHeight: 16, fontWeight: '700' },
  plus: {
    width: tokens.touchTarget,
    height: tokens.touchTarget,
    borderRadius: tokens.owner.controls.radius,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
