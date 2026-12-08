import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { InsightsReport } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { StatCard } from '../../kit';
import { funnelSteps } from './insightsModel';

/**
 * The four figures at the top of Insights, in Sales' white cards: scans, menu opened and orders
 * (the steps from scan to order, each with its share of the step before), then returning guests.
 * The report has no period before, so there is no change pill.
 */
export function InsightStats({ report: r, wide }: { report: InsightsReport; wide: boolean }) {
  const { t, i18n } = useTranslation();
  const n = (v: number) => v.toLocaleString(i18n.language);
  const steps = funnelSteps(r);
  const cards = [
    ...steps.map((step, i) => (
      <StatCard
        key={step.key}
        label={t(`ownerInsights.step.${step.key}`)}
        value={n(step.count)}
        note={
          i === 0
            ? t('ownerInsights.scanNote')
            : t(`ownerInsights.ofPrevious.${i === 1 ? 'scans' : 'views'}`, {
                percent: step.ofPrevious ?? 0,
              })
        }
        change={null}
        small={!wide}
      />
    )),
    <StatCard
      key="returning"
      label={t('ownerInsights.guests')}
      value={`${r.repeatGuests.sharePercent}%`}
      note={t('ownerInsights.returning', { count: r.repeatGuests.count })}
      change={null}
      small={!wide}
    />,
  ];
  if (wide) return <View style={styles.row}>{cards}</View>;
  return (
    <View style={styles.stack}>
      <View style={styles.row}>{cards.slice(0, 2)}</View>
      <View style={styles.row}>{cards.slice(2)}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: tokens.owner.controls.listGap + 6 },
  stack: { gap: tokens.owner.controls.listGap + 6 },
});
