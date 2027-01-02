import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { tokens } from '@/theme/tokens';
import { OfflineNote } from '@/ui/OfflineNote';
import { useTheme } from '@/ui/theme';
import { usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useOwnerSession } from '@/features/session';
import { useOwnerLayout } from './layout';
import {
  isSettingsDetailPage,
  isSettingsPage,
  navFor,
  settingsSidebarItemId,
  shouldShowSettingsSidebar,
} from './nav';
import { PageHeader } from './PageHeader';
import { PhoneBar } from './PhoneBar';

export { DeskWait, SkeletonBlock } from './DeskWait';

/** Page margin: 16 on phones, 24 on tablets, 32 on desktops. */
export function useGutter() {
  return useOwnerLayout().gutter;
}

/**
 * Every owner screen sits in this. The page starts with its own header: the title on the left,
 * and on the right the page's tools (a search box, a period), its one action and the venue pill,
 * all as slim as the pill (Clarke, 1 Dec 2026). No grey line under the title, except on a page
 * opened from another one, where it says which one, and on top-level Settings pages beside the
 * Settings secondary side-panel. Slim tabs sit close under the header, then the content. Wide
 * screens have no bar above it and no bell: the sidebar's Log book row does that job. Phones get
 * a slim bar only when it holds a location switcher, back button or bell.
 * `width="form"` keeps settings and Overview at a readable width; `wide` is for long lists.
 */
export function OwnerPage({
  title,
  subtitle,
  action,
  footer,
  aside,
  fixed,
  toolsBelow,
  width = 'form',
  bell,
  back,
  barStart,
  compactTitle,
  tabs,
  tools,
  more,
  switcher,
  children,
}: {
  title: string;
  /** Slim tabs under the title (PageTabs), for a page in several parts. */
  tabs?: ReactNode;
  /** A search box or a period picker: in the header on wide screens, under the tabs on phones. */
  tools?: ReactNode;
  /** Only for a page opened from another one (with `back`): which one it is, under the title. */
  subtitle?: string;
  /** The screen's single main action, shown on the right of the title. */
  action?: ReactNode;
  /** A ⋮ menu for the page's rarer jobs: last on the header row, after the venue pill. */
  more?: ReactNode;
  /** The venue pill in the header on wide screens: Overview only (Clarke, 9 Dec 2026). */
  switcher?: boolean;
  /** Pinned under the scroll area, e.g. a SaveBar. */
  footer?: ReactNode;
  /** Optional full-height right rail on wide screens, starting flush at the header height. */
  aside?: ReactNode;
  /** Wide screens: keep the page header pinned and let children own independent scroll panes. */
  fixed?: boolean;
  /** Place tools below the title even on wide tablet widths so multi-tool headers never clip the title. */
  toolsBelow?: boolean;
  /** Column width from the canvas: form 900 (Today, Floor, Calls, settings), mid 1000 (Menu, Tables, Sales, Insights, Loyalty), wide 1240 (Orders). */
  width?: 'form' | 'mid' | 'wide';
  /** Show the bell in the phone bar. Wide screens use the sidebar's Notifications row instead. */
  bell?: boolean;
  /** For a page opened from another page: a Back link above the title on wide screens and in PhoneBar on phones. */
  back?: { label: string; onPress: () => void };
  /** Phones: what sits at the left of the top bar on a tab, e.g. Today's location switcher. */
  barStart?: ReactNode;
  /** A smaller title on phones, for a long one like Today's greeting. */
  compactTitle?: boolean;
  children: ReactNode;
}) {
  const theme = useTheme();
  const { wide, gutter } = useOwnerLayout();
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  const mayNotify = navFor(role).some((item) => item.id === 'activity');
  const { t } = useTranslation();
  const path = usePathname();
  const hasSettingsRail = wide && shouldShowSettingsSidebar(role, path);
  const inSettingsRoot = wide && isSettingsPage(path) && !back && !isSettingsDetailPage(path);
  const settingsItemId = inSettingsRoot ? settingsSidebarItemId(path) : null;
  const settingsSubtitle = settingsItemId ? t(`owner.navHints.${settingsItemId}`) : undefined;
  const frame = { maxWidth: tokens.owner.page[width] + gutter * 2, paddingHorizontal: gutter };
  const inlineTools = wide && !toolsBelow;

  const headerBlock = (
    <View style={styles.top}>
      <PageHeader
        title={title}
        // Phones drop the grey line under the title: the title and the content say enough.
        subtitle={wide ? (back ? subtitle : settingsSubtitle) : undefined}
        tools={inlineTools ? tools : undefined}
        action={action}
        more={more}
        switcher={switcher}
        bell={false}
        back={back}
        compact={compactTitle && !wide}
      />
      {tabs ?? null}
      {!inlineTools && tools ? <View style={styles.tools}>{tools}</View> : null}
    </View>
  );

  const scroll = (
    <ScrollView
      style={wide && aside ? styles.mainScroll : undefined}
      contentContainerStyle={[
        styles.page,
        wide && aside ? { paddingLeft: gutter, paddingRight: tokens.space[4] } : frame,
        wide && styles.pageWide,
        hasSettingsRail && styles.pageSettingsPane,
      ]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    >
      {/* The tabs belong to the title, so they sit close under it. */}
      {headerBlock}
      {/* Offline, numbers on screen may be old and new orders won't arrive: say so on every page. */}
      <OfflineNote />
      <View style={[styles.body, wide && styles.bodyWide]}>{children}</View>
    </ScrollView>
  );

  const fixedWorkspace = (
    <View style={[styles.fixedPage, frame]}>
      {headerBlock}
      <OfflineNote />
      <View style={styles.fixedBody}>{children}</View>
    </View>
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.fill, { backgroundColor: theme.bg }]}
    >
      {wide ? null : <PhoneBar bell={mayNotify && Boolean(bell)} start={barStart} back={back} />}
      {wide && fixed ? (
        fixedWorkspace
      ) : wide && aside ? (
        <View style={styles.splitWorkspace}>
          {scroll}
          <View style={[styles.asideSlot, { paddingRight: gutter }]}>{aside}</View>
        </View>
      ) : (
        scroll
      )}
      {footer}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  splitWorkspace: { flex: 1, flexDirection: 'row', minHeight: 0 },
  mainScroll: { flex: 1, minWidth: 0 },
  fixedPage: {
    flex: 1,
    minHeight: 0,
    width: '100%',
    alignSelf: 'center',
    paddingTop: tokens.space[6],
    paddingBottom: tokens.space[5],
    gap: tokens.space[4],
  },
  fixedBody: { flex: 1, minHeight: 0 },
  asideSlot: {
    paddingTop: tokens.owner.controls.pagePadding,
    paddingBottom: tokens.space[5],
    justifyContent: 'flex-start',
  },
  page: {
    // Phones: the title starts just under the bar, iOS large-title style.
    paddingTop: tokens.space[1],
    paddingBottom: tokens.space[16] + tokens.space[8],
    gap: tokens.space[4],
    width: '100%',
    alignSelf: 'center',
  },
  // Wide: 40 px above the title, 20 px from the tabs to the content (Clarke, 1 Dec 2026: the gap
  // under the tabs was too large), 32 px between sections.
  pageWide: { paddingTop: tokens.owner.controls.pagePadding, gap: tokens.space[5] },
  // Beside the Settings side-panel, align content cleanly to the divider and align headers across.
  pageSettingsPane: { alignSelf: 'flex-start', paddingTop: tokens.space[8] },
  // The tabs belong to the title, so they sit close under it.
  top: { gap: tokens.space[3] },
  tools: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  body: { gap: tokens.space[5] },
  bodyWide: { gap: tokens.owner.controls.sectionGap },
});
