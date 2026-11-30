import { Pressable, StyleSheet, View } from 'react-native';
import { usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { useOwnerSession } from '@/features/session';
import { useGoTo } from './NavRow';
import { isCurrent, settingsGroups } from './nav';

/**
 * The list on the left of every settings page on a wide screen (canvas "Owner Settings"): the
 * venue pages, then team and money, then your own profile. The open page sits on a grey pill.
 */
export function SettingsMenu() {
  const theme = useTheme();
  const { t } = useTranslation();
  const path = usePathname();
  const goTo = useGoTo();
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  return (
    <View accessibilityRole="menu" accessibilityLabel={t('owner.settings')} style={styles.menu}>
      {settingsGroups(role).map(({ group, items }) => (
        <View key={group} style={styles.group}>
          <Text
            variant="caption"
            accessibilityRole="header"
            style={[styles.label, { color: theme.meta }]}
          >
            {t(`ownerChrome.settingsGroups.${group}`)}
          </Text>
          {items.map((item) => {
            const on = isCurrent(path, item.href);
            return (
              <Pressable
                key={item.id}
                accessibilityRole="link"
                aria-current={on ? 'page' : undefined}
                onPress={() => goTo(item.href)}
                style={({ pressed }) => [
                  styles.row,
                  { backgroundColor: on ? theme.line : pressed ? theme.wash : 'transparent' },
                ]}
              >
                <Text numberOfLines={1} style={[styles.name, on && styles.on]}>
                  {/* Under "You", the profile page reads as what it holds. */}
                  {item.id === 'settings' ? t('ownerChrome.profilePrefs') : t(`owner.${item.id}`)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  menu: { width: 220, flexShrink: 0, gap: tokens.space[2] },
  group: { gap: 2 },
  label: {
    fontFamily: fontFamily.strong,
    paddingTop: tokens.space[2],
    paddingHorizontal: tokens.space[3],
    paddingBottom: tokens.space[1],
  },
  row: {
    minHeight: 38,
    justifyContent: 'center',
    paddingHorizontal: tokens.space[3],
    borderRadius: tokens.radius.sm + 2,
  },
  name: { fontSize: 14, lineHeight: 20, fontFamily: fontFamily.regular },
  on: { fontFamily: fontFamily.strong },
});
