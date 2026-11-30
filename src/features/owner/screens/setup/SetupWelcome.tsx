import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CreditCard, QrCode, UtensilsCrossed } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { cardStyle } from '../../kit';

/**
 * The first thing a new venue sees in Setup (design canvas, 30 Nov 2026): one calm card saying
 * what setup does, and one button into the checklist.
 */
export function SetupWelcome({ onStart }: { onStart: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View style={[cardStyle(theme), styles.card]}>
      <View style={[styles.art, { backgroundColor: theme.tint }]}>
        {[QrCode, UtensilsCrossed, CreditCard].map((Icon, i) => (
          <View
            key={i}
            style={[styles.disc, i === 1 && styles.discBig, { backgroundColor: theme.white }]}
          >
            <Icon size={i === 1 ? 34 : 26} color={theme.ink} strokeWidth={2} />
          </View>
        ))}
      </View>
      <View style={styles.words}>
        <Text variant="display-m" accessibilityRole="header" style={styles.center}>
          {t('ownerSetup.welcome.title')}
        </Text>
        <Text variant="body" style={[styles.center, { color: theme.muted }]}>
          {t('ownerSetup.welcome.body')}
        </Text>
        <Button label={t('ownerSetup.welcome.start')} onPress={onStart} style={styles.button} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden', borderRadius: tokens.radius.xl, padding: 0 },
  art: {
    height: 180,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space[4],
  },
  disc: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  discBig: { width: 96, height: 96, borderRadius: 48 },
  words: { padding: tokens.space[6], gap: tokens.space[3], alignItems: 'center' },
  center: { textAlign: 'center' },
  button: { alignSelf: 'stretch', marginTop: tokens.space[2] },
});
