import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { tokens } from '@/theme/tokens';
import { OfflineNote } from '@/ui/OfflineNote';
import { useTheme } from '@/ui/theme';
import { useOwnerSession } from '@/features/session';
import { useOwnerLayout } from './layout';
import { usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { isSettingsPage, navFor } from './nav';
import { PageHeader } from './PageHeader';
import { PhoneBar } from './PhoneBar';
import { SettingsMenu } from './SettingsMenu';

export { DeskWait, SkeletonBlock } from './DeskWait';

/** Page margin: 16 on phones, 24 on tablets, 32 on desktops. */
export function useGutter() {
  return useOwnerLayout().gutter;
}

/**
 * Every owner screen sits in this. The page starts with its own header (a bold title, a grey
 * line under it, the screen's one action on the right), then the content, in one centred column
 * on the page colour. Wide screens have no bar above it and no bell: the sidebar's Notifications
 * row and its count do that job. Phones get a slim bar only when it holds a location switcher or
 * bell. Other phone pages start below the status bar, with no grey line under the title.
 * `width="form"` keeps settings and Today at a readable width; `wide` is for long lists.
 * Settings pages on a wide screen get "Settings ›" before the title and the settings sub-menu on
 * the left of the content (canvas "Owner Settings", Clarke, 30 Nov 2026).
 */
export function OwnerPage({
  title,
  subtitle,
  action,
  footer,
  width = 'form',
  bell,
  back,
  barStart,
  compactTitle,
  crumb,
  tabs,
  children,
}: {
  title: string;
  /** The page's group, grey before the title on wide screens ("Menu › Dishes"). */
  crumb?: string;
  /** Slim tabs under the title (PageTabs), for a page in several parts. */
  tabs?: ReactNode;
  /** The grey line under the title. Wide screens only: phones keep the space for content. */
  subtitle?: string;
  /** The screen's single main action, shown on the right of the title. */
  action?: ReactNode;
  /** Pinned under the scroll area, e.g. a SaveBar. */
  footer?: ReactNode;
  /** Column width from the canvas: form 900 (Today, Floor, Calls, settings), mid 1000 (Menu, Tables, Sales, Insights, Loyalty), wide 1240 (Orders). */
  width?: 'form' | 'mid' | 'wide';
  /** Show the bell in the phone bar. Wide screens use the sidebar's Notifications row instead. */
  bell?: boolean;
  /** For a page opened from another page: a Back link above the title on wide screens. */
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
  const mayNotify = navFor(role).some((item) => item.id === 'notifications');
  const { t } = useTranslation();
  const path = usePathname();
  const inSettings = wide && isSettingsPage(path);
  // The sub-menu (220) and its gap (40) come on top of the page's own width.
  const side = inSettings ? 220 + tokens.space[10] : 0;
  const frame = {
    maxWidth: tokens.owner.page[width] + side + gutter * 2,
    paddingHorizontal: gutter,
  };
  const content = (
    <>
      {/* Offline, numbers on screen may be old and new orders won't arrive: say so on every page. */}
      <OfflineNote />
      <View style={[styles.body, wide && styles.bodyWide]}>{children}</View>
    </>
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.fill, { backgroundColor: theme.bg }]}
    >
      {wide ? null : <PhoneBar bell={mayNotify && Boolean(bell)} start={barStart} />}
      <ScrollView
        contentContainerStyle={[styles.page, frame, wide && styles.pageWide]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {/* The tabs belong to the title, so they sit close under it. */}
        <View style={styles.top}>
          <PageHeader
            title={title}
            // Phones drop the grey line under the title: the title and the content say enough.
            subtitle={wide ? subtitle : undefined}
            action={action}
            bell={false}
            back={back}
            compact={compactTitle && !wide}
            crumb={crumb ?? (inSettings ? t('owner.settings') : undefined)}
          />
          {tabs}
        </View>
        {inSettings ? (
          <View style={styles.split}>
            <SettingsMenu />
            <View style={styles.main}>{content}</View>
          </View>
        ) : (
          content
        )}
      </ScrollView>
      {footer}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: {
    // Phones: the title starts just under the bar, iOS large-title style.
    paddingTop: tokens.space[1],
    paddingBottom: tokens.space[16] + tokens.space[8],
    gap: tokens.space[4],
    width: '100%',
    alignSelf: 'center',
  },
  // Canvas spacing on wide screens: 40 px above the title, 32 px between the header and each section.
  pageWide: {
    paddingTop: tokens.owner.controls.pagePadding,
    gap: tokens.owner.controls.sectionGap,
  },
  top: { gap: tokens.space[5] },
  body: { gap: tokens.space[5] },
  split: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[10] },
  main: { flex: 1, minWidth: 0, gap: tokens.owner.controls.sectionGap },
  bodyWide: { gap: tokens.owner.controls.sectionGap },
});
