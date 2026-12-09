import { Pressable, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ArrowRight, BellRing, ShoppingBag, Star } from 'lucide-react-native';
import { api } from '@/lib/api';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { ownerKeys } from '../../data/keys';
import { agoLabel } from '../notifications/agoLabel';
import { mergeActivity, type Activity } from './activityModel';
import { Panel } from '../../kit';

const ROWS = 5;
const ICONS = { order: ShoppingBag, call: BellRing, review: Star } as const;

/**
 * "Recent activity" (Clarke's picture): the newest orders, waiter calls and reviews in one
 * list. Orders show their amount in green; View all opens Orders.
 */
export function RecentActivity({
  venueId,
  currency,
  since,
  openedAt,
  style,
}: {
  venueId: string;
  currency: string;
  /** Waiter calls from this moment on (the API only lists closed calls with a start). */
  since: string;
  openedAt: number;
  style?: object;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const orders = useQuery({
    queryKey: [...ownerKeys.orders(venueId), 'activity'],
    queryFn: () => api.ownerListOrders(venueId),
    enabled: Boolean(venueId),
  });
  const calls = useQuery({
    queryKey: [...ownerKeys.calls(venueId), 'activity', since],
    queryFn: () => api.ownerListWaiterCalls(venueId, { open: false, since }),
    enabled: Boolean(venueId),
  });
  const reviews = useQuery({
    queryKey: ownerKeys.reviews(venueId),
    queryFn: () => api.ownerListWrittenReviews(venueId),
    enabled: Boolean(venueId),
  });
  const rows = mergeActivity(
    orders.data?.items ?? [],
    calls.data?.items ?? [],
    reviews.data?.items ?? [],
    ROWS,
  );
  const title = (a: Activity) =>
    a.kind === 'order'
      ? t('ownerSales.activity.order', { number: a.number })
      : a.kind === 'call'
        ? t('ownerSales.activity.call', {
            table: a.tableCode,
            reason: t(`waiter.reasons.${a.reason}`),
          })
        : t('ownerSales.activity.review', { name: a.firstName, count: a.stars });

  return (
    <Panel
      title={t('ownerSales.activity.title')}
      style={style}
      right={
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push('/owner/orders')}
          style={styles.all}
        >
          <Text style={[styles.allText, { color: theme.ink }]}>{t('ownerSales.activity.all')}</Text>
          <ArrowRight size={16} color={theme.ink} />
        </Pressable>
      }
    >
      {rows.length === 0 ? (
        <Text variant="body" style={{ color: theme.muted }}>
          {t('ownerSales.activity.none')}
        </Text>
      ) : (
        rows.map((a) => {
          const Icon = ICONS[a.kind];
          return (
            <View key={`${a.kind}-${a.id}`} style={styles.row}>
              <View style={[styles.icon, { backgroundColor: theme.tint }]}>
                <Icon size={18} color={theme.ink} />
              </View>
              <View style={styles.text}>
                <Text numberOfLines={1} style={styles.title}>
                  {title(a)}
                </Text>
                <Text style={[styles.when, { color: theme.meta }]}>
                  {agoLabel(t, a.at, openedAt)}
                </Text>
              </View>
              {a.kind === 'order' ? (
                <Text style={[styles.amount, { color: theme.success }]}>
                  {`+${formatMoney(pesewas(a.pesewas), currency)}`}
                </Text>
              ) : null}
            </View>
          );
        })
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  // 44 px tall to tap, without pushing the title row taller.
  all: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, marginVertical: -12 },
  allText: { fontSize: 14, lineHeight: 20, fontFamily: fontFamily.strong },
  row: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0 },
  title: { fontSize: 14, lineHeight: 20, fontFamily: fontFamily.strong },
  when: { fontSize: 12, lineHeight: 16 },
  amount: { fontSize: 14, lineHeight: 20, fontFamily: fontFamily.strong },
});
