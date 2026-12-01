import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { STATUS_TONES, type StatusTone } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { CardGrid } from '../../kit';
import type { FloorGroup } from './floorGroups';

const BAND_TONE: Record<FloorGroup, StatusTone> = {
  attention: 'alert',
  eating: 'info',
  free: 'success',
};

/**
 * One band of the room: its name with a count in the band's colour, then the tables, all on one
 * grey panel like the Orders lanes, so each band reads as one group (Clarke, 1 Dec 2026).
 */
export function FloorBand({
  group,
  count,
  columns,
  children,
}: {
  group: FloorGroup;
  count: number;
  columns: number;
  children: ReactNode;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const tone = STATUS_TONES[theme.scheme][BAND_TONE[group]];
  return (
    <View style={[styles.band, { backgroundColor: theme.wash, borderColor: theme.line }]}>
      <View style={styles.head}>
        <Text
          accessibilityRole="header"
          accessibilityLabel={`${t(`ownerFloor.group.${group}`)}, ${t('ownerFloor.tables', { count })}`}
          style={styles.title}
        >
          {t(`ownerFloor.group.${group}`)}
        </Text>
        <View style={[styles.count, { backgroundColor: tone.bg }]}>
          <Text style={[styles.countText, { color: tone.ink }]}>{count}</Text>
        </View>
      </View>
      <CardGrid columns={columns} gap={tokens.owner.controls.listGap}>
        {children}
      </CardGrid>
    </View>
  );
}

const styles = StyleSheet.create({
  band: {
    gap: tokens.space[3],
    padding: tokens.space[3],
    borderWidth: 1,
    borderRadius: tokens.owner.controls.cardRadius,
    borderCurve: 'continuous',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: tokens.touchTarget,
    paddingHorizontal: tokens.space[2],
  },
  title: {
    fontSize: tokens.owner.type.title.size,
    lineHeight: tokens.owner.type.title.line,
    fontFamily: fontFamily.strong,
  },
  count: {
    minWidth: 28,
    height: 24,
    paddingHorizontal: 9,
    borderRadius: tokens.radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontSize: 13, lineHeight: 18, fontFamily: fontFamily.strong },
});
