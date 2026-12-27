import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Cake, UtensilsCrossed, type LucideIcon } from 'lucide-react-native';
// Icons only the Owner Menu uses come from their own files, so they load with this screen and
// not in the icon bundle every guest downloads (e2e/js-budget.spec.ts).
import Coffee from 'lucide-react-native/icons/coffee';
import CupSoda from 'lucide-react-native/icons/cup-soda';
import Drumstick from 'lucide-react-native/icons/drumstick';
import EggFried from 'lucide-react-native/icons/egg-fried';
import Fish from 'lucide-react-native/icons/fish';
import LayoutGrid from 'lucide-react-native/icons/layout-grid';
import Salad from 'lucide-react-native/icons/salad';
import Soup from 'lucide-react-native/icons/soup';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import type { CategoryIcon } from '../pos/categoryIcon';

export type RailCategory = { id: string; label: string; count: number; icon: CategoryIcon };

const ICONS: Record<CategoryIcon, LucideIcon> = {
  all: LayoutGrid,
  food: UtensilsCrossed,
  drink: CupSoda,
  hot: Coffee,
  soup: Soup,
  side: Salad,
  grill: Drumstick,
  fish: Fish,
  dessert: Cake,
  breakfast: EggFried,
};

/**
 * Compact category chips for the Owner Menu page: crisp 8 px corners, 14 px Lucide icon,
 * label, and subtle dish count pill. No "Categories" heading above it so the dish grid starts high.
 */
export function CategoryRail({
  items,
  value,
  onChange,
}: {
  items: readonly RailCategory[];
  value: string;
  onChange: (id: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="radiogroup"
      accessibilityLabel={t('ownerPos.sections')}
      contentContainerStyle={styles.row}
    >
      {items.map((item) => (
        <CategoryChip
          key={item.id}
          item={item}
          active={item.id === value}
          onPress={() => onChange(item.id)}
        />
      ))}
    </ScrollView>
  );
}

function CategoryChip({
  item,
  active,
  onPress,
}: {
  item: RailCategory;
  active: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const Icon = ICONS[item.icon];
  const ink = active ? theme.surface : theme.text;
  // Subtle active count pill contrast in both light (#111 chip) and dark (#EDEDEF chip) schemes.
  const countBg = active
    ? theme.scheme === 'dark'
      ? 'rgba(0,0,0,0.14)'
      : 'rgba(255,255,255,0.18)'
    : theme.wash;
  const countInk = active ? theme.surface : theme.muted;

  return (
    <PressableScale
      accessibilityRole="radio"
      aria-checked={active}
      accessibilityState={{ checked: active }}
      accessibilityLabel={t('ownerPos.categoryLabel', { name: item.label, count: item.count })}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: active ? theme.text : theme.surface,
          borderColor: active ? theme.text : theme.line,
        },
        pressed && !active && { backgroundColor: theme.wash },
      ]}
    >
      <Icon size={14} color={ink} strokeWidth={2} />
      <Text
        style={[
          styles.label,
          { color: ink, fontFamily: active ? theme.fonts.strong : theme.fonts.regular },
        ]}
        numberOfLines={1}
      >
        {item.label}
      </Text>
      <View style={[styles.count, { backgroundColor: countBg }]}>
        <Text style={[styles.countText, { color: countInk, fontFamily: theme.fonts.strong }]}>
          {item.count}
        </Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    paddingVertical: 2,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: tokens.owner.controls.radius,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  label: {
    fontSize: 13,
    lineHeight: 18,
  },
  count: {
    minWidth: 20,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    fontSize: 11,
    lineHeight: 14,
    fontVariant: ['tabular-nums'],
  },
});
