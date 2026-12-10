import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { fontFamily, useTheme } from '@/ui/theme';
import { cardStyle, StatusPill } from '../../kit';
import { Text } from '@/ui/Text';
import { useProfile } from './useProfile';

/**
 * Who is signed in (design canvas): initial, name with role badge, location and masked phone
 * stacked cleanly (no inline middot clustering). "Edit profile" opens the Profile page.
 */
export function ProfileSection({ place }: { place?: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { me } = useProfile();
  const role = useOwnerSession((state) => state.role) ?? 'owner';
  if (!me.data) return null;
  const u = me.data;
  const masked = `${u.phone.slice(0, 4)} *** ${u.phone.slice(-4)}`;
  const name = [u.firstName, u.lastName].filter(Boolean).join(' ');
  return (
    <View style={[cardStyle(theme), styles.summary]}>
      <View style={[styles.avatar, { backgroundColor: theme.tint }]}>
        <Text style={[styles.initial, { color: theme.badgeInk }]}>
          {u.firstName.slice(0, 1).toUpperCase()}
        </Text>
      </View>
      <View style={styles.who}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          <StatusPill label={t(`ownerSettings.roles.${role}`)} tone="neutral" boxed />
        </View>
        {place ? (
          <Text style={[styles.sub, { color: theme.muted }]} numberOfLines={1}>
            {place}
          </Text>
        ) : null}
        <Text style={[styles.phone, { color: theme.meta }]} numberOfLines={1}>
          {masked}
        </Text>
      </View>
      <Button
        label={t('ownerSettings.editProfile')}
        tone="secondary"
        onPress={() => router.push('/owner/profile')}
        style={styles.short}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    paddingVertical: 14,
    paddingHorizontal: tokens.owner.controls.cardPadding,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: tokens.radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { fontSize: 16, lineHeight: 20, fontFamily: fontFamily.strong },
  who: { flex: 1, minWidth: 0, gap: 2 },
  nameRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: tokens.space[2] },
  name: { fontSize: 16, lineHeight: 22, fontFamily: fontFamily.strong, flexShrink: 1 },
  sub: { fontSize: 13.5, lineHeight: 18 },
  phone: { fontSize: 13, lineHeight: 18, fontVariant: ['tabular-nums'] },
  short: { minHeight: 40 },
});
