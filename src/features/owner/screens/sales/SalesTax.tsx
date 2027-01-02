import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Receipt } from 'lucide-react-native';
import { useOwnerSession } from '@/features/session';
import type { SalesReport } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { BarList, Panel } from '../../kit';

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/**
 * E-VAT in the page's white card: the totals once tax is set up; before that, one row saying
 * how to turn it on.
 */
export function SalesTax({ report: r }: { report: SalesReport }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const role = useOwnerSession((state) => state.role);
  const money = (amount: number) => formatMoney(pesewas(amount), r.currency);
  return (
    <Panel title={t('ownerSales.taxTitle')}>
      {r.tax ? (
        <View>
          <BarList
            rows={[
              {
                key: 'vat',
                label: 'VAT',
                value: money(r.tax.vatPesewas),
                share: pct(r.tax.vatPesewas, r.tax.totalPesewas),
              },
              {
                key: 'nhil',
                label: 'NHIL',
                value: money(r.tax.nhilPesewas),
                share: pct(r.tax.nhilPesewas, r.tax.totalPesewas),
              },
              {
                key: 'getfund',
                label: 'GETFund',
                value: money(r.tax.getfundPesewas),
                share: pct(r.tax.getfundPesewas, r.tax.totalPesewas),
              },
            ]}
          />
        </View>
      ) : (
        <View style={styles.taxRow}>
          <Receipt size={22} color={theme.text} />
          <View style={styles.taxWords}>
            <Text style={styles.taxTitle}>{t('ownerSales.taxOffTitle')}</Text>
            <Text style={[styles.taxSub, { color: theme.meta }]}>{t('ownerSales.taxOffBody')}</Text>
          </View>
          {role === 'owner' ? (
            <Button
              label={t('ownerSales.taxSetUp')}
              tone="secondary"
              onPress={() => router.push('/owner/business')}
              style={styles.short}
            />
          ) : null}
        </View>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  taxRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: tokens.space[4] },
  taxWords: { flexGrow: 1, flexBasis: 260, minWidth: 0, gap: 2 },
  taxTitle: { fontSize: 16, lineHeight: 22, fontFamily: fontFamily.strong },
  taxSub: { fontSize: 14, lineHeight: 20 },
  short: { minHeight: 44 },
});
