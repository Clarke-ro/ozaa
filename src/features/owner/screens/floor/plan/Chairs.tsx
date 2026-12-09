import { StyleSheet, View } from 'react-native';
import type { ChairSide } from './chairLayout';

// Chair size from the picture: a short wide block along a table's top and bottom, turned on its
// side at the ends.
const LONG = 16;
const SHORT = 10;
const GAP = 8;

/**
 * The chairs on one side of a table. Taken chairs are solid in the table's colour; empty ones
 * are grey outlines. Decorative: the table itself says how many people are there.
 */
export function Chairs({
  side,
  count,
  taken,
  colour,
  freeColour,
}: {
  side: ChairSide;
  count: number;
  /** How many of these chairs have someone on them. */
  taken: number;
  colour: string;
  freeColour: string;
}) {
  if (count === 0) return null;
  const across = side === 'top' || side === 'bottom';
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.line, { flexDirection: across ? 'row' : 'column' }]}
    >
      {Array.from({ length: count }, (_, index) => {
        const full = index < taken;
        return (
          <View
            key={index}
            style={[
              styles.chair,
              across ? styles.across : styles.down,
              full ? { backgroundColor: colour } : { borderColor: freeColour, borderWidth: 1.5 },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { gap: GAP, alignItems: 'center', justifyContent: 'center' },
  chair: { borderRadius: 3 },
  across: { width: LONG, height: SHORT },
  down: { width: SHORT, height: LONG },
});
