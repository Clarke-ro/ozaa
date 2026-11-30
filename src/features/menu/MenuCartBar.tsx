import { Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { cartCount, cartEstimate, linesFor, useCart } from '@/features/cart';
import { Text } from '@/ui/Text';
import { SIDE_PANEL_FROM } from '@/ui/SidePanel';
import { useTheme } from '@/ui/theme';

/**
 * "3 View order · GH₵143" at the bottom of the menu. It reads the cart itself so adding a dish
 * re-renders only this bar, not every dish card on a cheap phone (BUILD.md section 11, Lists).
 * On desktop it is a compact button in the bottom-right corner, where the basket panel slides in.
 */
export function MenuCartBar({ slug, currency }: { slug: string; currency: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const wide = useWindowDimensions().width >= SIDE_PANEL_FROM;
  const lines = useCart((state) => linesFor(state, slug));
  const count = cartCount(lines);
  if (count === 0) return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/${slug}/order`)}
      style={({ pressed }) => [
        styles.bar,
        wide && styles.corner,
        { bottom: insets.bottom + BAR_LIFT },
        { backgroundColor: pressed ? theme.pressed : theme.fill },
      ]}
    >
      <Text variant="button" style={{ color: theme.onFill }}>
        {count} {t('menu.viewOrder')}
      </Text>
      <Text variant="button" style={{ color: theme.onFill, fontVariant: ['tabular-nums'] }}>
        {formatMoney(cartEstimate(lines), currency)}
      </Text>
    </Pressable>
  );
}

// Space between the bar and the bottom of the screen (or the home bar on newer phones).
const BAR_LIFT = tokens.space[8];

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 20,
    right: 20,
    height: 52,
    borderRadius: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  corner: { left: 'auto', right: tokens.space[8], width: 340, gap: tokens.space[4] },
});
