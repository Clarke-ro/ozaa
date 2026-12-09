import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
// Only the register uses this icon: from its own file, so it isn't in every guest's icon bundle.
import SlidersHorizontal from 'lucide-react-native/icons/sliders-horizontal';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';

/** The register's Filter button in the header; a black count shows how many filters are on. */
export function FilterButton({ count, onPress }: { count: number; onPress: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={count > 0 ? t('ownerPos.filterOn', { count }) : t('ownerPos.filter')}
      onPress={onPress}
      style={[
        styles.button,
        { borderColor: count > 0 ? theme.text : theme.line, backgroundColor: theme.surface },
      ]}
    >
      <SlidersHorizontal size={16} color={theme.text} />
      <Text variant="caption" style={styles.label}>
        {t('ownerPos.filter')}
      </Text>
      {count > 0 ? (
        <View style={[styles.count, { backgroundColor: theme.text }]}>
          <Text style={[styles.countText, { color: theme.surface }]}>{count}</Text>
        </View>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  // 40 px, as tall as the header's other buttons and the venue switcher.
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[1] + 2,
    height: 40,
    paddingHorizontal: tokens.space[3],
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
  },
  label: { fontWeight: '600' },
  count: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontSize: 12, lineHeight: 14, fontWeight: '700' },
});
