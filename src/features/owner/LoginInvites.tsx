import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { PendingInvite, StaffUser } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { makeStyles } from '@/ui/makeStyles';
import { CravinsMark } from './kit';
import { AuthSplitLayout } from './AuthSplitLayout';
import { PendingInvites } from './screens/settings/PendingInvites';

/**
 * After sign-in, for someone whose only teams are invites they haven't answered yet. Joining
 * opens that venue; declining every invite leads on to setting up their own restaurant.
 */
export function LoginInvites({
  invites,
  onJoined,
  onDeclined,
}: {
  invites: PendingInvite[];
  onJoined: (me: StaffUser, invite: PendingInvite) => void;
  onDeclined: (invite: PendingInvite) => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <AuthSplitLayout>
      <View style={styles.form}>
        <View style={styles.brandRow}>
          <CravinsMark size={38} />
          <Text variant="title">{t('owner.loginBrand')}</Text>
        </View>
        <View style={styles.head}>
          <Text variant="display-m" style={styles.title}>
            {t('ownerInvites.loginTitle')}
          </Text>
          <Text variant="body" style={styles.subtitle}>
            {t('ownerInvites.loginBody')}
          </Text>
        </View>
        <PendingInvites invites={invites} onJoined={onJoined} onDeclined={onDeclined} />
      </View>
    </AuthSplitLayout>
  );
}

const useStyles = makeStyles((theme) => ({
  form: { width: '100%', gap: tokens.space[4] },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  head: { gap: 6 },
  title: { fontSize: 28, fontWeight: '800' },
  subtitle: { color: theme.muted, lineHeight: 21 },
}));
