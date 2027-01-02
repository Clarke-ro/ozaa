import { Pressable, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react-native';
import { api } from '@/lib/api';
import type { Order } from '@/lib/api/types';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme, type Theme } from '@/ui/theme';
import { canOpen } from '../../chrome/nav';
import { ownerKeys } from '../../data/keys';
import { useOwnerPollMs } from '../../data/liveState';
import { agoLabel, ListCard } from '../../kit';
import { Band } from './Band';
import { SectionHead } from './SectionHead';

const MAX = 5;

type UrgentKind = 'order' | 'ready' | 'bill';
type UrgentItem = {
  id: string;
  kind: UrgentKind;
  title: string;
  createdAt: string;
  href: string;
};

function dotColor(kind: UrgentKind, theme: Theme): string {
  switch (kind) {
    case 'order':
      return theme.fill;
    case 'bill':
      return theme.warning;
    default:
      return theme.success;
  }
}

function urgentFromOrders(
  orders: readonly Order[],
  t: ReturnType<typeof useTranslation>['t'],
): UrgentItem[] {
  const out: UrgentItem[] = [];
  for (const order of orders) {
    const place = order.tableCode
      ? t('ownerLog.tableShort', { code: order.tableCode })
      : t('ownerLog.counter');
    if (order.status === 'received') {
      out.push({
        id: `ord-${order.id}`,
        kind: 'order',
        title: t('ownerDash.urgentOrder', { number: order.number, place }),
        createdAt: order.createdAt,
        href: `/owner/orders/${order.id}`,
      });
    } else if (order.status === 'ready') {
      out.push({
        id: `rdy-${order.id}`,
        kind: 'ready',
        title: t('ownerDash.urgentReady', { number: order.number, place }),
        createdAt: order.updatedAt,
        href: `/owner/orders/${order.id}`,
      });
    } else if (order.status === 'served' && order.paymentStatus !== 'paid') {
      out.push({
        id: `bill-${order.id}`,
        kind: 'bill',
        title: t('ownerDash.urgentBill', { number: order.number, place }),
        createdAt: order.updatedAt,
        href: `/owner/orders/${order.id}`,
      });
    }
  }
  return out.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

/**
 * Live items needing attention right now (unaccepted orders, ready plates, unpaid bills),
 * derived straight from live orders. Hidden when nothing waits.
 */
export function NeedsYou() {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  const pollMs = useOwnerPollMs();
  const orders = useQuery({
    queryKey: ownerKeys.orders(venueId),
    queryFn: () => api.ownerListOrders(venueId),
    enabled: Boolean(venueId),
    refetchInterval: pollMs,
  });

  const waiting = urgentFromOrders(orders.data?.items ?? [], t);
  if (waiting.length === 0) return null;
  const now = orders.dataUpdatedAt;
  const seeAll = canOpen(role, '/owner/orders')
    ? () => router.push('/owner/orders' as Href)
    : canOpen(role, '/owner/activity')
      ? () => router.push('/owner/activity' as Href)
      : undefined;

  return (
    <Band>
      <SectionHead
        title={t('ownerDash.needsYou')}
        badge={String(waiting.length)}
        action={seeAll ? t('ownerDash.seeAll') : undefined}
        onAction={seeAll}
      />
      <ListCard>
        {waiting.slice(0, MAX).map((item) => {
          const when = agoLabel(t, item.createdAt, now);
          const allowed = canOpen(role, item.href);
          const body = (
            <>
              <View style={[styles.dot, { backgroundColor: dotColor(item.kind, theme) }]} />
              <Text
                style={[styles.title, { color: theme.text, fontFamily: theme.fonts.regular }]}
                numberOfLines={1}
              >
                {item.title}
              </Text>
              <Text style={[styles.when, { color: theme.meta }]} numberOfLines={1}>
                {when}
              </Text>
              {allowed ? <ChevronRight size={18} color={theme.meta} /> : null}
            </>
          );
          if (!allowed) {
            return (
              <View key={item.id} style={styles.row}>
                {body}
              </View>
            );
          }
          return (
            <Pressable
              key={item.id}
              accessibilityRole="link"
              accessibilityLabel={`${item.title}, ${when}`}
              onPress={() => router.push(item.href as Href)}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.wash }]}
            >
              {body}
            </Pressable>
          );
        })}
      </ListCard>
    </Band>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    minHeight: 54,
    paddingHorizontal: tokens.owner.controls.cardPadding,
    paddingVertical: tokens.space[2],
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    flexShrink: 0,
  },
  title: {
    flex: 1,
    minWidth: 0,
    fontSize: tokens.owner.type.rowLabel.size,
    lineHeight: tokens.owner.type.rowLabel.line,
  },
  when: {
    fontSize: 13,
    lineHeight: 18,
    flexShrink: 0,
  },
});
