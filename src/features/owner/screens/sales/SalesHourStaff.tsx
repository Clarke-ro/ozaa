import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Clock } from 'lucide-react-native';
import type { SalesReport } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { BarChart, BarList, hourLabel } from '../../kit';
import { Panel } from './Panel';

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/**
 * Sales by hour as bars with the busiest hour said in words, beside money taken by each
 * person. Both in the page's white cards (Panel), titles inside.
 */
export function SalesHourStaff({ report: r, wide }: { report: SalesReport; wide: boolean }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const money = (amount: number) => formatMoney(pesewas(amount), r.currency);
  const peak = [...r.byHour].sort((a, b) => b.pesewas - a.pesewas)[0];
  const staff = [...r.byStaff].sort((a, b) => b.pesewas - a.pesewas);
  return (
    <View style={[styles.row, !wide && styles.stack]}>
      <Panel title={t('ownerSales.byHourTitle')} style={wide ? styles.wideHours : undefined}>
        {peak && peak.pesewas > 0 ? (
          <>
            <BarChart
              bars={r.byHour.map((h) => ({ label: hourLabel(h.hour), value: h.pesewas }))}
              format={money}
              summary={t('ownerSales.byHourTitle')}
            />
            <View style={[styles.tip, { borderTopColor: theme.wash }]}>
              <Clock size={18} color={theme.ink} />
              <Text style={styles.tipText}>
                {t('ownerSales.peakTip', { hour: hourLabel(peak.hour) })}
              </Text>
            </View>
          </>
        ) : (
          <Text variant="body" style={{ color: theme.muted }}>
            {t('ownerSales.empty')}
          </Text>
        )}
      </Panel>
      <Panel title={t('ownerSales.byStaffTitle')} style={wide ? styles.wideStaff : undefined}>
        {staff.length === 0 ? (
          <Text variant="body" style={{ color: theme.muted }}>
            {t('ownerSales.noStaff')}
          </Text>
        ) : (
          // Its own View, so the card's gap doesn't open up between the rows.
          <View>
            <BarList
              rows={staff.map((p) => ({
                key: p.staffId,
                label: p.firstName,
                sub: `· ${t(`ownerSettings.roles.${p.role}`)} · ${t('ownerSales.orders', { count: p.orders })}`,
                value: money(p.pesewas),
                share: pct(p.pesewas, r.valuePesewas),
                lead: (
                  <View style={[styles.avatar, { backgroundColor: theme.tint }]}>
                    <Text style={[styles.initials, { color: theme.badgeInk }]}>
                      {p.firstName.slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                ),
              }))}
            />
          </View>
        )}
      </Panel>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch', gap: tokens.space[6] },
  stack: { flexDirection: 'column' },
  wideHours: { flex: 1.3, minWidth: 0 },
  wideStaff: { flex: 1, minWidth: 0 },
  tip: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 12, borderTopWidth: 1 },
  tipText: { flex: 1, fontSize: 15, lineHeight: 22 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { fontSize: 14, lineHeight: 18, fontFamily: fontFamily.strong },
});
