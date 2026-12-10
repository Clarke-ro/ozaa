import { StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { FitText } from '@/ui/FitText';
import { PressableScale } from '@/ui/PressableScale';
import { useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { navFor, type OwnerNavId } from '../../chrome/nav';
import { NAV_ICONS } from '../../chrome/navIcons';
import { cardStyle } from '../../kit/cardStyle';
import { Band } from './Band';
import { SectionHead } from './SectionHead';

// Phones only: the four highest-frequency floor actions in one clean row. Wide screens already
// have the permanent left sidebar, so duplicating eight tiles there adds clutter without value.
const MOBILE_SHORTCUTS: readonly OwnerNavId[] = ['orders', 'floor', 'menu', 'scan'];

/**
 * Slim mobile shortcut bar on Overview (hidden on wide screens where the permanent sidebar covers
 * every destination). Shows only destinations this person's role may open.
 */
export function QuickActions() {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { wide } = useOwnerLayout();
  const role = useOwnerSession((state) => state.role) ?? 'waiter';

  if (wide) return null;

  const allowed = navFor(role);
  const shown = MOBILE_SHORTCUTS.flatMap((id) => allowed.filter((item) => item.id === id));
  if (shown.length === 0) return null;

  return (
    <Band>
      <SectionHead title={t('ownerDash.quickActions')} />
      <View style={styles.row}>
        {shown.map(({ id, href }) => {
          const Icon = NAV_ICONS[id];
          const label = t(`owner.${id}`);
          return (
            <PressableScale
              key={id}
              accessibilityRole="button"
              accessibilityLabel={label}
              onPress={() => router.push(href as Href)}
              style={({ pressed }) => [
                styles.tile,
                cardStyle(theme),
                pressed && { backgroundColor: theme.wash },
              ]}
            >
              <Icon size={20} color={theme.text} strokeWidth={1.9} />
              <FitText variant="caption" style={[styles.label, { color: theme.muted }]}>
                {label}
              </FitText>
            </PressableScale>
          );
        })}
      </View>
    </Band>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: tokens.owner.controls.listGap },
  tile: {
    flex: 1,
    minWidth: 0,
    minHeight: 74,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  label: {
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 16,
  },
});
