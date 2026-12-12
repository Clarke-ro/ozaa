import { StyleSheet, Text as Span, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { MenuItem } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { onSale, unitPrice } from '@/lib/dishRules';
import { formatMoney } from '@/lib/money';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { Stepper } from '../../kit';
import { DishPlate } from './DishPlate';

// A register holds a few hundred portions at most; the stepper stops well above that.
const MAX_PORTIONS = 99;
// Same line as the Menu page: 5 or fewer left shows "3 left".
const LOW_STOCK = 5;
// Room for the stepper is kept even when it is hidden, so adding a dish never moves the grid.
const STEPPER_SLOT = 34;

/**
 * One dish on the register (Clarke's inspiration, 11 Dec 2026): a round plate photo, the name
 * centred underneath and a quiet price line. Tapping the plate adds one. Once the dish is in the
 * order, the plate gets a dark ring and a count, and a − count + stepper shows under the price.
 */
export function DishTile({
  item,
  currency,
  count,
  soldOut,
  onAdd,
  onCount,
}: {
  item: MenuItem;
  currency: string;
  count: number;
  soldOut: boolean;
  onAdd: () => void;
  /** − and + on the tile; 0 takes the dish off the order. */
  onCount: (next: number) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const money = (amount: number) => formatMoney(pesewas(amount), currency);
  const price = money(unitPrice(item));
  const name = item.name.en;
  const label = soldOut ? t('ownerPos.soldOutLabel', { name }) : t('ownerPos.add', { name, price });
  const few =
    !soldOut && item.stockCount != null && item.stockCount <= LOW_STOCK
      ? t('ownerMenu.left', { count: item.stockCount })
      : null;

  return (
    <View style={styles.tile}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={soldOut}
        onPress={onAdd}
        style={styles.press}
      >
        <DishPlate item={item} count={count} soldOut={soldOut} />
        <View style={styles.copy}>
          <Text
            style={[
              styles.name,
              { color: soldOut ? theme.meta : theme.text, fontFamily: theme.fonts.strong },
            ]}
            numberOfLines={2}
          >
            {name}
          </Text>
          {soldOut ? (
            <Text style={[styles.sub, { color: theme.error }]}>{t('ownerPos.soldOut')}</Text>
          ) : (
            // Inner spans are plain React Native text so they keep this line's size and colour.
            <Text style={[styles.sub, { color: theme.meta }]} numberOfLines={1}>
              {price}
              {onSale(item) ? (
                <Span style={styles.was}>{`  ${money(item.pricePesewas)}`}</Span>
              ) : null}
              {few ? <Span style={{ color: theme.warning }}>{` · ${few}`}</Span> : null}
            </Text>
          )}
        </View>
      </PressableScale>
      <View style={styles.stepperSlot}>
        {count > 0 ? (
          <Stepper
            compact
            label={t('ownerPos.inOrderOf', { name, count })}
            value={count}
            min={0}
            max={MAX_PORTIONS}
            onChange={onCount}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, minWidth: 0, alignItems: 'center', gap: 8 },
  press: { width: '100%', alignItems: 'center', gap: 12, paddingTop: 4 },
  copy: { width: '100%', alignItems: 'center', gap: 2 },
  name: { fontSize: 15, lineHeight: 20, textAlign: 'center' },
  sub: { fontSize: 13, lineHeight: 18, textAlign: 'center', fontVariant: ['tabular-nums'] },
  was: { textDecorationLine: 'line-through' },
  stepperSlot: { height: STEPPER_SLOT, justifyContent: 'center' },
});
