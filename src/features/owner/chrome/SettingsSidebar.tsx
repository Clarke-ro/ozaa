import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { usePathname } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react-native';
import { api } from '@/lib/api';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { ownerKeys } from '../data/keys';
import { useOwnerLayout } from './layout';
import { useGoTo } from './NavRow';
import { settingsSidebarGroups, settingsSidebarItemId, type OwnerNavId } from './nav';
import { NAV_ICONS } from './navIcons';

const WIDTH_DESKTOP = 240;
const WIDTH_TABLET = 204;

/**
 * Dedicated secondary left side-panel for Settings on wide screens. Sits docked inside the left
 * edge of the workspace sheet beside the main app sidebar so Settings destinations stay grouped,
 * calm, and one click away — even while viewing nested detail pages like Paystack or a team member.
 */
export function SettingsSidebar() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { desktop } = useOwnerLayout();
  const path = usePathname();
  const goTo = useGoTo();
  const role = useOwnerSession((state) => state.role) ?? 'waiter';
  const venueId = useOwnerSession((state) => state.venueId);
  const business = useQuery({
    queryKey: ownerKeys.business(),
    queryFn: () => api.ownerGetBusiness(),
  });
  const venueName = business.data?.locations.find((loc) => loc.id === venueId)?.name;
  const sections = settingsSidebarGroups(role);
  const activeId = settingsSidebarItemId(path);

  return (
    <View
      style={[
        styles.panel,
        {
          width: desktop ? WIDTH_DESKTOP : WIDTH_TABLET,
          backgroundColor: theme.surface,
          borderRightColor: theme.line,
        },
      ]}
    >
      <View style={[styles.header, { borderBottomColor: theme.line }]}>
        <Text
          variant="title"
          accessibilityRole="header"
          style={[styles.heading, { color: theme.text }]}
        >
          {t('owner.settings')}
        </Text>
        <Text variant="caption" numberOfLines={1} style={[styles.subtitle, { color: theme.muted }]}>
          {venueName ?? t('ownerChrome.settingsSub')}
        </Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.groups}
        showsVerticalScrollIndicator={false}
        accessibilityRole="tablist"
        accessibilityLabel={t('owner.settings')}
      >
        {sections.map(({ group, items }) => (
          <View key={group} style={styles.group}>
            <Text
              variant="caption"
              accessibilityRole="header"
              style={[styles.groupLabel, { color: theme.muted }]}
            >
              {t(`ownerChrome.settingsGroups.${group}`).toUpperCase()}
            </Text>
            <View style={styles.items}>
              {items.map((item) => (
                <SettingsRow
                  key={item.id}
                  id={item.id}
                  label={t(`ownerChrome.settingsTabs.${item.id}`)}
                  active={item.id === activeId}
                  onPress={() => goTo(item.href)}
                />
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

function SettingsRow({
  id,
  label,
  active,
  onPress,
}: {
  id: OwnerNavId;
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const [hovered, setHovered] = useState(false);
  const Icon = NAV_ICONS[id];

  return (
    <PressableScale
      scale={0.99}
      accessibilityRole="tab"
      accessibilityLabel={label}
      aria-selected={active}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        (active || hovered || pressed) && { backgroundColor: theme.wash },
      ]}
    >
      {active ? <View style={[styles.accent, { backgroundColor: theme.ink }]} /> : null}
      <Icon size={17} color={active ? theme.ink : theme.muted} strokeWidth={active ? 2.25 : 1.75} />
      <Text
        numberOfLines={1}
        style={[
          styles.label,
          {
            color: active || hovered ? theme.text : theme.muted,
            fontFamily: active ? fontFamily.strong : fontFamily.regular,
          },
        ]}
      >
        {label}
      </Text>
      {active ? <ChevronRight size={15} color={theme.muted} strokeWidth={2} /> : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  panel: {
    flexShrink: 0,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  header: {
    paddingTop: tokens.space[8],
    paddingBottom: tokens.space[4],
    paddingHorizontal: tokens.space[5],
    gap: 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  heading: {
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.3,
    fontFamily: fontFamily.strong,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  scroll: { flex: 1 },
  groups: {
    paddingHorizontal: tokens.space[3],
    paddingTop: tokens.space[4],
    paddingBottom: tokens.space[8],
    gap: tokens.space[5],
  },
  group: { gap: tokens.space[1] },
  groupLabel: {
    fontFamily: fontFamily.strong,
    fontSize: tokens.owner.type.caps.size,
    lineHeight: tokens.owner.type.caps.line,
    letterSpacing: tokens.owner.type.caps.letterSpacing,
    paddingHorizontal: 10,
    paddingBottom: 2,
  },
  items: { gap: 2 },
  row: {
    position: 'relative',
    minHeight: tokens.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 12,
    paddingRight: 10,
    borderRadius: 10,
    borderCurve: 'continuous',
  },
  accent: {
    position: 'absolute',
    left: 0,
    width: 3,
    height: 20,
    borderRadius: 2,
  },
  label: {
    flex: 1,
    fontSize: 14,
    lineHeight: 19,
  },
});
