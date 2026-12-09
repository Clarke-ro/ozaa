import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Clock } from 'lucide-react-native';
import type { InsightsReport } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { ColumnChart, hourLabel, Panel } from '../../kit';

/**
 * "When guests come": visits for each hour of the day, in Sales' column chart, with the busiest
 * hour picked at first and said in words under it.
 */
export function VisitsCard({ report: r, style }: { report: InsightsReport; style?: object }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { wide } = useOwnerLayout();
  const hours = r.visitsByHour ?? [];
  const busiest = hours.reduce(
    (best, h, i) => (h.visits > (hours[best]?.visits ?? 0) ? i : best),
    0,
  );
  const [picked, setPicked] = useState<number | null>(null);
  const top = hours[busiest];
  return (
    <Panel title={t('ownerInsights.whenGuestsCome')} style={style}>
      {hours.length === 0 ? (
        <Text variant="body" style={{ color: theme.muted }}>
          {t('ownerInsights.noVisits')}
        </Text>
      ) : (
        <>
          <ColumnChart
            // Phones have room for the hour alone ("19"), not "19:00".
            bars={hours.map((h) => ({
              label: wide ? hourLabel(h.hour) : String(h.hour),
              value: h.visits,
            }))}
            picked={picked ?? busiest}
            onPick={setPicked}
            format={(v) => t('ownerInsights.visits', { count: v })}
            axis={(v) => String(Math.round(v))}
            summary={t('ownerInsights.whenGuestsCome')}
          />
          {top && top.visits > 0 ? (
            <View style={[styles.tip, { borderTopColor: theme.wash }]}>
              <Clock size={18} color={theme.ink} />
              <Text style={styles.tipText}>
                {t('ownerInsights.busiestTip', { hour: hourLabel(top.hour) })}
              </Text>
            </View>
          ) : null}
        </>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  tip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: tokens.space[4],
    borderTopWidth: 1,
  },
  tipText: { flex: 1, fontSize: 15, lineHeight: 22 },
});
