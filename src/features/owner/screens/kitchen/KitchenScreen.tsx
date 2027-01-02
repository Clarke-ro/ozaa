import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Layers, RotateCw } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { IconButton } from '@/ui/IconButton';
import { OfflineNote } from '@/ui/OfflineNote';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { DeskWait } from '../../chrome/OwnerPage';
import { CardGrid, SearchBox } from '../../kit';
import { allDayTally } from '../../kitchen/allDayTally';
import { kitchenGrid, type KitchenFilter } from '../../kitchen/kitchenGrid';
import { AllDayBar } from './AllDayBar';
import { KitchenSummary } from './KitchenSummary';
import { KitchenTicket } from './KitchenTicket';
import { useKitchen } from './useKitchen';

// A landscape tablet on the pass fits three tickets across; a portrait one two; a phone one.
const THREE_FROM = 1024;
const TWO_FROM = 640;

/**
 * The kitchen display, full screen for a tablet on the pass: one crisp title ("Kitchen"), live
 * clock and Exit, stage filter chips, a toggleable All-day portion tally, search, and a grid of
 * tickets with tap-to-strike dish lines.
 */
export function KitchenScreen() {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { wide } = useOwnerLayout();
  const [filter, setFilter] = useState<KitchenFilter>('all');
  const [query, setQuery] = useState('');
  const [showAllDay, setShowAllDay] = useState(false);
  const [struck, setStruck] = useState<ReadonlySet<string>>(() => new Set());
  const { role, now, orders, move } = useKitchen();

  const items = orders.data?.items ?? [];
  const grid = kitchenGrid(items, now, filter, query);
  const tally = allDayTally(items, struck);
  const totalToFire = tally.reduce((sum, item) => sum + item.quantity, 0);
  const columns = width >= THREE_FROM ? 3 : width >= TWO_FROM ? 2 : 1;
  const clock = new Date(now).toLocaleTimeString(i18n.language, {
    hour: '2-digit',
    minute: '2-digit',
  });

  const toggleLine = (lineId: string) => {
    setStruck((prev) => {
      const next = new Set(prev);
      if (next.has(lineId)) next.delete(lineId);
      else next.add(lineId);
      return next;
    });
  };

  // Cooks go back to Stock, their other page; everyone else back to where they came from.
  const exit = () =>
    role === 'kitchen'
      ? router.replace('/owner/stock')
      : router.canGoBack()
        ? router.back()
        : router.replace('/owner/orders');

  return (
    <View
      style={[
        styles.page,
        {
          backgroundColor: theme.bg,
          paddingTop: insets.top + tokens.space[4],
          paddingBottom: Math.max(insets.bottom, tokens.space[4]),
        },
        !wide && styles.pagePhone,
      ]}
    >
      <View style={styles.bar}>
        <View style={styles.titleRow}>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: theme.text, fontFamily: theme.fonts.strong }]}
          >
            {t('ownerKitchen.title')}
          </Text>
          <IconButton label={t('ownerKitchen.refresh')} onPress={() => void orders.refetch()}>
            <RotateCw size={18} color={theme.text} />
          </IconButton>
        </View>
        <View style={styles.spacer} />
        {wide ? (
          <Text style={[styles.clock, { color: theme.text, fontFamily: theme.fonts.strong }]}>
            {clock}
          </Text>
        ) : null}
        <Button
          label={t('ownerKitchen.exit')}
          accessibilityHint={t('ownerKitchen.exitLabel')}
          tone="secondary"
          size="md"
          onPress={exit}
        />
      </View>

      <OfflineNote savedAt={orders.dataUpdatedAt} />

      <View style={[styles.tools, !wide && styles.toolsPhone]}>
        <View style={styles.flex}>
          <KitchenSummary counts={grid.counts} value={filter} onChange={setFilter} />
        </View>
        <View style={[styles.rightTools, !wide && styles.rightToolsPhone]}>
          {totalToFire > 0 ? (
            <PressableScale
              accessibilityRole="button"
              aria-pressed={showAllDay}
              accessibilityState={{ selected: showAllDay }}
              accessibilityLabel={t('ownerKitchen.allDay', { count: totalToFire })}
              onPress={() => setShowAllDay((v) => !v)}
              style={[
                styles.allDayBtn,
                {
                  backgroundColor: showAllDay ? theme.text : theme.surface,
                  borderColor: showAllDay ? theme.text : theme.line,
                },
              ]}
            >
              <Layers size={15} color={showAllDay ? theme.surface : theme.muted} strokeWidth={2} />
              <Text
                style={[
                  styles.allDayText,
                  {
                    color: showAllDay ? theme.surface : theme.text,
                    fontFamily: theme.fonts.strong,
                  },
                ]}
              >
                {t('ownerKitchen.allDay', { count: totalToFire })}
              </Text>
            </PressableScale>
          ) : null}
          <SearchBox
            value={query}
            onChange={setQuery}
            label={t('ownerKitchen.search')}
            fixed={wide}
          />
        </View>
      </View>

      {showAllDay ? <AllDayBar items={tally} /> : null}

      <DeskWait
        loading={orders.isPending}
        error={orders.isError}
        onRetry={() => void orders.refetch()}
      >
        {grid.tickets.length === 0 ? (
          <Text style={[styles.empty, { color: theme.meta }]}>
            {query.trim() ? t('ownerKitchen.noMatch') : t(`ownerKitchen.empty.${filter}`)}
          </Text>
        ) : (
          <ScrollView contentContainerStyle={styles.list}>
            <CardGrid columns={columns} gap={tokens.space[4]}>
              {grid.tickets.map((order) => {
                const done = order.status === 'ready';
                return (
                  <KitchenTicket
                    key={order.id}
                    order={order}
                    now={now}
                    action={
                      !done
                        ? move.label(order)
                        : move.canUndo(order)
                          ? t('ownerOrders.move.undo')
                          : null
                    }
                    quiet={done}
                    busy={move.busy(order)}
                    onAction={() => (done ? move.undo(order) : move.run(order))}
                    shared={columns > 1}
                    struckLineIds={struck}
                    onToggleLine={toggleLine}
                  />
                );
              })}
            </CardGrid>
          </ScrollView>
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
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  title: { fontSize: 28, lineHeight: 34 },
  spacer: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  clock: {
    fontSize: 22,
    lineHeight: 28,
    fontVariant: ['tabular-nums'],
  },
  tools: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  toolsPhone: { flexDirection: 'column', alignItems: 'stretch', gap: tokens.space[3] },
  rightTools: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  rightToolsPhone: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  allDayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
    borderCurve: 'continuous',
  },
  allDayText: { fontSize: 13, lineHeight: 18, fontVariant: ['tabular-nums'] },
  list: { paddingBottom: tokens.space[4] },
  empty: { fontSize: 15, lineHeight: 22, textAlign: 'center', paddingVertical: tokens.space[10] },
});
