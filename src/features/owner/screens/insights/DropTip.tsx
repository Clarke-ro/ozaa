import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Info } from 'lucide-react-native';
import type { InsightsReport } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { cardStyle } from '../../kit';
import { menuDropOff } from './insightsModel';

/**
 * One row under the figures when guests opened the menu but didn't order, with a link to
 * improve the menu. Nothing shows when nobody left.
 */
export function DropTip({ report: r, wide }: { report: InsightsReport; wide: boolean }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const dropped = menuDropOff(r);
  if (dropped <= 0) return null;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push('/owner/menu')}
      style={({ pressed }) => [
        cardStyle(theme),
        styles.tip,
        pressed && { backgroundColor: theme.wash },
      ]}
    >
      <Info size={20} color={theme.ink} />
      {/* Phones stack the link under the sentence, so the sentence keeps the full width. */}
      <View style={[styles.words, !wide && styles.stack]}>
        <Text style={styles.text}>{t('ownerInsights.dropTip', { count: dropped })}</Text>
        <Text style={styles.link}>{t('ownerInsights.improveMenu')}</Text>
      </View>
      <ChevronRight size={18} color={theme.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    minHeight: 60,
    paddingLeft: tokens.owner.controls.cardPadding,
    paddingRight: tokens.space[4],
  },
  words: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  stack: { flexDirection: 'column', alignItems: 'flex-start', gap: 4, paddingVertical: 14 },
  text: { flexGrow: 1, flexShrink: 1, fontSize: 15, lineHeight: 22 },
  link: { fontSize: 15, lineHeight: 20, fontFamily: fontFamily.strong },
});
