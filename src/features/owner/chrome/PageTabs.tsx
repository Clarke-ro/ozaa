import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';

export type PageTab<T extends string> = {
  id: T;
  label: string;
  /** A small grey number after the label: how many are in it. */
  count?: number;
};

/**
 * Slim tabs under a page title: the parts of a page (the settings pages) or its filters (the
 * Menu's sections, each with its dish count). The open
 * tab is bold with a dark line under it; one thin line runs under them all (Clarke's Chowdeck
 * screens, 30 Nov 2026). They scroll sideways when they don't fit a phone.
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
              <Text
                style={[
                  styles.label,
                  on ? styles.on : null,
                  { color: on ? theme.text : theme.muted },
                ]}
              >
                {tab.label}
                {tab.count != null ? (
                  <Text style={[styles.count, { color: theme.meta }]}>{`  ${tab.count}`}</Text>
                ) : null}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  rule: { borderBottomWidth: 1 },
  row: { gap: tokens.space[6] + tokens.space[1] },
  // 44 px tall to tap; the 2 px line sits on the row's own thin line.
  tab: {
    minHeight: 44,
    justifyContent: 'flex-end',
    paddingBottom: tokens.space[3] - 2,
    paddingHorizontal: 2,
    borderBottomWidth: 2,
    marginBottom: -1,
  },
  label: { fontSize: 15, lineHeight: 20, fontFamily: fontFamily.regular },
  on: { fontFamily: fontFamily.strong },
  count: { fontSize: 13, fontFamily: fontFamily.regular, fontVariant: ['tabular-nums'] },
});
