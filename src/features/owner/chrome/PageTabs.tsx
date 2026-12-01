import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';

export type PageTab<T extends string> = { id: T; label: string };

/**
 * Slim tabs under a page title: the parts of a page (the settings pages) or its filters (order
 * stages, the Menu's sections). As Clarke's Chowdeck example (1 Dec 2026): every label dark and
 * the same weight, a thick dark line under the open one, one thin line under them all, and no
 * counts. They scroll sideways when they don't fit a phone.
 */
export function PageTabs<T extends string>({
  label,
  tabs,
  value,
  onChange,
}: {
  /** Read out for the whole row, e.g. "Menu". */
  label: string;
  tabs: PageTab<T>[];
  value: T;
  onChange: (id: T) => void;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.rule, { borderBottomColor: theme.line }]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        accessibilityLabel={label}
        contentContainerStyle={styles.row}
      >
        {tabs.map((tab) => {
          const on = tab.id === value;
          return (
            <Pressable
              key={tab.id}
              accessibilityRole="tab"
              aria-selected={on}
              onPress={() => onChange(tab.id)}
              style={({ pressed }) => [
                styles.tab,
                { borderBottomColor: on ? theme.text : 'transparent' },
                pressed && { opacity: 0.6 },
              ]}
            >
              <Text style={[styles.label, { color: theme.text }]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  rule: { borderBottomWidth: 1 },
  row: { gap: tokens.space[4] },
  // 44 px tall to tap; the 3 px line sits on the row's own thin line and runs a little past the
  // words on each side.
  tab: {
    minHeight: 44,
    justifyContent: 'flex-end',
    paddingBottom: tokens.space[3] - 2,
    paddingHorizontal: tokens.space[2],
    borderBottomWidth: 3,
    marginBottom: -1,
  },
  label: { fontSize: 16, lineHeight: 22, fontFamily: fontFamily.regular },
});
