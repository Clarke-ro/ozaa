import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ImageOff } from 'lucide-react-native';
import type { MenuItem } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { onSale, unitPrice } from '@/lib/dishRules';
import { formatMoney } from '@/lib/money';
import { backAt } from '@/lib/snooze';
import { useNow } from '@/lib/useNow';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { useTheme } from '@/ui/theme';
import { cardStyle, StatusPill, Toggle, ToneTag } from '../../kit';

const LOW_STOCK = 5;
const PHOTO = 72;

/**
 * One dish on the Menu grid (de-clustered Analytics card style):
 * borderless rounded photo left, clean 3-line stack (Name / Section / Price) in the middle,
 * and the availability toggle + at most one crisp status badge stacked on the right.
 */
export function DishCard({
  item,
  section,
  currency,
  timeZone,
  shared,
  onToggle,
  onEdit,
}: {
  item: MenuItem;
  /** The section's name, quietly underneath the dish name. */
  section: string;
  currency: string;
  timeZone: string;
  /** In a row of several cards: share the row's width (a phone stacks them full width). */
  shared: boolean;
  onToggle: () => void;
  onEdit: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const now = useNow(60_000);
  // Snoozed: sold out until a time, shown as "Back 17:00" with the switch off.
  const back = backAt(item, now, timeZone);
  const on = item.available && back === null;
  const off = !on || item.hidden === true;
  const money = (amount: number) => formatMoney(pesewas(amount), currency);
  const sale = onSale(item);
  const few =
    on && item.stockCount != null && item.stockCount <= LOW_STOCK
      ? t('ownerMenu.left', { count: item.stockCount })
      : null;

  const badge = back ? (
    <StatusPill label={t('ownerMenu.backAt', { time: back })} tone="error" boxed icon={false} />
  ) : !item.available ? (
    <StatusPill label={t('owner.soldOut')} tone="error" boxed icon={false} />
  ) : item.hidden ? (
    <StatusPill label={t('ownerMenu.statusHidden')} tone="neutral" boxed icon={false} />
  ) : few ? (
    <ToneTag label={few} tone="bill" />
  ) : item.badges.includes('popular') && !off ? (
    <ToneTag label={t('ownerMenu.filter.popular')} tone="order" />
  ) : null;

  return (
    <View style={shared && styles.shared}>
      <View style={[cardStyle(theme), styles.card]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('ownerMenu.editA11y', { name: item.name.en })}
          onPress={onEdit}
          style={({ pressed }) => [styles.main, pressed && { opacity: 0.72 }]}
        >
          <View style={[styles.photo, { backgroundColor: theme.wash }, off && styles.dim]}>
            {item.photo ? (
              <VenueImage url={item.photo.url} alt={item.name.en} style={StyleSheet.absoluteFill} />
            ) : (
              <ImageOff size={20} color={theme.meta} />
            )}
          </View>
          <View style={styles.copy}>
            <Text
              numberOfLines={2}
              style={[
                styles.name,
                { color: off ? theme.muted : theme.text, fontFamily: theme.fonts.strong },
              ]}
            >
              {item.name.en}
            </Text>
            <Text style={[styles.section, { color: theme.meta }]} numberOfLines={1}>
              {section}
            </Text>
            <View style={styles.prices}>
              <Text style={[styles.price, { fontFamily: theme.fonts.strong }]}>
                {money(sale ? unitPrice(item) : item.pricePesewas)}
              </Text>
              {sale ? (
                <Text style={[styles.was, { color: theme.meta }]}>{money(item.pricePesewas)}</Text>
              ) : null}
            </View>
          </View>
        </Pressable>
        <View style={styles.rail}>
          <Toggle
            value={on}
            onChange={onToggle}
            label={t('ownerMenu.availableA11y', { name: item.name.en })}
          />
          {badge}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    padding: 14,
    minHeight: PHOTO + 28,
  },
  shared: { flex: 1, minWidth: 0 },
  main: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  photo: {
    width: PHOTO,
    height: PHOTO,
    borderRadius: tokens.radius.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dim: { opacity: 0.5 },
  copy: { flex: 1, minWidth: 0, gap: 3 },
  name: { fontSize: 15, lineHeight: 20 },
  section: { fontSize: 12, lineHeight: 16 },
  prices: { flexDirection: 'row', alignItems: 'baseline', gap: 6, paddingTop: 2 },
  price: {
    fontSize: 15,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
  },
  was: { fontSize: 12, lineHeight: 16, textDecorationLine: 'line-through' },
  rail: { alignItems: 'flex-end', justifyContent: 'space-between', gap: tokens.space[2] },
});
