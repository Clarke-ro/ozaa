import type { ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { tokens } from '@/theme/tokens';
import { Card } from '@/ui/Card';
import type { CardVariant } from '@/ui/cardSurface';

const TONE_TO_VARIANT: Record<'plain' | 'wash' | 'selected' | 'alert', CardVariant> = {
  plain: 'flat',
  wash: 'wash',
  selected: 'selected',
  alert: 'alert',
};

/** The flat bordered card owner screens use for one item. Built on the shared `<Card>` primitive. */
export function DeskCard({
  children,
  onPress,
  label,
  tone = 'plain',
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  label?: string;
  tone?: 'plain' | 'wash' | 'selected' | 'alert';
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Card
      variant={TONE_TO_VARIANT[tone]}
      pad="md"
      onPress={onPress}
      accessibilityLabel={label}
      style={[styles.card, style]}
    >
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: tokens.space[3] },
});
