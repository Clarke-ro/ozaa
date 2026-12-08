import { StyleSheet, View } from 'react-native';
import { ArrowDown, ArrowUp, Minus } from 'lucide-react-native';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';

/**
 * The small pill with an arrow and the change, e.g. "↑ 20%" (Clarke's picture). Green and up,
 * red and down, grey and flat: the arrow says it too, so it never rests on colour alone.
 */
export function ChangePill({ percent }: { percent: number }) {
  const theme = useTheme();
  const Arrow = percent > 0 ? ArrowUp : percent < 0 ? ArrowDown : Minus;
  const ink = percent > 0 ? theme.success : percent < 0 ? theme.error : theme.muted;
  return (
    <View style={[styles.pill, { backgroundColor: theme.wash }]}>
      <Arrow size={13} color={ink} strokeWidth={2.5} />
      <Text style={[styles.text, { color: ink }]}>{`${Math.abs(percent)}%`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  text: { fontSize: 12, lineHeight: 16, fontFamily: fontFamily.strong },
});
