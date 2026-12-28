import { Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BookOpen } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { useTheme } from '@/ui/theme';
import { useGoTo } from './NavRow';

/** Shortcut button in the phone bar opening the Restaurant Log Book. */
export function LogBookButton() {
  const theme = useTheme();
  const { t } = useTranslation();
  const goTo = useGoTo();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('owner.activity')}
      onPress={() => goTo('/owner/activity')}
      style={({ pressed }) => [
        styles.button,
        { borderColor: theme.line, backgroundColor: pressed ? theme.wash : theme.surface },
      ]}
    >
      <BookOpen size={20} color={theme.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: tokens.touchTarget,
    height: tokens.touchTarget,
    borderRadius: tokens.owner.controls.radius,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
