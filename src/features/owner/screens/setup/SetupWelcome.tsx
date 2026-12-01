import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CreditCard, QrCode, UtensilsCrossed } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';

/**
 * The first thing a new venue sees in Setup (design canvas, 30 Nov 2026): what setup does, and
 * one button into the checklist. It sits on Setup's frosted card.
 */
export function SetupWelcome({ onStart }: { onStart: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View style={styles.card}>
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
  card: { gap: tokens.space[2] },
  art: {
    height: 180,
    borderRadius: tokens.radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space[4],
  },
  disc: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  discBig: { width: 96, height: 96, borderRadius: 48 },
  words: { paddingTop: tokens.space[4], gap: tokens.space[3], alignItems: 'center' },
  center: { textAlign: 'center' },
  button: { alignSelf: 'stretch', marginTop: tokens.space[2] },
});
