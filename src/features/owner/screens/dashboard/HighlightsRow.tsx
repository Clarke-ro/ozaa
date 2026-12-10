import { StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ChevronRight, ScanLine, Star } from 'lucide-react-native';
import type { OwnerDashboard } from '@/lib/api/types';
import { useOwnerSession } from '@/features/session';
import { STAR_GOLD, STATUS_TONES } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { canOpen } from '../../chrome/nav';
import { cardStyle } from '../../kit/cardStyle';

const c = tokens.owner.controls;
const tScale = tokens.owner.type;
const STARS = [1, 2, 3, 4, 5] as const;

/**
 * Vivid two-card summary band matching the top KPI row's scale and authority: Guest rating (bold
 * score + 5 gold stars + tinted star badge) beside Menu scans (bold count + warm tinted scan icon
 * badge). Both read straight from OwnerDashboard with no extra request.
 */
export function HighlightsRow({ dashboard: d }: { dashboard: OwnerDashboard }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  const tones = STATUS_TONES[theme.scheme];

  const hasRatings = d.ratingCount > 0 && d.ratingAverage != null;
  const filledStars = hasRatings ? Math.round(d.ratingAverage ?? 0) : 0;
  const ratingScore = hasRatings ? (d.ratingAverage ?? 0).toFixed(1) : '—';
  const ratingCaption = hasRatings
    ? t('ownerDash.ratingOf', { count: d.ratingCount })
    : t('ownerDash.highlights.noRatings');

  const openReviews = canOpen(role, '/owner/reviews')
    ? () => router.push('/owner/reviews' as Href)
    : undefined;
  const openInsights = canOpen(role, '/owner/insights')
    ? () => router.push('/owner/insights' as Href)
    : undefined;

  return (
    <View style={styles.row}>
      <HighlightCard
        label={t('ownerDash.highlights.rating')}
        caption={ratingCaption}
        accessibilityLabel={`${t('ownerDash.highlights.rating')} ${ratingScore}, ${ratingCaption}`}
        icon={
          <View style={[styles.iconTile, { backgroundColor: tones.bill.bg }]}>
            <Star size={16} color={tones.bill.ink} fill={STAR_GOLD} strokeWidth={1.8} />
          </View>
        }
        onPress={openReviews}
      >
        <View style={styles.ratingValueRow}>
          <Text style={[styles.value, { color: theme.text, fontFamily: theme.fonts.strong }]}>
            {ratingScore}
          </Text>
          <View style={styles.stars} accessible={false}>
            {STARS.map((n) => {
              const on = n <= filledStars;
              return (
                <Star
                  key={n}
                  size={18}
                  color={on ? STAR_GOLD : theme.line}
                  fill={on ? STAR_GOLD : 'transparent'}
                  strokeWidth={2}
                />
              );
            })}
          </View>
        </View>
      </HighlightCard>

      <HighlightCard
        label={t('ownerDash.highlights.scans')}
        caption={t('ownerDash.highlights.today')}
        accessibilityLabel={`${t('ownerDash.highlights.scans')} ${d.visitorsToday}, ${t('ownerDash.highlights.today')}`}
        icon={
          <View style={[styles.iconTile, { backgroundColor: theme.tint }]}>
            <ScanLine size={16} color={theme.badgeInk} strokeWidth={2.2} />
          </View>
        }
        onPress={openInsights}
      >
        <Text style={[styles.value, { color: theme.text, fontFamily: theme.fonts.strong }]}>
          {String(d.visitorsToday)}
        </Text>
      </HighlightCard>
    </View>
  );
}

function HighlightCard({
  label,
  caption,
  icon,
  accessibilityLabel,
  onPress,
  children,
}: {
  label: string;
  caption: string;
  icon: React.ReactNode;
  accessibilityLabel: string;
  onPress?: () => void;
  children: React.ReactNode;
}) {
  const theme = useTheme();
  const body = (
    <>
      <View style={styles.top}>
        <View style={styles.headLeft}>
          {icon}
          <Text
            style={[styles.label, { color: theme.muted, fontFamily: theme.fonts.strong }]}
            numberOfLines={1}
          >
            {label}
          </Text>
        </View>
        {onPress ? <ChevronRight size={18} color={theme.meta} strokeWidth={2} /> : null}
      </View>
      {children}
      <Text variant="caption" style={[styles.caption, { color: theme.meta }]} numberOfLines={1}>
        {caption}
      </Text>
    </>
  );

  const look = [cardStyle(theme), styles.card];
  if (!onPress) {
    return (
      <View style={look} accessible accessibilityLabel={accessibilityLabel}>
        {body}
      </View>
    );
  }
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [look, pressed && { backgroundColor: theme.wash }]}
    >
      {body}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: c.listGap,
  },
  card: {
    flex: 1,
    minWidth: 0,
    minHeight: c.statMinHeight,
    paddingVertical: c.statPadding,
    paddingHorizontal: c.cardPadding,
    gap: c.statGap,
    justifyContent: 'space-between',
  },
  top: {
    minHeight: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
  },
  headLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
  },
  iconTile: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: tScale.body.size, lineHeight: 20 },
  ratingValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  stars: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  value: {
    fontSize: tScale.hero.size,
    lineHeight: tScale.hero.line,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
  },
  caption: { fontSize: 13, lineHeight: 18 },
});
