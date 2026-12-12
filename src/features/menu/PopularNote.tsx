import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Star } from 'lucide-react-native';
import type { MenuItem } from '@/lib/api/types';
import { STAR_GOLD } from '@/theme/palette';
import { Text } from '@/ui/Text';
import { guestFont, useTheme } from '@/ui/theme';

/** A star and "Popular" above the dish's name, as in the dish cards' top corner. */
export function PopularNote({ item, center = false }: { item: MenuItem; center?: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  if (!item.badges.includes('popular')) return null;
  return (
    <View style={[styles.row, center && styles.center]}>
      <Star size={14} color={STAR_GOLD} fill={STAR_GOLD} />
      <Text variant="caption" style={[styles.label, { color: theme.text }]}>
        {t('menu.popular')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  center: { justifyContent: 'center' },
  label: { fontFamily: guestFont.strong },
});
