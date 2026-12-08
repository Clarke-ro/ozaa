import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Delete } from 'lucide-react-native';
import { hapticSelection } from '@/lib/haptics';
import { tokens } from '@/theme/tokens';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import type { KeypadKey } from '../../pos/keypad';

const KEYS: readonly KeypadKey[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back'];

/**
 * The cash pad on Charge (Register v2): big keys for a counter tablet, so staff type what the
 * customer handed over without the phone keyboard. What each key does is `pressKey`.
 */
export function Keypad({ onKey }: { onKey: (key: KeypadKey) => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.grid} accessibilityLabel={t('ownerPos.keypad')}>
      {KEYS.map((key) => (
        <PressableScale
          key={key}
          accessibilityRole="button"
          accessibilityLabel={key === 'back' ? t('ownerPos.keyBack') : key}
          onPress={() => {
            void hapticSelection();
            onKey(key);
          }}
          style={({ pressed }) => [
            styles.key,
            { borderColor: theme.line, backgroundColor: pressed ? theme.wash : theme.surface },
          ]}
        >
          {key === 'back' ? (
            <Delete size={20} color={theme.text} />
          ) : (
            <Text variant="title">{key}</Text>
          )}
        </PressableScale>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] },
  key: {
    // Three keys a row: a third of the width less the two gaps.
    flexBasis: '31%',
    flexGrow: 1,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
  },
});
