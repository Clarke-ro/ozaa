import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ImageOff } from 'lucide-react-native';
import type { MenuItem } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { onSale, unitPrice } from '@/lib/dishRules';
import { formatMoney } from '@/lib/money';
import { backAt } from '@/lib/snooze';
import { useNow } from '@/lib/useNow';
import { STATUS_TONES } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { fontFamily, useTheme } from '@/ui/theme';
import { cardStyle, StatusPill, Toggle } from '../../kit';

const LOW_STOCK = 5;
const PHOTO = 96;
const SWITCH_ROOM = 60;

/**
 * One dish on the Menu grid (Clarke's picture, 9 Dec 2026): the photo on the left, then the
 * section, the name, the price and any state worth a glance (sold out, back at, hidden, a few
 * left, Popular). The on-the-menu switch sits at the top right, in place of the picture's − and +
 * (Clarke: top, not bottom). Tap the card to edit the dish.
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
  /** The section's name, in small grey over the dish name. */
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
  const popular = STATUS_TONES[theme.scheme].order;

  return (
    // The card's padding sits inside a plain slot, so every slot in a grid row (and the grid's
    // empty filler) shares the row evenly.
    <View style={shared && styles.shared}>
      <View style={[cardStyle(theme), styles.card]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('ownerMenu.editA11y', { name: item.name.en })}
          onPress={onEdit}
          style={({ pressed }) => [styles.main, pressed && { opacity: 0.7 }]}
        >
          <View style={[styles.photo, { backgroundColor: theme.wash }, off && styles.dim]}>
            {item.photo ? (
              <VenueImage url={item.photo.url} alt={item.name.en} style={StyleSheet.absoluteFill} />
            ) : (
              <ImageOff size={20} color={theme.meta} />
            )}
          </View>
          <View style={styles.copy}>
            {/* The switch sits at the top right (Clarke, 9 Dec 2026), so this line leaves it room. */}
            <Text style={[styles.section, { color: theme.meta }]} numberOfLines={1}>
              {section}
            </Text>
            <Text numberOfLines={2} style={[styles.name, off && { color: theme.muted }]}>
              {item.name.en}
            </Text>
            <View style={styles.prices}>
              <Text style={styles.price}>{money(sale ? unitPrice(item) : item.pricePesewas)}</Text>
              {sale ? (
                <Text style={[styles.was, { color: theme.meta }]}>{money(item.pricePesewas)}</Text>
              ) : null}
            </View>
            <View style={styles.tags}>
              {/* Red only for sold out, which guests notice; hidden is the owner's choice. */}
              {back ? (
                <StatusPill
                  label={t('ownerMenu.backAt', { time: back })}
                  tone="error"
                  boxed
                  icon={false}
                />
              ) : !item.available ? (
                <StatusPill label={t('owner.soldOut')} tone="error" boxed />
              ) : null}
              {item.hidden ? (
                <StatusPill label={t('ownerMenu.statusHidden')} tone="neutral" boxed />
              ) : null}
              {few ? <StatusPill label={few} tone="waiting" boxed /> : null}
              {/* Like the guest menu: no Popular tag on a dish guests can't order right now. */}
              {item.badges.includes('popular') && !off ? (
                <View style={[styles.tag, { backgroundColor: popular.bg }]}>
                  <Text style={[styles.tagText, { color: popular.ink }]} numberOfLines={1}>
                    {t('ownerMenu.filter.popular')}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </Pressable>
        <View style={styles.switch}>
          <Toggle
            value={on}
            onChange={onToggle}
            label={t('ownerMenu.availableA11y', { name: item.name.en })}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, padding: 10, minHeight: PHOTO + 20 },
  shared: { flex: 1, minWidth: 0 },
  main: { flex: 1, flexDirection: 'row', gap: tokens.space[3] },
  photo: {
    width: PHOTO,
    height: PHOTO,
    borderRadius: tokens.radius.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dim: { opacity: 0.5 },
  copy: { flex: 1, minWidth: 0, gap: 4 },
  // Clear of the switch (52 px) at the top right.
  section: { fontSize: 13, lineHeight: 18, paddingRight: SWITCH_ROOM },
  prices: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  price: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: fontFamily.strong,
    fontVariant: ['tabular-nums'],
  },
  was: { fontSize: 13, lineHeight: 18, textDecorationLine: 'line-through' },
  name: { fontSize: 16, lineHeight: 22, fontFamily: fontFamily.strong },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  tag: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: tokens.radius.full },
  tagText: { fontSize: 11, lineHeight: 15, fontFamily: fontFamily.strong },
  switch: { position: 'absolute', right: 10, top: 10 },
});
