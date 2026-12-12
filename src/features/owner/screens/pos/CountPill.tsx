import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react-native';
import { ADD_GRADIENT } from '@/theme/palette';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';

// A register holds a few hundred portions at most; + stops well above that.
const MAX_PORTIONS = 99;

/**
 * − 2 + in the same orange-to-pink as the card's Add button, once the dish is in the order.
 * Going below 1 takes the dish off the order and the Add button comes back.
 */
export function CountPill({
  name,
  count,
  onCount,
}: {
  name: string;
  count: number;
  onCount: (next: number) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const ink = ADD_GRADIENT.ink;
  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: ADD_GRADIENT.solid, backgroundImage: ADD_GRADIENT.image },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('ownerPos.oneLess', { name })}
        hitSlop={4}
        onPress={() => onCount(count - 1)}
        style={({ pressed }) => [styles.step, pressed && styles.pressed]}
      >
        <Minus size={13} color={ink} strokeWidth={2.8} />
      </Pressable>
      <Text
        accessibilityLabel={t('ownerPos.inOrderOf', { name, count })}
        style={[styles.count, { color: ink, fontFamily: theme.fonts.strong }]}
      >
        {count}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('ownerPos.oneMore', { name })}
        hitSlop={4}
        disabled={count >= MAX_PORTIONS}
        onPress={() => onCount(count + 1)}
        style={({ pressed }) => [styles.step, pressed && styles.pressed]}
      >
        <Plus size={13} color={ink} strokeWidth={2.8} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexShrink: 0,
    height: 30,
    borderRadius: 10,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
  },
  step: { width: 28, height: 30, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  count: { minWidth: 14, textAlign: 'center', fontSize: 13, lineHeight: 18 },
});
