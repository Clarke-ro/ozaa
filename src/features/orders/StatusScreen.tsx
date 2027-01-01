import { useEffect } from 'react';
import { statusKey, timelineSteps } from '@/lib/orderTimeline';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { OfflineNote } from '@/ui/OfflineNote';
import { ClipboardList } from 'lucide-react-native';
import { api } from '@/lib/api';
import { guestHomeHref, useGuestSession } from '@/features/session';
import { useVenue } from '@/features/venue';
import { DEFAULT_CURRENCY } from '@/lib/money';
import { canPayOnline } from '@/lib/payments';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { PageHeader } from '@/ui/PageHeader';
import { PriceText } from '@/ui/PriceText';
import { SafeScreen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { ErrorState, LoadingState } from '@/ui/states';
import { useTheme } from '@/ui/theme';
import { StatusTimeline } from './StatusTimeline';
import { guestKeys } from '@/lib/queryKeys';
import { POLL_MS } from '@/lib/polling';
import { useOrderHistory } from '@/features/history';

/** Where the order is: now, the steps, what was ordered, and what to do next. */
export function StatusScreen({
  slug,
  orderId: requestedOrderId,
}: {
  slug: string;
  /** Optional past order id opened from My orders; defaults to the current visit's order. */
  orderId?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const venue = useVenue(slug);
  const currency = venue.data?.currency ?? DEFAULT_CURRENCY;
  const sessionOrderId = useGuestSession((state) => (state.slug === slug ? state.orderId : null));
  const orderId = requestedOrderId || sessionOrderId;
  const tableCode = useGuestSession((state) => (state.slug === slug ? state.tableCode : null));
  const hydrated = useGuestSession((state) => state.hydrated);
  const menuHref = tableCode ? (`/${slug}/menu` as const) : guestHomeHref(slug, null);
  const homeHref = guestHomeHref(slug, tableCode);
  const order = useQuery({
    queryKey: guestKeys.order(orderId),
    queryFn: () => api.getOrder(orderId ?? ''),
    enabled: Boolean(orderId),
    refetchInterval: POLL_MS.guest,
  });
  // Keeps My orders up to date with what this page sees.
  const setStatus = useOrderHistory((state) => state.setStatus);
  useEffect(() => {
    if (order.data) setStatus(order.data.id, order.data.status);
  }, [order.data, setStatus]);

  // On phones the saved visit takes a moment to load; don't flash "no order" meanwhile.
  if (!hydrated && !requestedOrderId) return <LoadingState />;
  if (!orderId) {
    return (
      <SafeScreen>
        <PageHeader title={t('status.noOrderTitle')} fallback={homeHref} />
        <View style={styles.empty}>
          <ClipboardList size={32} color={theme.meta} />
          <Text variant="title">{t('status.noOrder')}</Text>
          <Text variant="body" style={[styles.center, { color: theme.muted }]}>
            {t('status.noOrderBody')}
          </Text>
          <Button label={t('status.seeMenu')} onPress={() => router.replace(menuHref)} />
        </View>
      </SafeScreen>
    );
  }
  if (order.isLoading) return <LoadingState />;
  if (order.isError || !order.data) {
    return (
      <ErrorState
        title={t('status.noOrderTitle')}
        fallback={homeHref}
        onRetry={() => void order.refetch()}
      />
    );
  }
  const o = order.data;
  const unpaid = o.paymentStatus === 'unpaid' || o.paymentStatus === 'part_paid';
  const fromLink = o.source === 'pickup' || o.source === 'delivery';
  const payOnline = canPayOnline(venue.data);
  // Staff can mark an order paid at any venue, so a paid order says so even without online pay.
  const showPaid = payOnline || o.paymentStatus !== 'unpaid';
  const card = [styles.card, { backgroundColor: theme.wash }];
  const steps = timelineSteps(o.status);

  return (
    <SafeScreen background={theme.white}>
      <PageHeader
        title={t('status.title', { number: o.number })}
        fallback={homeHref}
        subtitle={
          o.tableCode
            ? t('home.table', { code: o.tableCode })
            : o.source === 'delivery'
              ? t('linkOrder.status.delivery')
              : o.source === 'pickup'
                ? t('linkOrder.status.pickup')
                : undefined
        }
      />
      <OfflineNote savedAt={order.dataUpdatedAt} />
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.now}>
          <Text variant="caption" style={{ color: theme.meta }}>
            {t('status.now')}
          </Text>
          <Text variant="display-m">{t(statusKey(o))}</Text>
          {/* Only the kitchen's own estimate; no estimate means no time shown. */}
          {o.etaMinutes != null &&
          (o.status === 'received' || o.status === 'accepted' || o.status === 'preparing') ? (
            <Text variant="body" style={{ color: theme.muted }}>
              {t('status.eta', { minutes: o.etaMinutes })}
            </Text>
          ) : null}
          {o.source === 'pickup' && o.status === 'ready' ? (
            <Text variant="body-strong">{t('linkOrder.status.collect')}</Text>
          ) : null}
          {o.source === 'delivery' && o.deliveryAddress ? (
            <Text variant="body" style={{ color: theme.muted }}>
              {t('linkOrder.status.to', { address: o.deliveryAddress })}
            </Text>
          ) : null}
        </View>
        {/* One bar per step, filled up to the one the kitchen is on (design canvas). */}
        <View style={styles.bars} accessibilityElementsHidden importantForAccessibility="no">
          {steps.map((state, index) => (
            <View
              key={index}
              style={[styles.bar, { backgroundColor: state === 'todo' ? theme.line : theme.fill }]}
            />
          ))}
        </View>
        <View style={card}>
          <StatusTimeline order={o} />
        </View>

        <View style={card}>
          <Text variant="body-strong">{t('status.yourOrder')}</Text>
          {o.lines.map((line) => (
            <View key={line.id} style={styles.row}>
              <Text variant="body" style={styles.flex}>
                {line.quantity} × {line.name}
              </Text>
              <PriceText amount={line.totalPesewas} currency={currency} />
            </View>
          ))}
          {o.note ? (
            <Text variant="caption" style={{ color: theme.muted }}>
              {t('status.note', { note: o.note })}
            </Text>
          ) : null}
          {o.deliveryFeePesewas ? (
            <View style={styles.row}>
              <Text variant="body" style={styles.flex}>
                {t('linkOrder.deliveryFee')}
              </Text>
              <PriceText amount={o.deliveryFeePesewas} currency={currency} />
            </View>
          ) : null}
          <View style={[styles.row, styles.total, { borderColor: theme.line }]}>
            <Text variant="body-strong" style={styles.flex}>
              {t('status.total')}
            </Text>
            <PriceText amount={o.totalPesewas} currency={currency} size="title" />
          </View>
          {showPaid && !unpaid ? (
            <View style={[styles.pill, { backgroundColor: theme.successTint }]}>
              <Text
                variant="caption"
                style={{ color: theme.success, fontFamily: theme.fonts.strong }}
              >
                {t(`status.paid.${o.paymentStatus}`)}
              </Text>
            </View>
          ) : showPaid ? (
            <Text variant="caption" style={{ color: theme.muted }}>
              {t(`status.paid.${o.paymentStatus}`)}
            </Text>
          ) : (
            <Text variant="caption" style={{ color: theme.muted }}>
              {o.source === 'delivery'
                ? t('linkOrder.status.payDelivery')
                : o.source === 'pickup'
                  ? t('linkOrder.status.payPickup')
                  : t('status.payAtCounter')}
            </Text>
          )}
        </View>

        <View style={styles.actions}>
          {/* In-app Pay is for a table's bill; pickup and delivery pay on collection. */}
          {/* A table pays its bill here; a pickup order must be paid in the app before collection. */}
          {payOnline && unpaid && (!fromLink || o.source === 'pickup') ? (
            <Button
              label={fromLink ? t('payment.payNow') : t('status.pay')}
              onPress={() => router.push(`/${slug}/pay`)}
            />
          ) : null}
          <Button
            label={t('status.orderMore')}
            tone="secondary"
            size="md"
            onPress={() => router.replace(menuHref)}
          />
        </View>
      </ScrollView>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  page: {
    padding: tokens.grid.mobile.margin,
    gap: tokens.space[4],
    paddingBottom: tokens.space[16],
  },
  card: {
    gap: tokens.space[2],
    padding: tokens.space[4],
    borderRadius: tokens.radius.lg,
    borderCurve: 'continuous',
  },
  now: { gap: tokens.space[1] },
  bars: { flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 6, borderRadius: 3 },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  row: { flexDirection: 'row', alignItems: 'baseline', gap: tokens.space[3] },
  total: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: tokens.space[2],
    marginTop: tokens.space[1],
  },
  flex: { flex: 1 },
  actions: { gap: tokens.space[2] },
  empty: {
    alignItems: 'center',
    gap: tokens.space[3],
    padding: tokens.space[6],
    paddingTop: tokens.space[16],
  },
  center: { textAlign: 'center' },
});
