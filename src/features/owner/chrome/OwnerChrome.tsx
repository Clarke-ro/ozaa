import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect, usePathname, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';
import { Lock } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tokens } from '@/theme/tokens';
import { useTheme } from '@/ui/theme';
import { useOwnerSession } from '@/features/session';
import { EmptyCard, ToastHost } from '../kit';
import { useArrivalChime } from '../data/useArrivalChime';
import { SHELL, useOwnerLayout } from './layout';
import { NavRow, useGoTo } from './NavRow';
import { SetupPill } from './SetupPill';
import { SettingsSidebar } from './SettingsSidebar';
import { Sidebar } from './Sidebar';
import {
  canOpen,
  homeHrefForRole,
  isCurrent,
  isDisabledNavPath,
  isFocused,
  shouldShowSettingsSidebar,
  tabsFor,
} from './nav';
import { useNavCounts } from './useNavCounts';

/** Wide screens get the sidebar; phones and small tablets get a tab bar so the page keeps its width. */
export function OwnerChrome({ children }: { children: ReactNode }) {
  const { wide } = useOwnerLayout();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  const path = usePathname();
  useArrivalChime();
  // Setup stands alone: no sidebar or tab bar to wander off into halfway through.
  const focused = isFocused(path);
  // Toasts sit above the tab bar, or above Setup's own button bar, which is about as tall.
  const tabBarSpace =
    wide && !focused
      ? tokens.space[6]
      : tokens.owner.tabBar + Math.max(insets.bottom, tokens.space[2]) + tokens.space[3];

  const sheet = wide && !focused;
  const showSettingsRail = sheet && shouldShowSettingsSidebar(role, path);
  if (isDisabledNavPath(path)) return <Redirect href={homeHrefForRole(role) as Href} />;
  const content = canOpen(role, path) ? children : <Blocked />;
  return (
    <View
      style={[
        styles.shell,
        {
          backgroundColor: sheet ? SHELL[theme.scheme] : theme.bg,
          flexDirection: sheet ? 'row' : 'column',
        },
        sheet && styles.shellWide,
      ]}
    >
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      {sheet ? <Sidebar /> : null}
      {/* Wide: the page is one rounded sheet beside the sidebar (draft B). On Settings pages, a
          dedicated secondary left panel sits inside the sheet beside the active settings screen. */}
      <View
        style={[
          styles.main,
          sheet && [styles.sheet, { backgroundColor: theme.bg, borderColor: theme.line }],
        ]}
      >
        {showSettingsRail ? (
          <View style={styles.settingsShell}>
            <SettingsSidebar />
            <View style={styles.settingsPane}>{content}</View>
          </View>
        ) : (
          content
        )}
        {sheet ? <SetupPill /> : null}
      </View>
      {wide || focused ? null : <TabBar />}
      <ToastHost bottom={tabBarSpace} />
    </View>
  );
}

function TabBar() {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  const path = usePathname();
  const counts = useNavCounts();
  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        {
          borderTopColor: theme.line,
          backgroundColor: theme.surface,
          paddingBottom: Math.max(insets.bottom, tokens.space[2]),
        },
      ]}
    >
      {tabsFor(role).map((item) => (
        <NavRow
          key={item.id}
          id={item.id}
          href={item.href}
          current={isCurrent(path, item.href)}
          label={t(`owner.${item.id}`)}
          count={counts[item.id]}
          compact
        />
      ))}
      <NavRow
        id="more"
        href="/owner/more"
        current={path === '/owner/more'}
        label={t('owner.more')}
        compact
      />
    </View>
  );
}

function Blocked() {
  const { t } = useTranslation();
  const goTo = useGoTo();
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  const home = homeHrefForRole(role);
  return (
    <View style={styles.blocked}>
      <EmptyCard
        icon={Lock}
        title={t('ownerKit.blockedTitle')}
        description={t('ownerKit.blockedBody')}
        actionLabel={home === '/owner' ? t('ownerKit.goToday') : t('ownerKit.goHome')}
        onAction={() => goTo(home)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  main: { flex: 1 },
  shellWide: { padding: 10, paddingLeft: 0 },
  sheet: {
    borderWidth: 1,
    borderRadius: 24,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  settingsShell: { flex: 1, flexDirection: 'row', minHeight: 0 },
  settingsPane: { flex: 1, minWidth: 0 },
  bar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: tokens.space[1],
  },
  blocked: { flex: 1, justifyContent: 'center', padding: tokens.space[4] },
});
