import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Clock from 'lucide-react-native/icons/clock';
import MapPin from 'lucide-react-native/icons/map-pin';
import Timer from 'lucide-react-native/icons/timer';
import Utensils from 'lucide-react-native/icons/utensils';
import type { VenuePublic } from '@/lib/api/types';
import { onlineOrderingOf } from '@/lib/onlineOrdering';
import { hoursBox, todayHours } from '@/lib/time';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import type { TemplateMetaStyle } from './menuPreset';

/**
 * Three-column venue info strip used by all four menu templates:
 * - Col 1: Hours (open status & today's clock range)
 * - Col 2: Location
 * - Col 3: Table <code> on the Table Menu channel, or Prep time on the Website Menu channel.
 *
 * `inline` sits between hairline rules (Photo Grid, Clean List, Classic Sheet).
 * `boxed` draws three bordered vertical cells (Signature Card).
 */
export function MenuMetaStrip({
  venue,
  variant,
  tableCode = null,
  compact = false,
  now = new Date(),
}: {
  venue: VenuePublic;
  variant: TemplateMetaStyle;
  tableCode?: string | null;
  compact?: boolean;
  now?: Date;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const hours = hoursBox(venue.hours, now);
  const clockRange = todayHours(venue.hours, now);
  const prep = onlineOrderingOf(venue.onlineOrdering).pickup.prepMinutes;
  const iconSize = compact ? 11 : 13;

  const cells = [
    {
      key: 'hours',
      Icon: Clock,
      title: hours.title,
      value: hours.detail ?? clockRange,
      titleColor: theme.text,
    },
    {
      key: 'location',
      Icon: MapPin,
      title: t('menu.metaLocation'),
      value: venue.location.label || t('menu.metaLocationFallback'),
      titleColor: theme.text,
    },
    tableCode
      ? {
          key: 'table',
          Icon: Utensils,
          title: t('menu.metaTable'),
          value: t('home.table', { code: tableCode }),
          titleColor: theme.text,
        }
      : {
          key: 'prep',
          Icon: Timer,
          title: t('menu.metaPrepTime'),
          value: t('menu.metaPrepMins', { minutes: prep }),
          titleColor: theme.text,
        },
  ];

  if (variant === 'boxed') {
    return (
      <View style={[styles.boxed, { borderColor: theme.line, backgroundColor: theme.surface }]}>
        {cells.map((cell, index) => (
          <View
            key={cell.key}
            style={[
              styles.boxedCell,
              compact && styles.boxedCellCompact,
              index > 0 && {
                borderLeftWidth: StyleSheet.hairlineWidth,
                borderLeftColor: theme.line,
              },
            ]}
          >
            <cell.Icon size={iconSize} color={theme.ink} strokeWidth={2} />
            <Text
              variant="caption"
              numberOfLines={1}
              style={[
                styles.title,
                compact && styles.compactText,
                { color: cell.titleColor, fontFamily: theme.fonts.strong },
              ]}
            >
              {cell.title}
            </Text>
            <Text
              variant="caption"
              numberOfLines={1}
              style={[styles.value, compact && styles.compactSub, { color: theme.muted }]}
            >
              {cell.value}
            </Text>
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={[styles.inline, compact && styles.inlineCompact, { borderColor: theme.line }]}>
      {cells.map((cell) => (
        <View key={cell.key} style={styles.inlineCell}>
          <View style={styles.iconPad}>
            <cell.Icon size={iconSize} color={theme.ink} strokeWidth={2} />
          </View>
          <View style={styles.inlineCopy}>
            <Text
              variant="caption"
              numberOfLines={1}
              style={[
                styles.title,
                compact && styles.compactText,
                { color: cell.titleColor, fontFamily: theme.fonts.strong },
              ]}
            >
              {cell.title}
            </Text>
            <Text
              variant="caption"
              numberOfLines={1}
              style={[styles.value, compact && styles.compactSub, { color: theme.muted }]}
            >
              {cell.value}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  inline: {
    flexDirection: 'row',
    gap: tokens.space[2],
    paddingVertical: tokens.space[2] + 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  inlineCompact: { paddingVertical: 6, gap: 4 },
  inlineCell: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'flex-start', gap: 5 },
  iconPad: { marginTop: 2 },
  inlineCopy: { flex: 1, minWidth: 0 },
  boxed: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 12,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  boxedCell: {
    flex: 1,
    minWidth: 0,
    paddingVertical: tokens.space[2] + 2,
    paddingHorizontal: tokens.space[2],
    alignItems: 'center',
    gap: 2,
  },
  boxedCellCompact: { paddingVertical: 6, paddingHorizontal: 4 },
  title: { fontSize: 12, lineHeight: 16 },
  value: { fontSize: 11, lineHeight: 15 },
  compactText: { fontSize: 10, lineHeight: 13 },
  compactSub: { fontSize: 9, lineHeight: 12 },
});
