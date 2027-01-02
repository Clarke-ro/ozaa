import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { usePathname, useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ChevronLeft } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { LogBookButton } from './LogBookButton';
import { homeHrefForRole, isTabRoot } from './nav';

/**
 * Phones only: the strip above a page's title.
 *
 * Tab roots stay clean (holding only Today's location switcher or log-book shortcut when set).
 * Detail pages (anything passing `back`, such as Orders -> History or one order, plus any non-tab
 * page opened from More) get an in-app Back button so mobile web and Android users are never trapped.
 */
export function PhoneBar({
  bell,
  start,
  back,
}: {
  bell: boolean;
  start?: ReactNode;
  back?: { label: string; onPress: () => void };
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const path = usePathname();
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  const insets = useSafeAreaInsets();
  const top = insets.top + tokens.space[2];

  const autoBack = !back && !start && !isTabRoot(role, path);
  const backAction = back
    ? back
    : autoBack
      ? {
          label: t('common.back'),
          onPress: () => {
            if (router.canGoBack()) router.back();
            else
              router.replace(
                (path === '/owner/more' ? homeHrefForRole(role) : '/owner/more') as Href,
              );
          },
        }
      : null;

  if (!start && !bell && !backAction) {
    return <View style={{ height: top + tokens.space[1], backgroundColor: theme.bg }} />;
  }
  return (
    <View style={[styles.bar, { paddingTop: top, backgroundColor: theme.bg }]}>
      {backAction ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={backAction.label}
          onPress={backAction.onPress}
          style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.6 }]}
        >
          <ChevronLeft size={20} color={theme.text} strokeWidth={2.2} />
          <Text style={[styles.backLabel, { color: theme.text }]} numberOfLines={1}>
            {backAction.label}
          </Text>
        </Pressable>
      ) : start ? (
        <View style={styles.start}>{start}</View>
      ) : null}
      <View style={styles.spacer} />
      {bell ? <LogBookButton /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: tokens.touchTarget,
    paddingHorizontal: tokens.space[4],
    paddingBottom: tokens.space[2],
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: tokens.touchTarget,
    minWidth: tokens.touchTarget,
    marginLeft: -tokens.space[2],
    paddingHorizontal: tokens.space[1],
    flexShrink: 1,
  },
  backLabel: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: fontFamily.strong,
  },
  start: { flexShrink: 1, minWidth: 0, marginRight: tokens.space[3] },
  spacer: { flex: 1 },
});
