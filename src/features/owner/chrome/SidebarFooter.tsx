import { Pressable, StyleSheet, View } from 'react-native';
import { usePathname } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react-native';
import { api } from '@/lib/api';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { useOwnerSession } from '@/features/session';
import { ownerKeys } from '../data/keys';
import { useMe } from '../data/useMe';
import { CravinsMark } from '../kit/CravinsMark';
import { planById } from '../screens/billing/plans';
import { useGoTo } from './NavRow';
import { isCurrent } from './nav';

/**
 * The card at the foot of the sidebar (sidebar draft B, Clarke, 1 Dec 2026): the Cravins mark, who
 * is signed in and the plan ("Free plan"), and the way to their profile and settings (Help and
 * sign out live there too). Folded, only the mark shows.
 */
export function SidebarFooter({ collapsed }: { collapsed: boolean }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const goTo = useGoTo();
  const path = usePathname();
  const me = useMe();
  const sessionName = useOwnerSession((state) => state.firstName) ?? '';
  const role = useOwnerSession((state) => state.role) ?? 'owner';
  const name = me.data
    ? [me.data.firstName, me.data.lastName].filter(Boolean).join(' ')
    : sessionName;
  const roleLabel = t(`ownerSettings.roles.${role}`);
  const business = useQuery({
    queryKey: ownerKeys.business(),
    queryFn: () => api.ownerGetBusiness(),
  });
  const plan = business.data ? planById(business.data.business.plan) : undefined;
  const here =
    isCurrent(path, '/owner/settings') ||
    isCurrent(path, '/owner/help') ||
    isCurrent(path, '/owner/profile');

  return (
    <View style={styles.foot}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('ownerChrome.ownerButton', {
          name: name || t('ownerChrome.profile'),
          role: roleLabel,
        })}
        aria-selected={here}
        onPress={() => goTo('/owner/settings')}
        style={({ pressed }) => [
          styles.row,
          collapsed && styles.rail,
          {
            borderColor: here ? theme.text : theme.line,
            backgroundColor: pressed ? theme.wash : theme.surface,
          },
        ]}
      >
        {/* The mark is in the "micro" logo tier (32 px or less, brand.md section 1). */}
        <CravinsMark size={MARK} />
        {collapsed ? null : (
          <>
            <View style={styles.text}>
              <Text variant="body-strong" numberOfLines={1}>
                {name ? `${name} · ${roleLabel}` : roleLabel}
              </Text>
              {plan ? (
                <Text variant="caption" numberOfLines={1} style={{ color: theme.muted }}>
                  {t('ownerChrome.plan', { plan: plan.name })}
                </Text>
              ) : null}
            </View>
            <ChevronRight size={16} color={theme.meta} />
          </>
        )}
      </Pressable>
    </View>
  );
}

const MARK = tokens.space[8];

const styles = StyleSheet.create({
  foot: { paddingTop: tokens.space[2], paddingBottom: tokens.space[2] },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    paddingHorizontal: tokens.space[2],
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  rail: { justifyContent: 'center', paddingHorizontal: 0, borderWidth: 0 },
  text: { flex: 1, minWidth: 0 },
});
