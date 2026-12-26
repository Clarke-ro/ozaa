import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { LayoutGrid } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';

export type CategoryBarItem = {
  id: string;
  label: string;
  count: number;
};

/**
 * Shared horizontal category bar for owner menu grids (Register and Owner Menu):
 * scrollable category chips ("All" + visible menu sections) on the left and an optional compact
 * square Filter button on the right with an active count badge.
 */
export function CategoryBar({
  items,
  value,
  filterCount = 0,
  onChange,
  onOpenFilter,
}: {
  items: CategoryBarItem[];
  value: string;
  filterCount?: number;
  onChange: (id: string) => void;
  onOpenFilter?: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const filterLabel =
    filterCount > 0 ? t('ownerPos.filterOn', { count: filterCount }) : t('ownerPos.filter');

  return (
    <View style={styles.row}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={styles.chips}
        accessibilityRole="radiogroup"
        accessibilityLabel={t('ownerPos.categories')}
      >
        {items.map((item) => {
          const active = item.id === value;
          return (
            <PressableScale
              key={item.id}
              accessibilityRole="radio"
              aria-checked={active}
              accessibilityState={{ checked: active }}
              accessibilityLabel={t('ownerPos.categoryLabel', {
                name: item.label,
                count: item.count,
              })}
              onPress={() => onChange(item.id)}
              style={({ pressed }) => [
                styles.chip,
                {
                  backgroundColor: active
                    ? pressed
                      ? theme.pressed
                      : theme.fill
                    : pressed
                      ? theme.line
                      : theme.wash,
                },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.chipLabel,
                  {
                    color: active ? theme.onFill : theme.text,
                    fontFamily: active ? theme.fonts.strong : theme.fonts.regular,
                  },
                ]}
              >
                {item.label}
              </Text>
            </PressableScale>
          );
        })}
      </ScrollView>

      {onOpenFilter ? (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={filterLabel}
          onPress={onOpenFilter}
          style={({ pressed }) => [
            styles.filterBtn,
            {
              backgroundColor: filterCount > 0 ? theme.tint : pressed ? theme.line : theme.wash,
              borderColor: filterCount > 0 ? theme.fill : 'transparent',
              borderWidth: filterCount > 0 ? 1 : 0,
            },
          ]}
        >
          <LayoutGrid
            size={18}
            color={filterCount > 0 ? theme.badgeInk : theme.muted}
            strokeWidth={2}
          />
          {filterCount > 0 ? (
            <View style={[styles.badge, { backgroundColor: theme.fill }]}>
              <Text
                style={[styles.badgeText, { color: theme.onFill, fontFamily: theme.fonts.strong }]}
              >
                {filterCount}
              </Text>
            </View>
          ) : null}
        </PressableScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
  },
  scroll: { flex: 1, minWidth: 0 },
  chips: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    paddingVertical: 2,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: tokens.owner.controls.radius,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipLabel: { fontSize: 13.5, lineHeight: 18 },
  filterBtn: {
    width: 36,
    height: 36,
    borderRadius: tokens.owner.controls.radius,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 10, lineHeight: 13, fontVariant: ['tabular-nums'] },
});
