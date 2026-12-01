import { StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { OwnerNotification } from '@/lib/api/types';
import { api } from '@/lib/api';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { useOwnerSession } from '@/features/session';
import { ownerKeys } from '../../data/keys';
import { feedHref } from '../../data/useOwnerFeed';
import { cardStyle } from '../../kit';
import { OrderBill } from '../orders/OrderBill';
import { agoLabel } from './agoLabel';

/**
 * The panel beside the list on a wide screen (canvas "Notifications"): the picked notification,
 * and for an order its dishes and the server's sums, then one button to the screen that deals
 * with it.
 */
export function FeedDetail({ item, now }: { item: OwnerNotification; now: number }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const isOrder = item.target.type === 'order';
  const order = useQuery({
    queryKey: ownerKeys.order(venueId, item.target.id),
    queryFn: () => api.ownerGetOrder(item.target.id),
    enabled: isOrder,
  });
  const venue = useQuery({
    queryKey: ownerKeys.venue(venueId),
    queryFn: () => api.ownerGetVenue(venueId),
    enabled: Boolean(venueId),
  });
  return (
    <View style={[cardStyle(theme), styles.card]}>
      <Text style={[styles.kind, { color: theme.muted }]}>
        {t(`ownerNotes.kinds.${item.kind}`)} · {agoLabel(t, item.createdAt, now)}
      </Text>
      <Text style={styles.title} accessibilityRole="header">
        {item.title}
      </Text>
      {item.detail ? (
        <Text style={[styles.detail, { color: theme.muted }]}>{item.detail}</Text>
      ) : null}
      {isOrder && order.data ? (
        <View style={[styles.bill, { borderTopColor: theme.line }]}>
          <OrderBill order={order.data} currency={venue.data?.currency ?? 'GHS'} />
        </View>
      ) : null}
      <Button
        label={t(`ownerNotes.open.${item.target.type}`)}
        onPress={() => router.push(feedHref(item) as Href)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: tokens.owner.controls.cardPadding, gap: tokens.space[3] },
  kind: { fontSize: 13, lineHeight: 18, fontFamily: fontFamily.regular },
  title: { fontSize: 17, lineHeight: 22, fontFamily: fontFamily.strong },
  detail: { fontSize: 15, lineHeight: 21, fontFamily: fontFamily.regular },
  bill: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: tokens.space[2] },
});
