import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { cardStyle } from '../cardStyle';

/**
 * A white card with its title inside, top left, and a small control on the right (Clarke's
 * analytics picture, 8 Dec 2026). Sales uses it for every chart card.
 */
export function Panel({
  title,
  right,
  children,
  style,
}: {
  title: string;
  right?: ReactNode;
  children: ReactNode;
  style?: ViewStyle;
}) {
  const theme = useTheme();
  const { cardPad } = useOwnerLayout();
  return (
    <View style={[cardStyle(theme), styles.card, { padding: cardPad + 4 }, style]}>
      <View style={styles.head}>
        <Text variant="title" accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {right}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: tokens.space[4], minWidth: 0 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { flexShrink: 1, fontSize: 18, lineHeight: 24 },
});
