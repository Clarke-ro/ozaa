import { StyleSheet } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { useOwnerSession } from '@/features/session';
import { useSetupProgress } from '../data/useSetupProgress';
import { useSaveBarTrack } from '../kit/saveBarTrack';

/**
 * "Complete your setup · 4 of 5", floating at the bottom right of every owner page on a wide
 * screen until all five Setup steps are done (Clarke's Chowdeck screens, 30 Nov 2026). Owners
 * only: staff can't change these things. Today has its own setup card, so it stays off there.
 */
export function SetupPill() {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const path = usePathname();
  const role = useOwnerSession((state) => state.role);
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const hasSaveBar = useSaveBarTrack((state) => state.openCount > 0);
  const progress = useSetupProgress(role === 'owner' ? venueId : '');
  if (!progress || progress.done >= progress.total || path === '/owner') return null;
  const label = t('ownerChrome.setupPill', { done: progress.done, total: progress.total });
  return (
    <PressableScale
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={() => router.push('/owner/setup')}
      style={[styles.pill, { backgroundColor: theme.tint }, hasSaveBar && styles.pillAboveSaveBar]}
    >
      <Text style={[styles.label, { color: theme.ink }]}>{label}</Text>
      <ChevronRight size={18} color={theme.ink} strokeWidth={2.4} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  pill: {
    position: 'absolute',
    right: tokens.space[8],
    bottom: tokens.space[8],
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    height: 52,
    paddingLeft: tokens.space[5],
    paddingRight: tokens.space[4],
    borderRadius: tokens.owner.controls.radius,
    boxShadow: '0 6px 20px rgba(17, 17, 17, 0.12)',
  },
  pillAboveSaveBar: {
    bottom: tokens.space[16] + tokens.space[6],
  },
  label: { fontSize: 15, lineHeight: 20, fontFamily: fontFamily.strong },
});
