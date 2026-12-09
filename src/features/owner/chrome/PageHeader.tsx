import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { SlimButtons } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { useOwnerLayout } from './layout';
import { LocationSwitcher } from './LocationSwitcher';
import { NotificationBell } from './NotificationBell';

/**
 * The top of every owner page, sitting on the page itself: the title on the left; on the right
 * the page's tools (search, period), its one action and the bell, then the venue pill on wide
 * screens on Overview only, then the page's ⋮ menu if it has one (Clarke, 9 Dec 2026: the venue
 * pill is only on Overview, and the ⋮ menu is last on the row). Buttons here are 40 px, as slim as the venue pill (Clarke, 1 Dec 2026). A page opened
 * from another one (one order, one customer) gets a small Back link above the title on wide
 * screens and a grey line under it saying which one. Phones use the system back gesture instead
 * (Clarke, 2026-11-14), and put the grey line under the whole row.
 */
export function PageHeader({
  title,
  subtitle,
  action,
  bell,
  back,
  compact,
  tools,
  more,
  switcher,
}: {
  title: string;
  /** Search or a period picker, before the action. */
  tools?: ReactNode;
  subtitle?: string;
  action?: ReactNode;
  bell: boolean;
  back?: { label: string; onPress: () => void };
  /** A 20 px title instead of 24, for a long title on a phone (Today's greeting). */
  compact?: boolean;
  /** The page's ⋮ menu: the last thing on the row, after the venue pill. */
  more?: ReactNode;
  /** Show the venue pill (wide screens). Only Overview does (Clarke, 9 Dec 2026). */
  switcher?: boolean;
}) {
  const theme = useTheme();
  const { wide } = useOwnerLayout();
  const lead = subtitle ? (
    <Text variant="body" style={{ color: theme.muted }}>
      {subtitle}
    </Text>
  ) : null;

  return (
    <View style={styles.block}>
      {wide && back ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={back.label}
          onPress={back.onPress}
          style={({ pressed }) => [styles.back, pressed && { opacity: 0.6 }]}
        >
          <ChevronLeft size={16} color={theme.muted} />
          <Text variant="caption" style={{ color: theme.muted }}>
            {back.label}
          </Text>
        </Pressable>
      ) : null}
      <View style={styles.head}>
        <View style={styles.words}>
          <Text
            variant="title"
            accessibilityRole="header"
            numberOfLines={2}
            style={[styles.title, compact && styles.compact]}
          >
            {title}
          </Text>
          {wide ? lead : null}
        </View>
        {tools ? <View style={styles.tools}>{tools}</View> : null}
        {action ? (
          // Header buttons are slim (40 px) everywhere, as small as the venue pill.
          <SlimButtons.Provider value>
            <View style={styles.side}>{action}</View>
          </SlimButtons.Provider>
        ) : null}
        {bell ? <NotificationBell /> : null}
        {wide && switcher ? <LocationSwitcher variant="pill" /> : null}
        {more}
      </View>
      {wide ? null : lead}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: tokens.space[1] },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: tokens.space[1],
    // 32 px tall to tap (web ignores hitSlop); the negative margin keeps the title where it was.
    minHeight: 32,
    marginVertical: -6,
    marginBottom: tokens.space[1] - 6,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  words: { flex: 1, gap: tokens.space[1] },
  tools: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  // Large type reads loose, so it is tracked in a little (apple-motion §15); body text stays at 0.
  title: {
    fontSize: tokens.owner.pageTitle.size,
    lineHeight: tokens.owner.pageTitle.line,
    letterSpacing: -0.3,
  },
  compact: { fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  side: { flexShrink: 0 },
});
