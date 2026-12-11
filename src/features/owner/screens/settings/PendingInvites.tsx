import { StyleSheet, View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import type { PendingInvite, StaffUser } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { cardStyle, toast } from '../../kit';

/**
 * Invites waiting for the signed-in person (StaffUser.pendingInvites). An invite to someone who
 * already has a Cravins account gives no access until they join here, so nobody is added to a
 * team without saying yes.
 */
export function PendingInvites({
  invites,
  onJoined,
  onDeclined,
}: {
  invites: PendingInvite[];
  onJoined: (me: StaffUser, invite: PendingInvite) => void;
  onDeclined: (invite: PendingInvite) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const join = useMutation({
    mutationFn: (invite: PendingInvite) => api.acceptMyInvite(invite.id),
    onSuccess: (me, invite) => {
      toast.success(t('ownerInvites.joined', { venue: invite.name }));
      onJoined(me, invite);
    },
    onError: () => toast.error(t('ownerKit.saveFailed')),
  });
  const decline = useMutation({
    mutationFn: (invite: PendingInvite) => api.declineMyInvite(invite.id),
    onSuccess: (_, invite) => {
      toast.success(t('ownerInvites.declined'));
      onDeclined(invite);
    },
    onError: () => toast.error(t('ownerKit.saveFailed')),
  });
  if (invites.length === 0) return null;
  const busy = join.isPending || decline.isPending;

  return (
    <View style={styles.stack}>
      {invites.map((invite) => (
        <View key={invite.id} style={[cardStyle(theme), styles.card]}>
          <Text variant="body" style={styles.line}>
            {t('ownerInvites.line', {
              venue: invite.name,
              role: t(`ownerSettings.roles.${invite.role}`),
            })}
          </Text>
          <View style={styles.actions}>
            <Button
              label={t('ownerInvites.decline')}
              tone="secondary"
              disabled={busy}
              loading={decline.isPending && decline.variables?.id === invite.id}
              onPress={() => decline.mutate(invite)}
              style={styles.button}
            />
            <Button
              label={t('ownerInvites.join')}
              disabled={busy}
              loading={join.isPending && join.variables?.id === invite.id}
              onPress={() => join.mutate(invite)}
              style={styles.button}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[3] },
  card: {
    gap: tokens.space[3],
    paddingVertical: 14,
    paddingHorizontal: tokens.owner.controls.cardPadding,
  },
  line: { flexShrink: 1 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: tokens.space[2] },
  button: { minHeight: 40 },
});
