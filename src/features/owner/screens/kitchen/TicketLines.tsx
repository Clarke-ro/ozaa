import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Info } from 'lucide-react-native';
import type { Order } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { OrderNote } from '../orders/OrderNote';

/**
 * The dishes on a kitchen ticket, in large type so they read from the stove: the dish with its
 * options ("Jollof rice - Large"), "×2" on the right, and the dish's note in a grey box under it.
 * Dashed lines split the rows. The guest's note for the whole order comes last.
 */
export function TicketLines({ order }: { order: Order }) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.lines}>
      {order.lines.map((line, i) => {
        const options = (line.modifiers ?? []).map((m) => m.name).join(', ');
        return (
          <View
            key={line.id}
            style={[styles.row, i > 0 && styles.dashed, i > 0 && { borderColor: theme.line }]}
          >
            <View style={styles.dish}>
              <Text style={[styles.name, { color: theme.text }]}>
                {options ? `${line.name} - ${options}` : line.name}
              </Text>
              <Text style={[styles.qty, { color: theme.text }]}>×{line.quantity}</Text>
            </View>
            {line.note ? (
              <View style={[styles.note, { backgroundColor: theme.wash }]}>
                <Info size={16} color={theme.muted} style={styles.icon} />
                <Text style={[styles.noteText, { color: theme.text }]}>
                  {t('ownerKitchen.dishNote', { note: line.note })}
                </Text>
              </View>
            ) : null}
          </View>
        );
      })}
      <OrderNote note={order.note} />
    </View>
  );
}

const styles = StyleSheet.create({
  lines: { gap: tokens.space[2], paddingHorizontal: tokens.space[4] },
  row: { gap: tokens.space[2], paddingTop: tokens.space[2] },
  dashed: { borderTopWidth: 1, borderStyle: 'dashed' },
  dish: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[3] },
  // Big enough to read from the stove.
  name: { flex: 1, minWidth: 0, fontSize: 18, lineHeight: 24, fontFamily: fontFamily.strong },
  qty: {
    fontSize: 18,
    lineHeight: 24,
    fontFamily: fontFamily.strong,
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
