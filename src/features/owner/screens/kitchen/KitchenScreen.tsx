import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RotateCw } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { IconButton } from '@/ui/IconButton';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { DeskWait } from '../../chrome/OwnerPage';
import { CardGrid, SearchBox } from '../../kit';
import { kitchenGrid, type KitchenFilter } from '../../kitchen/kitchenGrid';
import { KitchenSummary } from './KitchenSummary';
import { KitchenTicket } from './KitchenTicket';
import { useKitchen } from './useKitchen';

// A landscape tablet on the pass fits three tickets across; a portrait one two; a phone one.
const THREE_FROM = 1024;
const TWO_FROM = 640;

/**
 * The kitchen display, full screen for a tablet on the pass: a grid of ticket cards with counts
 * and a search above (Clarke's picture, 8 Dec 2026). The counter accepts orders on Orders; here
 * the cooks tap Start cooking, then Mark ready, and the counter hands it out.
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
  const { role, now, venue, orders, move } = useKitchen();

  const grid = kitchenGrid(orders.data?.items ?? [], now, filter, query);
  const columns = width >= THREE_FROM ? 3 : width >= TWO_FROM ? 2 : 1;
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

  return (
    <View
      style={[
        styles.page,
        { backgroundColor: theme.bg, paddingTop: insets.top + tokens.space[4] },
        !wide && styles.pagePhone,
      ]}
    >
      <View style={styles.bar}>
        <View style={styles.titleRow}>
          <Text accessibilityRole="header" style={styles.title}>
            {t('ownerKitchen.title')}
          </Text>
          <IconButton label={t('ownerKitchen.refresh')} onPress={() => void orders.refetch()}>
            <RotateCw size={18} color={theme.text} />
          </IconButton>
        </View>
        <Text style={[styles.venue, { color: theme.muted }]} numberOfLines={1}>
          {wide ? (venue.data?.name ?? '') : ''}
        </Text>
        {wide ? <Text style={styles.clock}>{clock}</Text> : null}
        <Button
          label={t('ownerKitchen.exit')}
          accessibilityHint={t('ownerKitchen.exitLabel')}
          tone="secondary"
          size="md"
          onPress={exit}
        />
      </View>

      <View style={[styles.tools, !wide && styles.toolsPhone]}>
        <View style={styles.flex}>
          <KitchenSummary counts={grid.counts} value={filter} onChange={setFilter} />
        </View>
        <SearchBox
          value={query}
          onChange={setQuery}
          label={t('ownerKitchen.search')}
          fixed={wide}
        />
      </View>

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
  title: { fontSize: 28, lineHeight: 34, fontFamily: fontFamily.strong },
  venue: { flex: 1, minWidth: 0, fontSize: 15, lineHeight: 20 },
  flex: { flex: 1, minWidth: 0 },
  clock: {
    fontSize: 22,
    lineHeight: 28,
    fontFamily: fontFamily.strong,
    fontVariant: ['tabular-nums'],
  },
  tools: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[4] },
  // Phones: the chips scroll on one line, the search sits under them.
  toolsPhone: { flexDirection: 'column', alignItems: 'stretch', gap: tokens.space[3] },
  list: { paddingBottom: tokens.space[4] },
  empty: { fontSize: 15, lineHeight: 22, textAlign: 'center', paddingVertical: tokens.space[10] },
});
