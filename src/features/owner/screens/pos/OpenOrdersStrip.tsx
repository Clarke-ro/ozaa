import { ScrollView, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import type { Order } from '@/lib/api/types';
import { POLL_MS } from '@/lib/polling';
import { STATUS_TONES, type StatusTone } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { ownerKeys } from '../../data/keys';
import { orderPlace } from '../orders/orderPlace';

type LiveStage = 'received' | 'accepted' | 'preparing' | 'ready';

// The kitchen's stage colours (new orange, cooking blue, ready green), as a small dot only: the
// words stay grey so orange is left for Charge (brand.md; Clarke, 8 Dec 2026).
const STAGE_TONE: Record<LiveStage, StatusTone> = {
  received: 'order',
  accepted: 'order',
  preparing: 'info',
  ready: 'success',
};

/**
 * Today's open orders as one slim line at the top of the register: "#28 · Table 9" and its stage
 * after a coloured dot. Tapping one opens the order. It reads the kitchen display's list (same
 * query key), so the two screens share one request.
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
    <View style={styles.line}>
      <Text variant="caption" numberOfLines={1} style={[styles.label, { color: theme.muted }]}>
        {t('ownerPos.openOrders', { count: items.length })}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {sorted.map((order) => (
          <OpenOrderChip
            key={order.id}
            order={order}
            onOpen={() => router.push(`/owner/orders/${order.id}`)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

function OpenOrderChip({ order, onOpen }: { order: Order; onOpen: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { where } = orderPlace(order, t);
  const stage =
    order.status === 'served' || order.status === 'cancelled' ? null : (order.status as LiveStage);
  const stageWords = stage ? t(`ownerFloor.stage.${stage}`) : '';
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={t('ownerPos.openOrderLabel', { number: order.number, where })}
      accessibilityHint={stageWords}
      onPress={onOpen}
      style={({ pressed }) => [
        styles.chip,
        { borderColor: theme.line, backgroundColor: pressed ? theme.wash : theme.surface },
      ]}
    >
      <Text variant="caption" style={styles.number}>
        #{order.number}
      </Text>
      <Text variant="caption" style={{ color: theme.text }} numberOfLines={1}>
        {where}
      </Text>
      {stage ? (
        <>
          <View
            style={[
              styles.dot,
              { backgroundColor: STATUS_TONES[theme.scheme][STAGE_TONE[stage]].ink },
            ]}
          />
          <Text variant="caption" style={{ color: theme.muted }} numberOfLines={1}>
            {stageWords}
          </Text>
        </>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  // The same quiet label as Categories: small grey capitals.
  label: {
    flexShrink: 0,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  row: { gap: tokens.space[2] },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    height: 36,
    maxWidth: 280,
    paddingHorizontal: tokens.space[3],
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
  },
  number: { fontWeight: '700' },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
