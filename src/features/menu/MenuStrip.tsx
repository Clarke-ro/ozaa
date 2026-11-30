import { ScrollView, StyleSheet, View } from 'react-native';
import type { ReactNode } from 'react';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';

/** A titled row of cards that scrolls sideways, above the menu (Special offers, Most ordered). */
export function MenuStrip({
  title,
  mark,
  big = false,
  children,
}: {
  title: string;
  /** A small mark after the title, e.g. the offers' % badge. */
  mark?: ReactNode;
  /** The online page's bigger section titles. */
  big?: boolean;
  children: ReactNode;
}) {
  return (
    <View style={[styles.section, big && styles.sectionBig]}>
      <View style={styles.heading}>
        <Text variant={big ? 'display-m' : 'title'} accessibilityRole="header">
          {title}
        </Text>
        {mark}
      </View>
      <ScrollView
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: tokens.space[3], paddingTop: tokens.space[2] },
  sectionBig: { paddingTop: tokens.space[4] },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    paddingHorizontal: tokens.grid.mobile.margin,
  },
  row: { gap: tokens.space[3], paddingHorizontal: tokens.grid.mobile.margin },
});
