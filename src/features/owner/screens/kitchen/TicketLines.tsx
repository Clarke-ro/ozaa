import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Info } from 'lucide-react-native';
import type { Order } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { OrderNote } from '../orders/OrderNote';

/**
 * The dishes on a kitchen ticket, in large type so they read from the stove: the dish with its
 * options ("Jollof rice - Large"), "×2" on the right, and any dish note underneath. On active
 * tickets, cooks can tap a line to strike it off once plated; done tickets stay non-interactive.
 */
export function TicketLines({
  order,
  struckLineIds,
  onToggleLine,
}: {
  order: Order;
  struckLineIds?: ReadonlySet<string>;
  onToggleLine?: (lineId: string) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const interactive = Boolean(onToggleLine && order.status !== 'ready');

  return (
    <View style={styles.lines}>
      {order.lines.map((line, i) => {
        const options = (line.modifiers ?? []).map((m) => m.name).join(', ');
        const text = options ? `${line.name} - ${options}` : line.name;
        const struck = Boolean(struckLineIds?.has(line.id));
        const rowStyle = [
          styles.row,
          i > 0 && styles.dashed,
          i > 0 && { borderColor: theme.line },
          struck && styles.struck,
        ];
        const content = (
          <>
            <View style={styles.dish}>
              <Text
                style={[
                  styles.name,
                  { color: theme.text, fontFamily: theme.fonts.strong },
                  struck && styles.lineThrough,
                ]}
              >
                {text}
              </Text>
              <Text
                style={[
                  styles.qty,
                  { color: theme.text, fontFamily: theme.fonts.strong },
                  struck && styles.lineThrough,
                ]}
              >
                ×{line.quantity}
              </Text>
            </View>
            {line.note ? (
              <View style={[styles.note, { backgroundColor: theme.wash }]}>
                <Info size={16} color={theme.muted} style={styles.icon} />
                <Text style={[styles.noteText, { color: theme.text }]}>
                  {t('ownerKitchen.dishNote', { note: line.note })}
                </Text>
              </View>
            ) : null}
          </>
        );

        if (!interactive) {
          return (
            <View key={line.id} style={rowStyle}>
              {content}
            </View>
          );
        }

        return (
          <Pressable
            key={line.id}
            accessibilityRole="checkbox"
            aria-checked={struck}
            accessibilityState={{ checked: struck }}
            accessibilityLabel={`${text}, ×${line.quantity}`}
            onPress={() => onToggleLine?.(line.id)}
            style={({ pressed }) => [rowStyle, pressed && { opacity: 0.7 }]}
          >
            {content}
          </Pressable>
        );
      })}
      <OrderNote note={order.note} />
    </View>
  );
}

const styles = StyleSheet.create({
  lines: { gap: tokens.space[2], paddingHorizontal: tokens.space[4] },
  row: { gap: tokens.space[2], paddingTop: tokens.space[2], minHeight: 32 },
  dashed: { borderTopWidth: 1, borderStyle: 'dashed' },
  struck: { opacity: 0.45 },
  lineThrough: { textDecorationLine: 'line-through' },
  dish: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[3] },
  // Big enough to read from the stove.
  name: { flex: 1, minWidth: 0, fontSize: 18, lineHeight: 24 },
  qty: {
    fontSize: 18,
    lineHeight: 24,
    fontVariant: ['tabular-nums'],
  },
  note: {
    flexDirection: 'row',
    gap: tokens.space[2],
    paddingHorizontal: tokens.space[3],
    paddingVertical: tokens.space[2],
    borderRadius: tokens.owner.controls.radius,
  },
  icon: { marginTop: 2 },
  noteText: { flex: 1, fontSize: 15, lineHeight: 20 },
});
