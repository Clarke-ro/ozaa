import { Pressable, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react-native';
import { api } from '@/lib/api';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { ownerKeys } from '../../data/keys';
import { agoLabel, Panel } from '../../kit';
import { CATEGORY_ICON } from '../activity/categoryMeta';

const ROWS = 5;

/**
 * "Recent activity" panel on Analytics/Sales: shows the newest entries from the
 * Restaurant Log Book, with View all opening `/owner/activity`.
 */
export function RecentActivity({
  venueId,
  currency,
  openedAt,
  style,
}: {
  venueId: string;
  currency: string;
  openedAt: number;
  style?: object;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const log = useQuery({
    queryKey: [...ownerKeys.activity(venueId), 'recent'],
    queryFn: () => api.ownerListActivityLog(venueId, { limit: ROWS }),
    enabled: Boolean(venueId),
  });
  const rows = log.data?.items ?? [];

  return (
    <Panel
      title={t('ownerSales.activity.title')}
      style={style}
      right={
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push('/owner/activity')}
          style={styles.all}
        >
          <Text style={[styles.allText, { color: theme.ink }]}>{t('ownerSales.activity.all')}</Text>
          <ArrowRight size={16} color={theme.ink} />
        </Pressable>
      }
    >
      {rows.length === 0 ? (
        <Text variant="body" style={{ color: theme.muted }}>
          {t('ownerSales.activity.none')}
        </Text>
      ) : (
        rows.map((entry) => {
          const Icon = CATEGORY_ICON[entry.category];
          return (
            <View key={entry.id} style={styles.row}>
              <View style={[styles.icon, { backgroundColor: theme.tint }]}>
                <Icon size={18} color={theme.ink} />
              </View>
              <View style={styles.text}>
                <Text numberOfLines={1} style={styles.title}>
                  {entry.title}
                </Text>
                <Text style={[styles.when, { color: theme.meta }]}>
                  {`${entry.actor.name ?? t('ownerLog.systemActor')} · ${agoLabel(t, entry.occurredAt, openedAt)}`}
                </Text>
              </View>
              {entry.amountPesewas !== null && entry.amountPesewas !== undefined ? (
                <Text style={[styles.amount, { color: theme.success }]}>
                  {formatMoney(pesewas(entry.amountPesewas), currency)}
                </Text>
              ) : null}
            </View>
          );
        })
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  // 44 px tall to tap, without pushing the title row taller.
  all: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, marginVertical: -12 },
  allText: { fontSize: 14, lineHeight: 20, fontFamily: fontFamily.strong },
  row: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0 },
  title: { fontSize: 14, lineHeight: 20, fontFamily: fontFamily.strong },
  when: { fontSize: 12, lineHeight: 16 },
  amount: { fontSize: 14, lineHeight: 20, fontFamily: fontFamily.strong },
});
