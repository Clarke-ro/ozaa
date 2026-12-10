import { StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Armchair, ChefHat, ReceiptText, type LucideIcon } from 'lucide-react-native';
import type { OwnerDashboard } from '@/lib/api/types';
import { useOwnerSession } from '@/features/session';
import { STATUS_TONES } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { useTheme } from '@/ui/theme';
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
 * The top of Today: the authoritative charcoal sales card (2 parts wide on desktop), then three
 * crisp operational stat cards (Orders today, In kitchen, Open tables) with vivid icon badges.
 */
export function StatsRow({ dashboard: d }: { dashboard: OwnerDashboard }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { wide } = useOwnerLayout();
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  const { hero, cards } = todayFigures(d);
  const go = (f: Figure) => (canOpen(role, f.href) ? () => router.push(f.href as Href) : undefined);
  const top = figureText(hero, d.currency, t);
  const line = salesLine(d);
  const note = t(line.key, { amount: top.value, percent: line.percent ?? 0 });
  const delta =
    line.percent !== null && (line.tone === 'up' || line.tone === 'down')
      ? { percent: line.percent, tone: line.tone }
      : undefined;
  const tones = STATUS_TONES[theme.scheme];

  const iconStyle = (key: FigureKey) => {
    if (key === 'ordersToday') return { bg: tones.info.bg, color: tones.info.ink };
    if (key === 'pending') return { bg: tones.order.bg, color: tones.order.ink };
    return { bg: tones.success.bg, color: tones.success.ink };
  };

  const small = cards.map((f) => {
    const text = figureText(f, d.currency, t);
    const look = iconStyle(f.key);
    return (
      <StatCard
        key={f.key}
        label={text.label}
        value={text.value}
        icon={STAT_ICONS[f.key]}
        iconBg={look.bg}
        iconColor={look.color}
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
          note={note}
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
  // Charcoal card takes 2 parts and the three KPI cards take 3, restoring the exact bold ratio.
  heroWide: { flex: 2 },
  smallWide: { flex: 3 },
});
