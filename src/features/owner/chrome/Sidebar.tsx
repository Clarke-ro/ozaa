import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { useOwnerSession } from '@/features/session';
import { NavRow } from './NavRow';
import { SidebarFooter } from './SidebarFooter';
import { isCurrent, isSettingsPage, settingsHome, sidebarGroups } from './nav';
import { useNavCounts } from './useNavCounts';
import { useOwnerPrefs } from '../data/ownerPrefs';

/**
 * Wide screens only (sidebar draft B, Clarke, 1 Dec 2026). It sits straight on the warm grey shell,
 * with no edge, beside the page's rounded sheet, so the two read as one. The daily pages come in
 * groups (Main, Service, Growth, Guests), then one Settings row for the venue and account pages.
 * The open page sits on a white pill. Folds to an icon rail (counts become dots), and remembers
 * that choice. The card at the foot carries the Cravins mark, who is signed in and the plan, and
 * opens their profile and settings, where Help and sign out live.
 */
export function Sidebar() {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  const path = usePathname();
  const counts = useNavCounts();
  const collapsed = useOwnerPrefs((state) => state.sidebarCollapsed);
  const setCollapsed = useOwnerPrefs((state) => state.setSidebarCollapsed);
  const Toggle = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <View
      style={[
        styles.side,
        {
          width: collapsed ? tokens.owner.rail : tokens.owner.sidebar,
          paddingTop: insets.top + tokens.space[3],
        },
      ]}
    >
      <View style={[styles.head, collapsed && styles.headRail]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={collapsed ? t('ownerChrome.expand') : t('ownerChrome.collapse')}
          aria-expanded={!collapsed}
          onPress={() => setCollapsed(!collapsed)}
          style={({ pressed }) => [styles.toggle, pressed && { backgroundColor: theme.wash }]}
        >
          <Toggle size={20} color={theme.muted} />
        </Pressable>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
        {sidebarGroups(role).map(({ group, items }, index) => (
          <View
            key={group}
            // Canvas: open, groups are split by their names alone; folded, by a thin line.
            style={[
              styles.group,
              collapsed && index > 0 && [styles.ruled, { borderTopColor: theme.line }],
            ]}
          >
            {/* The main group needs no label; the groups after it are named. Folded, the line between groups is enough. */}
            {collapsed || group === 'main' ? null : (
              <Text
                variant="caption"
                accessibilityRole="header"
                // grey600, not grey500: the shell is darker than a card, so the lighter grey fails 4.5:1.
                style={[styles.groupLabel, { color: theme.muted }]}
              >
                {t(`owner.navGroups.${group}`).toUpperCase()}
              </Text>
            )}
            {items.map((item) => (
              <NavRow
                key={item.id}
                id={item.id}
                href={item.href}
                current={isCurrent(path, item.href)}
                label={t(`owner.${item.id}`)}
                iconOnly={collapsed}
                count={counts[item.id]}
              />
            ))}
          </View>
        ))}
        {/* The venue and account pages live inside Settings, behind one row (Clarke, 30 Nov 2026). */}
        <View style={[styles.group, styles.settings]}>
          <NavRow
            id="settings"
            href={settingsHome(role)}
            current={isSettingsPage(path)}
            label={t('owner.settings')}
            iconOnly={collapsed}
          />
        </View>
      </ScrollView>

      <SidebarFooter collapsed={collapsed} />
    </View>
  );
}

const styles = StyleSheet.create({
  side: { flexGrow: 0, paddingHorizontal: tokens.space[3], gap: tokens.space[1] },
  // The fold button alone at the top, on the right; the brand lives in the card at the foot.
  head: { flexDirection: 'row', justifyContent: 'flex-end' },
  headRail: { justifyContent: 'center' },
  toggle: {
    minWidth: tokens.touchTarget,
    minHeight: tokens.touchTarget,
    borderRadius: tokens.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { flex: 1 },
  list: { paddingTop: tokens.space[2], paddingBottom: tokens.space[4] },
  group: { gap: 2 },
  ruled: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: tokens.space[4] },
  settings: { marginTop: tokens.space[4] },
  groupLabel: {
    fontFamily: fontFamily.strong,
    fontSize: tokens.owner.type.caps.size,
    lineHeight: tokens.owner.type.caps.line,
    letterSpacing: tokens.owner.type.caps.letterSpacing,
    // Canvas: 16 px above a group name, 10 px in from the edge, 4 px under it.
    paddingTop: tokens.space[4],
    paddingHorizontal: 10,
    paddingBottom: 4,
  },
});
