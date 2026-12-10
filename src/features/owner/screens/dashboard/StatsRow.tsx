import { StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Armchair, ChefHat, ReceiptText, type LucideIcon } from 'lucide-react-native';
import type { OwnerDashboard } from '@/lib/api/types';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { useOwnerLayout } from '../../chrome/layout';
import { canOpen } from '../../chrome/nav';
import { salesLine } from '../../desk/dashboardModel';
import { figureText } from './figureText';
import { HeroCard } from './HeroCard';
import { StatCard } from './StatCard';
import { todayFigures, type Figure, type FigureKey } from './todayFigures';

const STAT_ICONS: Partial<Record<FigureKey, LucideIcon>> = {
  ordersToday: ReceiptText,
  pending: ChefHat,
  openTables: Armchair,
};

/**
 * The top KPI band on Overview: the venue-tinted Sales today card, then three live operational
 * cards (Orders today, In kitchen, Open tables). Wide screens place all four in one balanced row;
 * phones give Sales today the full column width and put the three operational cards in one row.
 */
export function StatsRow({ dashboard: d }: { dashboard: OwnerDashboard }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { wide } = useOwnerLayout();
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  const { hero, cards } = todayFigures(d);
  const go = (f: Figure) => (canOpen(role, f.href) ? () => router.push(f.href as Href) : undefined);
  const top = figureText(hero, d.currency, t);
  const line = salesLine(d);
  const delta =
    line.percent !== null && (line.tone === 'up' || line.tone === 'down')
      ? { percent: line.percent, tone: line.tone }
      : undefined;

  const small = cards.map((f) => {
    const text = figureText(f, d.currency, t);
    return (
      <StatCard
        key={f.key}
        label={text.label}
        value={text.value}
        icon={STAT_ICONS[f.key]}
        liveDot={f.key === 'pending' && f.value > 0}
        onPress={go(f)}
        compact={!wide}
      />
    );
  });

  return (
    <View style={wide ? styles.row : styles.stack}>
      <View style={wide ? styles.heroWide : undefined}>
        <HeroCard
          label={top.label}
          value={top.value}
          delta={delta}
          caption={delta ? t('ownerDash.vsYesterday') : undefined}
          link={t('ownerDash.viewSales')}
          onPress={go(hero)}
          compact={!wide}
        />
      </View>
      <View style={[styles.row, wide && styles.smallWide]}>{small}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.owner.controls.listGap },
  row: { flexDirection: 'row', gap: tokens.owner.controls.listGap },
  heroWide: { flex: 1.85 },
  smallWide: { flex: 3 },
});
