import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Order } from '@/lib/api/types';
import type { StatusTone } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { DeskWait } from '../../chrome/OwnerPage';
import { PageTabs } from '../../chrome/PageTabs';
import { ticketAge } from '../../desk/ops';
import type { KitchenLanes } from '../../kitchen/kitchenLanes';
import { KitchenLane } from './KitchenLane';
import { KitchenTicket } from './KitchenTicket';
import { useKitchen } from './useKitchen';

type LaneId = keyof KitchenLanes<Order>;
const LANES: readonly LaneId[] = ['toCook', 'cooking', 'done'];
// The same colours as the counter's board: new work orange, cooking blue, finished green.
const LANE_TONE: Record<LaneId, StatusTone> = { toCook: 'order', cooking: 'info', done: 'success' };

/**
 * The kitchen display, full screen for a tablet on the pass. The counter accepts orders on
 * Orders; here the cooks tap Start cooking, then Mark ready, and the counter hands it out.
 * Wide screens show the three lanes side by side; phones pick one lane at a time.
 */
export function KitchenScreen() {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { wide } = useOwnerLayout();
  const [picked, setPicked] = useState<LaneId>('toCook');
  const { role, now, venue, orders, lanes, move } = useKitchen();

  const waiting = [...lanes.toCook, ...lanes.cooking];
  const oldest = waiting.reduce(
    (most, o) => Math.max(most, ticketAge(o.createdAt, now).minutes),
    0,
  );
  const clock = new Date(now).toLocaleTimeString(i18n.language, {
    hour: '2-digit',
    minute: '2-digit',
  });
  // Cooks go back to Stock, their other page; everyone else back to where they came from.
  const exit = () =>
    role === 'kitchen'
      ? router.replace('/owner/stock')
      : router.canGoBack()
        ? router.back()
        : router.replace('/owner/orders');

  const lane = (id: LaneId) => {
    const title = t(`ownerKitchen.lanes.${id}`);
    return (
      <KitchenLane
        key={id}
        title={title}
        label={t('ownerKitchen.laneLabel', { lane: title, count: lanes[id].length })}
        count={lanes[id].length}
        tone={LANE_TONE[id]}
        empty={t(`ownerKitchen.empty.${id}`)}
        bare={!wide}
      >
        {lanes[id].map((order) => (
          <KitchenTicket
            key={order.id}
            order={order}
            now={now}
            tint={LANE_TONE[id]}
            next={
              id !== 'done'
                ? move.label(order)
                : move.canUndo(order)
                  ? t('ownerOrders.move.undo')
                  : null
            }
            quiet={id === 'done'}
            busy={move.busy(order)}
            onNext={() => (id === 'done' ? move.undo(order) : move.run(order))}
          />
        ))}
      </KitchenLane>
    );
  };

  return (
    <View
      style={[
        styles.page,
        { backgroundColor: theme.bg, paddingTop: insets.top + tokens.space[4] },
        !wide && styles.pagePhone,
      ]}
    >
      <View style={styles.bar}>
        <View style={styles.flex}>
          <Text accessibilityRole="header" style={styles.title}>
            {t('ownerKitchen.title')}
          </Text>
          <Text style={[styles.sub, { color: theme.muted }]} numberOfLines={1}>
            {[
              wide ? venue.data?.name : null,
              t('ownerKitchen.summary', { count: lanes.toCook.length }),
              waiting.length ? t('ownerKitchen.oldest', { count: oldest }) : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
        {wide ? <Text style={styles.clock}>{clock}</Text> : null}
        <Button
          label={t('ownerKitchen.exit')}
          accessibilityHint={t('ownerKitchen.exitLabel')}
          tone="secondary"
          size="md"
          onPress={exit}
        />
      </View>
      <DeskWait
        loading={orders.isPending}
        error={orders.isError}
        onRetry={() => void orders.refetch()}
      >
        {wide ? (
          <View style={styles.lanes}>{LANES.map(lane)}</View>
        ) : (
          <View style={styles.phone}>
            <PageTabs<LaneId>
              label={t('ownerKitchen.title')}
              value={picked}
              onChange={setPicked}
              tabs={LANES.map((id) => ({
                id,
                label: `${t(`ownerKitchen.tabs.${id}`)} · ${lanes[id].length}`,
              }))}
            />
            {lane(picked)}
          </View>
        )}
      </DeskWait>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    gap: tokens.space[4],
    paddingHorizontal: tokens.space[6],
    paddingBottom: tokens.space[4],
  },
  pagePhone: { paddingHorizontal: tokens.space[4] },
  bar: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[4] },
  flex: { flex: 1, minWidth: 0 },
  title: { fontSize: 28, lineHeight: 34, fontFamily: fontFamily.strong },
  sub: { fontSize: 15, lineHeight: 20 },
  clock: {
    fontSize: 22,
    lineHeight: 28,
    fontFamily: fontFamily.strong,
    fontVariant: ['tabular-nums'],
  },
  lanes: { flex: 1, minHeight: 0, flexDirection: 'row', gap: tokens.space[4] },
  phone: { flex: 1, minHeight: 0, gap: tokens.space[4] },
});
