import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Armchair,
  Bike,
  MapPin,
  Package,
  Phone,
  ShoppingBag,
  User,
  type LucideIcon,
} from 'lucide-react-native';
import { api } from '@/lib/api';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { ownerKeys } from '../../data/keys';
import { Chips, Field } from '../../kit';
import { openTabPesewasFor } from '../../pos/counterPromo';
import type { DeliveryDraft, OrderKind, OrderWhereError } from '../../pos/orderWhere';

type KindOption = { id: Exclude<OrderKind, null>; label: string; icon: LucideIcon };

/**
 * Post-Pay Checkout Step 1: where the Register order goes (At a table, Takeaway, Online pickup,
 * or Delivery). Rendered inside ChargeSheet after staff click Pay, never inside Current Sale.
 */
export function OrderWhere({
  venueId,
  kind,
  tableCode,
  delivery,
  currency,
  error,
  onKind,
  onTable,
  onDelivery,
}: {
  venueId: string;
  kind: OrderKind;
  tableCode: string | null;
  delivery: DeliveryDraft;
  currency: string;
  error: OrderWhereError | null;
  onKind: (next: Exclude<OrderKind, null>) => void;
  onTable: (code: string | null) => void;
  onDelivery: (next: DeliveryDraft) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  const tables = useQuery({
    queryKey: ownerKeys.tables(venueId),
    queryFn: () => api.ownerListTables(venueId),
    enabled: Boolean(venueId),
  });
  const floor = useQuery({
    queryKey: ownerKeys.floor(venueId),
    queryFn: () => api.ownerGetFloor(venueId),
    enabled: Boolean(venueId),
  });

  const items = tables.data?.items ?? [];
  const floorItems = floor.data?.items ?? [];

  const options: KindOption[] = [
    ...(items.length > 0 || tables.isPending
      ? [{ id: 'table' as const, label: t('ownerPos.atTable'), icon: Armchair }]
      : []),
    { id: 'takeaway', label: t('ownerPos.takeaway'), icon: ShoppingBag },
    { id: 'pickup', label: t('ownerPos.pickup'), icon: Package },
    { id: 'delivery', label: t('ownerPos.delivery'), icon: Bike },
  ];

  const pickKind = (next: Exclude<OrderKind, null>) => {
    onKind(next);
    if (next === 'table') {
      if (!tableCode && items[0]?.code) onTable(items[0].code);
    } else {
      onTable(null);
    }
  };

  const openTab = kind === 'table' ? openTabPesewasFor(floorItems, tableCode) : null;

  const errorText =
    error === 'kind'
      ? t('ownerPos.whereRequired')
      : error === 'table'
        ? t('ownerPos.tableRequired')
        : error === 'pickup'
          ? t('ownerPos.pickupRequired')
          : error === 'delivery'
            ? t('ownerPos.deliveryRequired')
            : null;

  return (
    <View style={styles.wrap}>
      <Text variant="body-strong">{t('ownerPos.where')}</Text>

      <View
        style={styles.grid}
        accessibilityRole="radiogroup"
        accessibilityLabel={t('ownerPos.where')}
      >
        {options.map((option) => {
          const active = kind === option.id;
          const Icon = option.icon;
          return (
            <PressableScale
              key={option.id}
              accessibilityRole="radio"
              aria-checked={active}
              accessibilityState={{ checked: active }}
              accessibilityLabel={option.label}
              onPress={() => pickKind(option.id)}
              style={({ pressed }) => [
                styles.tile,
                {
                  borderColor: active
                    ? theme.ink
                    : error === 'kind'
                      ? theme.error
                      : theme.line,
                  borderWidth: active ? 2 : 1,
                  paddingHorizontal: active ? 7 : 8,
                  paddingVertical: active ? 11 : 12,
                  backgroundColor: active ? theme.tint : pressed ? theme.wash : theme.surface,
                },
              ]}
            >
              <Icon size={18} color={active ? theme.badgeInk : theme.muted} strokeWidth={2} />
              <Text
                numberOfLines={1}
                style={[
                  styles.tileLabel,
                  {
                    color: active ? theme.badgeInk : theme.text,
                    fontFamily: active ? theme.fonts.strong : theme.fonts.regular,
                  },
                ]}
              >
                {option.label}
              </Text>
            </PressableScale>
          );
        })}
      </View>

      {errorText ? (
        <Text variant="caption" style={{ color: theme.error }}>
          {errorText}
        </Text>
      ) : null}

      {kind === 'table' && items.length > 0 ? (
        <View style={[styles.detailCard, { borderColor: theme.line, backgroundColor: theme.wash }]}>
          <View style={styles.detailHead}>
            <Text variant="body-strong">{t('ownerPos.whichTable')}</Text>
            {openTab ? (
              <View style={styles.tabBadge}>
                <View style={[styles.tabDot, { backgroundColor: theme.fill }]} />
                <Text variant="caption" style={{ color: theme.text, fontFamily: theme.fonts.strong }}>
                  {t('ownerPos.openTab', { amount: formatMoney(pesewas(openTab), currency) })}
                </Text>
              </View>
            ) : null}
          </View>
          <Chips<string>
            label={t('ownerPos.whichTable')}
            single
            options={items.map((table) => ({
              id: table.code,
              label: table.label ?? t('ownerOrders.table', { code: table.code }),
            }))}
            selected={tableCode ? [tableCode] : []}
            onChange={(next) => onTable(next[0] ?? tableCode)}
          />
        </View>
      ) : null}

      {kind === 'pickup' || kind === 'delivery' ? (
        <View style={[styles.detailCard, { borderColor: theme.line, backgroundColor: theme.wash }]}>
          <Text variant="body-strong">
            {kind === 'delivery' ? t('ownerPos.deliveryDetails') : t('ownerPos.pickupDetails')}
          </Text>
          <Field
            icon={User}
            label={t('ownerPos.deliveryName')}
            value={delivery.name}
            onChangeText={(name) => onDelivery({ ...delivery, name })}
            placeholder={t('ownerPos.deliveryNamePlaceholder')}
            maxLength={60}
          />
          <Field
            icon={Phone}
            label={t('ownerPos.deliveryPhone')}
            value={delivery.phone}
            onChangeText={(phone) => onDelivery({ ...delivery, phone })}
            placeholder="024 123 4567"
            keyboardType="phone-pad"
            maxLength={20}
          />
          {kind === 'delivery' ? (
            <Field
              icon={MapPin}
              label={t('ownerPos.deliveryAddress')}
              value={delivery.address}
              onChangeText={(address) => onDelivery({ ...delivery, address })}
              placeholder={t('ownerPos.deliveryAddressPlaceholder')}
              maxLength={200}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: tokens.space[3] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] },
  tile: {
    flexGrow: 1,
    flexBasis: '46%',
    minWidth: 120,
    minHeight: 56,
    borderRadius: tokens.owner.controls.radius,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tileLabel: { fontSize: 13.5, lineHeight: 18 },
  detailCard: {
    padding: tokens.space[3],
    borderRadius: tokens.owner.controls.radius,
    borderWidth: StyleSheet.hairlineWidth,
    gap: tokens.space[3],
  },
  detailHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
  },
  tabBadge: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  tabDot: { width: 6, height: 6, borderRadius: 3 },
});
