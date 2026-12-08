import { useTranslation } from 'react-i18next';
import type { SalesReport } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { chartColors, otherColor } from '../../kit';
import { Panel } from './Panel';
import { ShareBar } from './ShareBar';
import { ShareLegend } from './ShareLegend';
import { shares } from './overviewModel';

/**
 * "Online or in person": the period's sales split by how they were paid, as one bar in pieces
 * and the key. Not paid yet is grey, so money still owed stands out by its own row.
 */
export function PaidSplit({ report: r, style }: { report: SalesReport; style?: object }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const colors = chartColors(theme);
  const p = r.payments;
  const parts = [
    {
      key: 'online',
      label: t('ownerSales.paidOnline'),
      pesewas: p.onlinePesewas,
      color: colors[1]!,
    },
    {
      key: 'inPerson',
      label: t('ownerSales.paidInPerson'),
      pesewas: p.inPersonPesewas,
      color: colors[0]!,
    },
    {
      key: 'unpaid',
      label: t('ownerSales.unpaid'),
      pesewas: p.unpaidPesewas,
      color: otherColor(theme),
    },
  ];
  const percents = shares(parts.map((part) => part.pesewas));
  const rows = parts.map((part, i) => ({
    key: part.key,
    label: part.label,
    value: formatMoney(pesewas(part.pesewas), r.currency),
    percent: percents[i] ?? 0,
    color: part.color,
  }));
  return (
    <Panel title={t('ownerSales.paidSplit')} style={style}>
      {r.valuePesewas === 0 ? (
        <Text variant="body" style={{ color: theme.muted }}>
          {t('ownerSales.empty')}
        </Text>
      ) : (
        <>
          <ShareBar rows={rows} />
          <ShareLegend rows={rows} />
        </>
      )}
    </Panel>
  );
}
