import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SearchX } from 'lucide-react-native';
import { useOwnerSession } from '@/features/session';
import { api } from '@/lib/api';
import { ApiError } from '@/lib/api/errors';
import { orderChannel } from '@/lib/channels';
import { DEFAULT_CURRENCY } from '@/lib/money';
import { finishWord } from '@/lib/orderTimeline';
import { timeAgo } from '@/lib/time';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { ownerKeys } from '../../data/keys';
import { useOwnerPollMs } from '../../data/liveState';
import { cardStyle, ConfirmDialog, EmptyCard, toast } from '../../kit';
import { MarkPaidSheet } from './MarkPaidSheet';
import { OrderBill } from './OrderBill';
import { OrderContact } from './OrderContact';
import { OrderHead } from './OrderHead';
import { OrderNote } from './OrderNote';
import { OrderPayment } from './OrderPayment';
import { orderPlace } from './orderPlace';
import { orderSteps } from './orderSteps';
import { StepRows } from './StepRows';
import { useOrderMove } from './useOrderMove';
import { useVenuePay } from './useVenuePay';

/**
 * One order on its own page: clean top summary bar, then a calm 2-column layout on wide screens
 * (stacked on phones). The left column combines items, any guest note, and the server totals into
 * one pure-white Order receipt card; the right column holds Payment, Customer, Timeline, and the
 * destructive Cancel action.
 */
export function OrderDetailScreen({ orderId }: { orderId: string }) {
  // Slower while the live stream is open; see useVenueLive.
  const pollMs = useOwnerPollMs();
  const { t } = useTranslation();
  const router = useRouter();
  const { wide } = useOwnerLayout();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  const [paying, setPaying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  // Read the clock once so the page stays pure; "2 min ago" refreshes with the order poll.
  const [now] = useState(() => Date.now());
  const theme = useTheme();
  const client = useQueryClient();
  const { venue, methods } = useVenuePay(venueId);

  const orders = useQuery({
    queryKey: ownerKeys.order(venueId, orderId),
    queryFn: () => api.ownerGetOrder(orderId),
    enabled: Boolean(venueId && orderId),
    refetchInterval: pollMs,
  });
  const move = useOrderMove(venueId, role);
  const order = orders.data ?? null;
  const missing = orders.error instanceof ApiError && orders.error.status === 404;
  const currency = venue.data?.currency ?? DEFAULT_CURRENCY;
  const canMarkPaid =
    (role === 'owner' || role === 'manager' || role === 'waiter') &&
    order != null &&
    order.paymentStatus !== 'paid' &&
    order.status !== 'cancelled';
  const back = () => (router.canGoBack() ? router.back() : router.replace('/owner/orders'));

  const cancel = useMutation({
    mutationFn: (id: string) => api.ownerSetOrderStatus(id, { status: 'cancelled' }),
    onSuccess: () => {
      setCancelling(false);
      void client.invalidateQueries({ queryKey: ownerKeys.orders(venueId) });
    },
    onError: () => toast.error(t('ownerKit.saveFailed')),
  });

  const place = order ? orderPlace(order, t) : null;
  const next = order ? move.label(order) : null;
  const live = order != null && order.status !== 'served' && order.status !== 'cancelled';
  const mayCancel = live && (role === 'owner' || role === 'manager');
  const items = order ? order.lines.reduce((sum, line) => sum + line.quantity, 0) : 0;
  const source =
    order && orderChannel(order) === 'chowdeck'
      ? 'chowdeck'
      : order?.source && order.source !== 'table'
        ? order.source
        : order && !order.tableCode
          ? 'counter'
          : 'table';

  return (
    <OwnerPage
      title={
        order && place
          ? t('ownerOrders.detail.heading', { where: place.where, number: order.number })
          : t('owner.orders')
      }
      subtitle={
        order
          ? t('ownerOrders.detail.orderedAgo', { ago: timeAgo(order.createdAt, now, t) })
          : undefined
      }
      back={{ label: t('owner.orders'), onPress: back }}
      width="mid"
    >
      <DeskWait
        loading={orders.isPending && !missing}
        error={orders.isError && !missing}
        onRetry={() => void orders.refetch()}
      >
        {order ? (
          <View style={styles.page}>
            <OrderHead
              order={order}
              next={next}
              busy={move.busy(order)}
              onNext={() => move.run(order)}
              currency={currency}
            />

            <View style={wide ? styles.columns : styles.stack}>
              {/* Left column: one unified pure-white Order receipt (Items + Note + Totals). */}
              <View style={[cardStyle(theme), styles.receipt, wide && styles.leftCol]}>
                <View style={styles.cardHeader}>
                  <Text
                    variant="body-strong"
                    accessibilityRole="header"
                    style={[styles.cardHeading, { color: theme.text }]}
                  >
                    {t('ownerOrders.detail.receipt')}
                  </Text>
                  <View style={[styles.countTag, { backgroundColor: theme.wash }]}>
                    <Text
                      style={[
                        styles.countText,
                        { color: theme.muted, fontFamily: theme.fonts.strong },
                      ]}
                    >
                      {t('ownerOrders.items', { count: items })}
                    </Text>
                  </View>
                </View>

                <OrderBill order={order} currency={currency} part="lines" />

                {order.note ? (
                  <View style={styles.noteWrap}>
                    <OrderNote note={order.note} />
                  </View>
                ) : null}

                <View style={[styles.totalsWrap, { borderTopColor: theme.line }]}>
                  <OrderBill order={order} currency={currency} part="sums" />
                </View>
              </View>

              {/* Right column: Payment, Customer, Timeline, and quiet Cancel. */}
              <View style={[styles.sideStack, wide && styles.rightCol]}>
                <OrderPayment
                  order={order}
                  currency={currency}
                  canMarkPaid={canMarkPaid}
                  onMarkPaid={() => setPaying(true)}
                />

                {order.contact ? (
                  <View style={[cardStyle(theme), styles.sideCard]}>
                    <Text
                      variant="body-strong"
                      accessibilityRole="header"
                      style={[styles.cardHeading, { color: theme.text }]}
                    >
                      {t('ownerOrders.detail.customer')}
                    </Text>
                    <OrderContact order={order} />
                  </View>
                ) : null}

                <View style={[cardStyle(theme), styles.sideCard]}>
                  <Text
                    variant="body-strong"
                    accessibilityRole="header"
                    style={[styles.cardHeading, { color: theme.text }]}
                  >
                    {t('ownerOrders.detail.timeline')}
                  </Text>
                  <StepRows
                    steps={orderSteps(order)}
                    firstNote={t(`ownerOrders.detail.from.${source}`)}
                    finish={finishWord(order.source)}
                  />
                </View>

                {mayCancel ? (
                  <Button
                    label={t('ownerOrders.detail.cancel')}
                    tone="secondary"
                    labelColor={theme.error}
                    onPress={() => setCancelling(true)}
                    style={styles.cancelBtn}
                  />
                ) : null}
              </View>
            </View>
          </View>
        ) : (
          <EmptyCard
            icon={SearchX}
            title={t('ownerOrders.detail.missing')}
            description={t('ownerOrders.detail.missingBody')}
            actionLabel={t('ownerOrders.detail.backToOrders')}
            onAction={back}
          />
        )}
      </DeskWait>

      {paying && order ? (
        <MarkPaidSheet
          order={order}
          venueId={venueId}
          methods={methods}
          currency={currency}
          onClose={() => setPaying(false)}
        />
      ) : null}

      <ConfirmDialog
        visible={cancelling}
        destructive
        loading={cancel.isPending}
        title={t('ownerOrders.detail.cancelTitle')}
        message={t('ownerOrders.detail.cancelBody')}
        confirmLabel={t('ownerOrders.detail.cancel')}
        onConfirm={() => order && cancel.mutate(order.id)}
        onCancel={() => setCancelling(false)}
      />
    </OwnerPage>
  );
}

const styles = StyleSheet.create({
  page: { gap: tokens.space[5] },
  columns: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: tokens.space[5],
  },
  stack: { gap: tokens.space[4] },
  leftCol: { flex: 7, minWidth: 0 },
  rightCol: { flex: 5, minWidth: 0 },
  receipt: {
    padding: tokens.owner.controls.cardPadding,
    gap: tokens.space[3],
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
    paddingBottom: tokens.space[1],
  },
  cardHeading: { fontSize: 15, lineHeight: 20 },
  countTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  countText: {
    fontSize: 12,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
  noteWrap: { paddingVertical: tokens.space[1] },
  totalsWrap: {
    paddingTop: tokens.space[4],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sideStack: { gap: tokens.space[4] },
  sideCard: {
    padding: tokens.owner.controls.cardPadding,
    gap: tokens.space[3],
  },
  cancelBtn: { minHeight: 40, alignSelf: 'flex-start' },
});
