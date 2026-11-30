import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ImageOff } from 'lucide-react-native';
import type { MenuCategory, MenuItem } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { onSale, unitPrice } from '@/lib/dishRules';
import { formatMoney } from '@/lib/money';
import { backAt } from '@/lib/snooze';
import { useNow } from '@/lib/useNow';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { fontFamily, useTheme } from '@/ui/theme';
import { PlainTable, StatusPill, Toggle, type TableColumn } from '../../kit';

const THUMB = 40;
const LOW_STOCK = 5;

/**
 * The dishes as a plain table on wide screens (canvas "Owner page structure · Menu › Items"):
 * photo and name, section, price, sale price, stock, and the on-the-menu switch. Tap a name to
 * edit the dish. Phones keep the section cards, which can also be dragged into order.
 */
export function DishTable({
  dishes,
  sections,
  currency,
  timeZone,
  onEdit,
  onToggle,
}: {
  dishes: MenuItem[];
  sections: MenuCategory[];
  currency: string;
  timeZone: string;
  onEdit: (item: MenuItem) => void;
  onToggle: (item: MenuItem) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const now = useNow(60_000);
  const money = (amount: number) => formatMoney(pesewas(amount), currency);
  const sectionName = (id: string) =>
    sections.find((s) => s.id === id)?.name.en ?? t('ownerMenu.noSection');
  // Snoozed: sold out until a time, shown as "Back 17:00" with the switch off.
  const isOn = (item: MenuItem) => item.available && backAt(item, now, timeZone) === null;
  const muted = { color: theme.muted };

  const columns: TableColumn<MenuItem>[] = [
    {
      id: 'name',
      label: t('ownerMenu.table.name'),
      flex: 3,
      cell: (item) => {
        const off = !isOn(item) || item.hidden === true;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('ownerMenu.editA11y', { name: item.name.en })}
            onPress={() => onEdit(item)}
            style={({ pressed }) => [styles.name, pressed && { opacity: 0.6 }]}
          >
            <View style={[styles.thumb, { backgroundColor: theme.wash }, off && styles.dim]}>
              {item.photo ? (
                <VenueImage url={item.photo.url} alt="" style={StyleSheet.absoluteFill} />
              ) : (
                <ImageOff size={14} color={theme.meta} />
              )}
            </View>
            <Text numberOfLines={2} style={[styles.strong, off && muted]}>
              {item.name.en}
            </Text>
            {item.hidden ? (
              <StatusPill label={t('ownerMenu.statusHidden')} tone="neutral" boxed />
            ) : null}
          </Pressable>
        );
      },
    },
    {
      id: 'section',
      label: t('ownerMenu.table.section'),
      flex: 1.4,
      cell: (item) => (
        <Text numberOfLines={1} style={[styles.text, muted]}>
          {sectionName(item.categoryId)}
        </Text>
      ),
    },
    {
      id: 'price',
      label: t('ownerMenu.table.price'),
      width: 110,
      align: 'right',
      cell: (item) => <Text style={styles.number}>{money(item.pricePesewas)}</Text>,
    },
    {
      id: 'sale',
      label: t('ownerMenu.table.sale'),
      width: 110,
      align: 'right',
      cell: (item) => (
        <Text style={[styles.number, onSale(item) ? { color: theme.ink } : muted]}>
          {onSale(item) ? money(unitPrice(item)) : '—'}
        </Text>
      ),
    },
    {
      id: 'stock',
      label: t('ownerMenu.table.stock'),
      flex: 1.4,
      cell: (item) => {
        const back = backAt(item, now, timeZone);
        // Red only for sold out, which guests notice.
        if (back)
          return (
            <StatusPill
              label={t('ownerMenu.backAt', { time: back })}
              tone="error"
              boxed
              icon={false}
            />
          );
        if (!item.available) return <StatusPill label={t('owner.soldOut')} tone="error" boxed />;
        if (item.stockCount == null)
          return <Text style={[styles.text, muted]}>{t('ownerMenu.table.notTracked')}</Text>;
        const left = t('ownerMenu.left', { count: item.stockCount });
        return item.stockCount <= LOW_STOCK ? (
          <StatusPill label={left} tone="waiting" boxed />
        ) : (
          <Text style={[styles.text, muted]}>{left}</Text>
        );
      },
    },
    {
      id: 'on',
      label: t('ownerMenu.table.onMenu'),
      width: 120,
      align: 'right',
      cell: (item) => (
        <Toggle
          value={isOn(item)}
          onChange={() => onToggle(item)}
          label={t('ownerMenu.availableA11y', { name: item.name.en })}
        />
      ),
    },
  ];

  return <PlainTable columns={columns} rows={dishes} rowKey={(item) => item.id} />;
}

const styles = StyleSheet.create({
  name: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3], minHeight: 44 },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: tokens.radius.sm,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dim: { opacity: 0.5 },
  strong: { flexShrink: 1, fontSize: 14, lineHeight: 20, fontFamily: fontFamily.strong },
  text: { fontSize: 14, lineHeight: 20 },
  number: { fontSize: 14, lineHeight: 20, fontVariant: ['tabular-nums'] },
});
