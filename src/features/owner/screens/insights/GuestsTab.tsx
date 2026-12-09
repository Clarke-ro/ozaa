import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { tokens } from '@/theme/tokens';
import { DeskWait, SkeletonBlock } from '../../chrome/OwnerPage';
import { periodReady, type Period } from '../analytics/period';
import { DropTip } from './DropTip';
import { InsightStats } from './InsightStats';
import { MoodList, TopDishesList } from './InsightLists';
import { ReturningCard } from './ReturningCard';
import { SalesTrend } from './SalesTrend';
import { VisitsCard } from './VisitsCard';
import { insightsQuery } from './insightsQuery';

/**
 * The Guests tab of Analytics (what was the Insights page), in the same layout as Sales: four
 * figure cards (scan to order, then returning guests), the menu tip, when guests come beside
 * returning guests, then most ordered dishes, guest mood and sales, three across.
 */
export function GuestsTab({
  venueId,
  zone,
  openedAt,
  period,
  wide,
}: {
  venueId: string;
  zone: string;
  openedAt: number;
  period: Period;
  wide: boolean;
}) {
  const report = useQuery(insightsQuery(venueId, period, openedAt, zone));
  const r = report.data;
  const cell = wide ? styles.cell : undefined;
  return (
    <DeskWait
      loading={report.isPending && periodReady(period)}
      error={report.isError}
      onRetry={() => void report.refetch()}
      skeleton={<SkeletonBlock height={260} />}
    >
      {r ? (
        <View style={styles.stack}>
          <InsightStats report={r} wide={wide} />
          <DropTip report={r} wide={wide} />
          <View style={[styles.cards, wide && styles.row]}>
            <VisitsCard report={r} style={wide ? styles.twoThirds : undefined} />
            <ReturningCard report={r} style={cell} />
          </View>
          <View style={[styles.cards, wide && styles.row]}>
            <TopDishesList report={r} style={cell} />
            <MoodList report={r} style={cell} />
            <SalesTrend report={r} style={cell} />
          </View>
        </View>
      ) : null}
    </DeskWait>
  );
}

const styles = StyleSheet.create({
  // The same even 24 px between rows of cards as Sales.
  stack: { gap: tokens.space[6] },
  cards: { gap: tokens.space[6] },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  cell: { flex: 1, minWidth: 0 },
  twoThirds: { flex: 2, minWidth: 0 },
});
