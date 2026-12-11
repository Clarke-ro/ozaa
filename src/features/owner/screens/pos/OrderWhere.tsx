import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Armchair,
  Bike,
  ChevronDown,
  ChevronUp,
  MapPin,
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
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';
import { ownerKeys } from '../../data/keys';
import { Chips } from '../../kit';
import { openTabPesewasFor } from '../../pos/counterPromo';
import {
  deliverySummary,
  validateOrderWhere,
  type DeliveryDraft,
  type OrderKind,
} from '../../pos/orderWhere';

type KindOption = { id: Exclude<OrderKind, null>; label: string; icon: LucideIcon };

/**
 * Where the Register order goes: Takeaway, At a table, or Delivery.
 * Starts unselected (`kind === null`) so staff can never accidentally skip setting the order type.
 * Both Table selection and Delivery customer details collapse into a single sleek 40 px bar so the
 * checkout panel stays clean and never pushes controls off screen.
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
  /** Validation message shown after staff tap Charge or Send without finishing this section. */
  error: 'pick_type' | 'pick_table' | 'delivery_details' | null;
  onKind: (next: Exclude<OrderKind, null>) => void;
  onTable: (code: string | null) => void;
  onDelivery: (next: DeliveryDraft) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [tableOpen, setTableOpen] = useState(false);
  const [deliveryOpen, setDeliveryOpen] = useState(false);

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
  const isTableOpen = tableOpen || error === 'pick_table';
  const isDeliveryOpen = deliveryOpen || error === 'delivery_details';

  const options: KindOption[] = [
    { id: 'takeaway', label: t('ownerPos.takeaway'), icon: ShoppingBag },
    ...(items.length > 0
      ? [{ id: 'table' as const, label: t('ownerPos.atTable'), icon: Armchair }]
      : []),
    { id: 'delivery', label: t('ownerPos.delivery'), icon: Bike },
  ];

  const pickKind = (next: Exclude<OrderKind, null>) => {
    onKind(next);
    if (next === 'table') {
      setDeliveryOpen(false);
      if (!tableCode && items[0]?.code) onTable(items[0].code);
      setTableOpen(false);
    } else if (next === 'delivery') {
      setTableOpen(false);
      onTable(null);
      setDeliveryOpen(!validateOrderWhere('delivery', null, delivery).ok);
    } else {
      setTableOpen(false);
      setDeliveryOpen(false);
      onTable(null);
    }
  };

  const labelOf = (code: string) =>
    items.find((table) => table.code === code)?.label ?? t('ownerOrders.table', { code });
  const openTab = kind === 'table' ? openTabPesewasFor(floorItems, tableCode) : null;
  const deliveryCheck = validateOrderWhere('delivery', null, delivery);
  const summary = deliverySummary(delivery);
  const TableChevron = isTableOpen ? ChevronUp : ChevronDown;
  const DeliveryChevron = isDeliveryOpen ? ChevronUp : ChevronDown;

  return (
    <View style={styles.wrap}>
      <View style={styles.headRow}>
        <Text variant="caption" style={[styles.sectionLabel, { color: theme.muted }]}>
          {t('ownerPos.where')}
        </Text>
        <View style={[styles.statusPill, { backgroundColor: kind ? theme.wash : theme.tint }]}>
          <Text
            style={[
              styles.statusText,
              { color: kind ? theme.text : theme.badgeInk, fontFamily: theme.fonts.strong },
            ]}
          >
            {kind === null
              ? t('ownerPos.selectOne')
              : kind === 'takeaway'
                ? t('ownerPos.takeaway')
                : kind === 'table' && tableCode
                  ? labelOf(tableCode)
                  : t('ownerPos.delivery')}
          </Text>
        </View>
      </View>

      <View
        style={styles.typeRow}
        accessibilityRole="radiogroup"
        accessibilityLabel={t('ownerPos.where')}
      >
        {options.map((option) => {
          const active = kind === option.id;
          const Icon = option.icon;
          const ink = active ? theme.surface : theme.text;
          return (
            <PressableScale
              key={option.id}
              accessibilityRole="radio"
              aria-checked={active}
              accessibilityState={{ checked: active }}
              accessibilityLabel={option.label}
              onPress={() => pickKind(option.id)}
              style={({ pressed }) => [
                styles.typeBtn,
                {
                  backgroundColor: active ? theme.text : theme.surface,
                  borderColor: active
                    ? theme.text
                    : error === 'pick_type'
                      ? theme.error
                      : theme.line,
                },
                pressed && !active && { backgroundColor: theme.wash },
              ]}
            >
              <Icon size={14} color={ink} strokeWidth={2} />
              <Text
                style={[styles.typeLabel, { color: ink, fontFamily: theme.fonts.strong }]}
                numberOfLines={1}
              >
                {option.label}
              </Text>
            </PressableScale>
          );
        })}
      </View>

      {error ? (
        <Text variant="caption" style={{ color: theme.error }}>
          {error === 'pick_type'
            ? t('ownerPos.whereRequired')
            : error === 'pick_table'
              ? t('ownerPos.tableRequired')
              : t('ownerPos.deliveryRequired')}
        </Text>
      ) : null}

      {kind === 'table' && tableCode !== null ? (
        <View style={styles.subWrap}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={t('ownerPos.changeTable', { table: labelOf(tableCode) })}
            aria-expanded={isTableOpen}
            onPress={() => setTableOpen(!isTableOpen)}
            style={[styles.select, { borderColor: theme.line, backgroundColor: theme.wash }]}
          >
            <Text variant="body-strong" numberOfLines={1}>
              {labelOf(tableCode)}
            </Text>
            <View style={styles.selectRight}>
              {openTab ? (
                <View style={styles.tabBadge}>
                  <View style={[styles.tabDot, { backgroundColor: theme.fill }]} />
                  <Text variant="caption" style={{ color: theme.text }}>
                    {t('ownerPos.openTab', { amount: formatMoney(pesewas(openTab), currency) })}
                  </Text>
                </View>
              ) : null}
              <TableChevron size={16} color={theme.muted} />
            </View>
          </PressableScale>
          {isTableOpen ? (
            <ScrollView style={styles.list} nestedScrollEnabled>
              <Chips<string>
                label={t('ownerPos.whichTable')}
                single
                options={items.map((table) => ({
                  id: table.code,
                  label: table.label ?? t('ownerOrders.table', { code: table.code }),
                }))}
                selected={[tableCode]}
                onChange={(next) => {
                  onTable(next[0] ?? tableCode);
                  setTableOpen(false);
                }}
              />
            </ScrollView>
          ) : null}
        </View>
      ) : null}

      {kind === 'delivery' ? (
        <View style={styles.subWrap}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={t('ownerPos.deliveryDetails')}
            aria-expanded={isDeliveryOpen}
            onPress={() => setDeliveryOpen(!isDeliveryOpen)}
            style={[
              styles.select,
              {
                borderColor: error === 'delivery_details' ? theme.error : theme.line,
                backgroundColor: theme.wash,
              },
            ]}
          >
            <View style={styles.selectLeft}>
              <MapPin size={14} color={theme.muted} strokeWidth={2} />
              <Text
                variant="caption"
                style={[
                  styles.summaryText,
                  {
                    color: summary ? theme.text : theme.muted,
                    fontFamily: summary ? theme.fonts.strong : theme.fonts.regular,
                  },
                ]}
                numberOfLines={1}
              >
                {summary ?? t('ownerPos.addDeliveryDetails')}
              </Text>
            </View>
            <View style={styles.selectRight}>
              {!deliveryCheck.ok ? (
                <View style={[styles.tabDot, { backgroundColor: theme.fill }]} />
              ) : null}
              <DeliveryChevron size={16} color={theme.muted} />
            </View>
          </PressableScale>

          {isDeliveryOpen ? (
            <View
              style={[
                styles.deliveryPanel,
                { borderColor: theme.line, backgroundColor: theme.surface },
              ]}
            >
              <View style={styles.deliveryRow}>
                <View
                  style={[
                    styles.compactInput,
                    { borderColor: theme.line, backgroundColor: theme.white },
                  ]}
                >
                  <User size={13} color={theme.meta} strokeWidth={2} />
                  <TextField
                    accessibilityLabel={t('ownerPos.deliveryName')}
                    value={delivery.name}
                    onChangeText={(name) => onDelivery({ ...delivery, name })}
                    placeholder={t('ownerPos.deliveryNamePlaceholder')}
                    placeholderTextColor={theme.meta}
                    maxLength={60}
                    style={[styles.inputInner, { color: theme.text }]}
                  />
                </View>
                <View
                  style={[
                    styles.compactInput,
                    { borderColor: theme.line, backgroundColor: theme.white },
                  ]}
                >
                  <Phone size={13} color={theme.meta} strokeWidth={2} />
                  <TextField
                    accessibilityLabel={t('ownerPos.deliveryPhone')}
                    value={delivery.phone}
                    onChangeText={(phone) => onDelivery({ ...delivery, phone })}
                    placeholder="024 123 4567"
                    placeholderTextColor={theme.meta}
                    keyboardType="phone-pad"
                    maxLength={20}
                    style={[styles.inputInner, { color: theme.text }]}
                  />
                </View>
              </View>
              <View
                style={[
                  styles.compactInput,
                  { borderColor: theme.line, backgroundColor: theme.white },
                ]}
              >
                <MapPin size={13} color={theme.meta} strokeWidth={2} />
                <TextField
                  accessibilityLabel={t('ownerPos.deliveryAddress')}
                  value={delivery.address}
                  onChangeText={(address) => onDelivery({ ...delivery, address })}
                  placeholder={t('ownerPos.deliveryAddressPlaceholder')}
                  placeholderTextColor={theme.meta}
                  maxLength={200}
                  returnKeyType="done"
                  onSubmitEditing={() => {
                    if (deliveryCheck.ok) setDeliveryOpen(false);
                  }}
                  style={[styles.inputInner, { color: theme.text }]}
                />
              </View>
              {deliveryCheck.ok ? (
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel={t('ownerPos.deliveryDone')}
                  onPress={() => setDeliveryOpen(false)}
                  style={[styles.doneBtn, { borderColor: theme.line, backgroundColor: theme.wash }]}
                >
                  <Text
                    variant="caption"
                    style={{ fontFamily: theme.fonts.strong, color: theme.text }}
                  >
                    {t('ownerPos.deliveryDone')}
                  </Text>
                </PressableScale>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: tokens.space[2] },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
  },
  sectionLabel: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
  statusPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusText: { fontSize: 11, lineHeight: 14 },
  typeRow: { flexDirection: 'row', gap: 6 },
  typeBtn: {
    flex: 1,
    minWidth: 0,
    minHeight: 38,
    paddingHorizontal: 8,
    borderRadius: tokens.owner.controls.radius,
    borderCurve: 'continuous',
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  typeLabel: { fontSize: 12, lineHeight: 16 },
  subWrap: { gap: tokens.space[2] },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 40,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
    borderCurve: 'continuous',
    gap: tokens.space[2],
  },
  selectLeft: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 7 },
  summaryText: { flex: 1, fontSize: 13, lineHeight: 18 },
  selectRight: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2], flexShrink: 0 },
  tabBadge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tabDot: { width: 7, height: 7, borderRadius: 4 },
  list: { maxHeight: 164 },
  deliveryPanel: {
    padding: 10,
    borderRadius: tokens.owner.controls.radius,
    borderWidth: 1,
    gap: 8,
  },
  deliveryRow: { flexDirection: 'row', gap: 8 },
  compactInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 36,
    paddingHorizontal: 9,
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  inputInner: { flex: 1, minWidth: 0, fontSize: 13, lineHeight: 18, paddingVertical: 6 },
  doneBtn: {
    alignSelf: 'flex-end',
    minHeight: 30,
    paddingHorizontal: 12,
    borderRadius: tokens.owner.controls.radius,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
