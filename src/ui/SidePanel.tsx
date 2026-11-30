import type { ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/ui/theme';

/** From this width the guest's checkout pages slide in from the right instead of filling the page. */
export const SIDE_PANEL_FROM = 900;
const PANEL_WIDTH = 480;

/**
 * The guest's basket, payment and order status on desktop (Clarke, 30 Nov 2026): a panel on the
 * right over the dimmed menu, so a wide screen isn't one stretched column. Tapping the dimmed
 * menu closes it. On phones the page is shown as it is, full screen.
 */
export function SidePanel({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const { width } = useWindowDimensions();
  const { t } = useTranslation();
  const theme = useTheme();
  if (width < SIDE_PANEL_FROM) return <>{children}</>;
  return (
    <View style={styles.fill}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.close')}
        onPress={onClose}
        style={[StyleSheet.absoluteFill, { backgroundColor: theme.scrim }]}
      />
      <View
        accessibilityViewIsModal
        style={[styles.panel, { width: PANEL_WIDTH, backgroundColor: theme.white }]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end' },
  panel: { height: '100%', boxShadow: '-12px 0 40px rgba(17, 17, 17, 0.18)', overflow: 'hidden' },
});
