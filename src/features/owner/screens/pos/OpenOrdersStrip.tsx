import { ScrollView, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import type { Order } from '@/lib/api/types';
import { POLL_MS } from '@/lib/polling';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { ownerKeys } from '../../data/keys';
import { StatusPill } from '../../kit';
import { STATUS_TONE, orderPlace } from '../orders/orderPlace';

/**
 * Today's open orders along the top of the register (Register v2): number, where it goes, how
 * many dishes and its stage. Tapping one opens the order. It reads the kitchen display's list
 * (same query key), so the two screens share one request.
 */
export function OpenOrdersStrip({ venueId }: { venueId: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const orders = useQuery({
    queryKey: [...ownerKeys.orders(venueId), 'kitchen'],
    queryFn: () => api.ownerListOrders(venueId, { live: true }),
    enabled: Boolean(venueId),
    refetchInterval: POLL_MS.owner,
  });
  const items = orders.data?.items ?? [];
  if (items.length === 0) return null;
  // Oldest first: the order waiting longest is the one to look at.
  const sorted = [...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return (
    <View style={styles.wrap}>
      <Text variant="body-strong">{t('ownerPos.openOrders', { count: items.length })}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {sorted.map((order) => (
          <OpenOrderCard
            key={order.id}
            order={order}
            onOpen={() => router.push(`/owner/orders/${order.id}`)}
          />
        ))}
      </ScrollView>
      <View style={[styles.rule, { backgroundColor: theme.line }]} />
    </View>
  );
}

function OpenOrderCard({ order, onOpen }: { order: Order; onOpen: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { where } = orderPlace(order, t);
  const dishes = order.lines.reduce((sum, line) => sum + line.quantity, 0);
  const stage = order.status === 'served' || order.status === 'cancelled' ? null : order.status;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={t('ownerPos.openOrderLabel', { number: order.number, where })}
      onPress={onOpen}
      style={({ pressed }) => [
        styles.card,
        { borderColor: theme.line, backgroundColor: pressed ? theme.wash : theme.surface },
      ]}
    >
      <View style={styles.cardHead}>
        <Text variant="body-strong">#{order.number}</Text>
        <Text variant="caption" style={[styles.shrink, { color: theme.muted }]} numberOfLines={1}>
          {where} · {t('ownerPos.dishCount', { count: dishes })}
        </Text>
      </View>
      {stage ? (
        <StatusPill label={t(`ownerFloor.stage.${stage}`)} tone={STATUS_TONE[stage]} />
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: tokens.space[3] },
  row: { gap: tokens.space[3] },
  rule: { height: 1, marginTop: tokens.space[1] },
  card: {
    width: 200,
    padding: tokens.space[3],
    gap: tokens.space[2],
    borderWidth: 1,
    borderRadius: tokens.radius.md,
  },
  cardHead: { flexDirection: 'row', alignItems: 'baseline', gap: tokens.space[2] },
  shrink: { flexShrink: 1 },
});
