import { Children, createContext, isValidElement, useContext, type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { useTheme } from '@/ui/theme';
import { cardStyle } from './cardStyle';

const InListCard = createContext(false);

/**
 * One list as one white card, with a thin line between its rows (Clarke, 1 Dec 2026: similar
 * things grouped cleanly in one card, not a stack of floating cards). Rows inside drop their own
 * card look through `useRowCard`.
 */
export function ListCard({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <InListCard.Provider value>
      <View style={[cardStyle(theme), styles.card]}>
        {rows.map((row, index) => (
          <View
            key={row.key ?? index}
            style={index > 0 ? [styles.ruled, { borderTopColor: theme.line }] : undefined}
          >
            {row}
          </View>
        ))}
      </View>
    </InListCard.Provider>
  );
}

/** A row's own card look: the usual card on its own, nothing when it sits in a `ListCard`. */
export function useRowCard(): ViewStyle | null {
  const theme = useTheme();
  return useContext(InListCard) ? null : cardStyle(theme);
}

const styles = StyleSheet.create({
  // Rows keep their own padding; the card clips their pressed colour to its corners.
  card: { overflow: 'hidden' },
  ruled: { borderTopWidth: StyleSheet.hairlineWidth },
});
