import { StyleSheet, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useTranslation } from 'react-i18next';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { toast } from '../../kit';
import { FormLabel } from '../menu/FormLabel';

/** The address the owner pastes into Chowdeck so orders reach Cravins, with Copy. */
export function WebhookAddress({ url }: { url: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const copy = async () => {
    const ok = await Clipboard.setStringAsync(url);
    if (ok) toast.success(t('ownerChannels.copied'));
  };
  return (
    <View style={styles.block}>
      <FormLabel>{t('ownerChannels.webhook')}</FormLabel>
      <View style={styles.row}>
        <Text selectable numberOfLines={1} style={[styles.url, { color: theme.text }]}>
          {url}
        </Text>
        <Button
          label={t('ownerChannels.copy')}
          tone="secondary"
          size="md"
          onPress={() => void copy()}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: tokens.space[2] },
  row: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  url: { flex: 1, minWidth: 0, fontSize: 14 },
});
