import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Bell, Users } from 'lucide-react-native';
import { PLAN_FREE_CHAIR, PLAN_TONES, STATUS_TONES } from '@/theme/palette';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { chairsFor, tableShape, type ChairSide } from './chairLayout';
import { Chairs } from './Chairs';
import type { NeedsYou, RoomLook } from './roomLook';

// Table sizes from the picture: a square for 2 to 4, a long table for 5 or more.
const SQUARE = 72;
const WIDE = 160;

/**
 * One table on the plan, as in Clarke's picture: a rounded block in its status colour with its
 * name and how many people are there, chairs around it, and a small badge when a guest is calling
 * or waiting for the bill. Tapping it opens the table's bill.
 */
export function PlanTable({
  name,
  seats,
  people,
  look,
  need,
  selected,
  onPress,
}: {
  name: string;
  seats: number;
  people: number;
  look: RoomLook;
  need: NeedsYou | null;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const tone = PLAN_TONES[theme.scheme][look];
  const free = PLAN_FREE_CHAIR[theme.scheme];
  const chairs = chairsFor(seats);
  // Chairs fill in their own order (chairsFor), so count the taken ones side by side.
  const taken: Record<ChairSide, number> = { top: 0, bottom: 0, left: 0, right: 0 };
  const count: Record<ChairSide, number> = { top: 0, bottom: 0, left: 0, right: 0 };
  chairs.forEach((chair, index) => {
    count[chair.side] += 1;
    if (index < people) taken[chair.side] += 1;
  });
  const side = (where: ChairSide) => (
    <Chairs
      side={where}
      count={count[where]}
      taken={taken[where]}
      colour={tone.chair}
      freeColour={free}
    />
  );
  const badge = need ? STATUS_TONES[theme.scheme][need === 'calling' ? 'alert' : 'bill'] : null;
  const label = [
    name,
    t(`ownerFloor.plan.look.${look}`),
    need ? t(`ownerFloor.plan.need.${need}`) : null,
    t('ownerFloor.plan.people', { count: people }),
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-selected={selected}
      onPress={onPress}
      style={({ pressed, hovered }) => [styles.wrap, (pressed || hovered) && { opacity: 0.75 }]}
    >
      {side('top')}
      <View style={styles.middle}>
        {side('left')}
        <View
          style={[
            styles.table,
            { width: tableShape(seats) === 'wide' ? WIDE : SQUARE, backgroundColor: tone.fill },
            selected && { borderColor: theme.text, borderWidth: 2 },
          ]}
        >
          <Text style={[styles.name, { color: tone.ink }]} numberOfLines={1}>
            {name}
          </Text>
          <View style={styles.people}>
            <Users size={12} color={tone.ink} strokeWidth={2} />
            <Text style={[styles.count, { color: tone.ink }]}>{people}</Text>
          </View>
          {badge ? (
            <View style={[styles.badge, { backgroundColor: badge.bg, borderColor: badge.line }]}>
              <Bell size={11} color={badge.ink} strokeWidth={2.25} />
            </View>
          ) : null}
        </View>
        {side('right')}
      </View>
      {side('bottom')}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 6, padding: 4 },
  middle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  table: {
    height: SQUARE,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 6,
  },
  name: { fontSize: 13, lineHeight: 18, fontFamily: fontFamily.strong },
  people: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  count: { fontSize: 13, lineHeight: 18, fontVariant: ['tabular-nums'] },
  badge: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
