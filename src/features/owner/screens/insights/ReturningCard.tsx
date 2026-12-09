import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { InsightsReport } from '@/lib/api/types';
import { Button } from '@/ui/Button';
import { useTheme } from '@/ui/theme';
import { chartColors, Donut, otherColor, Panel, ShareLegend } from '../../kit';

/**
 * "Returning guests" as Sales' ring in pieces: the share who came back in the middle, the two
 * groups in the key, and a link to the customer list.
 */
export function ReturningCard({ report: r, style }: { report: InsightsReport; style?: object }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const share = r.repeatGuests.sharePercent;
  const back = chartColors(theme)[0]!;
  const first = otherColor(theme);
  return (
    <Panel title={t('ownerInsights.guests')} style={style}>
      <View style={styles.ring}>
        <Donut
          parts={[
            { value: share, color: back.swatch },
            { value: 100 - share, color: first.swatch },
          ]}
          size={170}
          stroke={22}
          gap={share > 0 && share < 100 ? 6 : 0}
          figure={`${share}%`}
          caption={t('ownerInsights.cameBack')}
          label={t('ownerInsights.cameBackA11y', { percent: share })}
        />
      </View>
      <ShareLegend
        rows={[
          {
            key: 'back',
            label: t('ownerInsights.cameBackRow'),
            value: t('ownerInsights.guestsCount', { count: r.repeatGuests.count }),
            percent: share,
            color: back,
          },
          {
            key: 'first',
            label: t('ownerInsights.firstVisit'),
            value: '',
            percent: 100 - share,
            color: first,
          },
        ]}
      />
      <Button
        label={t('ownerInsights.seeCustomers')}
        tone="secondary"
        onPress={() => router.push('/owner/customers')}
        style={styles.button}
      />
    </Panel>
  );
}

const styles = StyleSheet.create({
  ring: { alignItems: 'center', paddingVertical: 8 },
  button: { minHeight: 44 },
});
