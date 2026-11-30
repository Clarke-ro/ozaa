import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { useStoreLayout } from './storeLayout';

/**
 * A titled row of cards that scrolls sideways, above the menu (Special offers, Most ordered).
 * On the online page (`big`) the title is large and two round arrows move the row a page at a
 * time, as on the design canvas.
 */
export function MenuStrip({
  title,
  mark,
  big = false,
  children,
}: {
  title: string;
  /** A small mark after the title, e.g. the offers' % badge. */
  mark?: ReactNode;
  /** The online page's bigger section titles, with arrows. */
  big?: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { heading } = useStoreLayout();
  const row = useRef<{ scrollTo: (options: { x: number; animated?: boolean }) => void } | null>(
    null,
  );
  const [x, setX] = useState(0);
  const [room, setRoom] = useState({ view: 0, content: 0 });
  const end = Math.max(0, room.content - room.view);
  const move = (direction: -1 | 1) =>
    row.current?.scrollTo({
      x: Math.min(end, Math.max(0, x + direction * room.view * 0.8)),
      animated: true,
    });
  const arrow = (direction: -1 | 1) => {
    const off = direction < 0 ? x <= 1 : x >= end - 1;
    const Icon = direction < 0 ? ArrowLeft : ArrowRight;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={direction < 0 ? t('menu.rowBack') : t('menu.rowMore')}
        accessibilityState={{ disabled: off }}
        disabled={off}
        onPress={() => move(direction)}
        style={[styles.arrow, { backgroundColor: theme.wash }]}
      >
        <Icon size={18} color={off ? theme.meta : theme.text} strokeWidth={2} />
      </Pressable>
    );
  };

  return (
    <View style={[styles.section, big && styles.sectionBig]}>
      <View style={styles.heading}>
        <Text
          variant={big ? 'display-m' : 'title'}
          accessibilityRole="header"
          style={big ? heading : null}
        >
          {title}
        </Text>
        {mark}
        {big && end > 0 ? (
          <View style={styles.arrows}>
            {arrow(-1)}
            {arrow(1)}
          </View>
        ) : null}
      </View>
      <ScrollView
        ref={(node) => {
          row.current = node ? { scrollTo: (options) => node.scrollTo(options) } : null;
        }}
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={(event) => setX(event.nativeEvent.contentOffset.x)}
        onLayout={(event) => {
          const view = event.nativeEvent.layout.width;
          setRoom((r) => (r.view === view ? r : { ...r, view }));
        }}
        onContentSizeChange={(content) =>
          setRoom((r) => (r.content === content ? r : { ...r, content }))
        }
        contentContainerStyle={[styles.row, big && styles.rowBig]}
      >
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: tokens.space[3], paddingTop: tokens.space[2] },
  sectionBig: { gap: tokens.space[4], paddingTop: tokens.space[6] },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    paddingHorizontal: tokens.grid.mobile.margin,
  },
  arrows: { marginStart: 'auto', flexDirection: 'row', gap: tokens.space[2] },
  arrow: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { gap: tokens.space[3], paddingHorizontal: tokens.grid.mobile.margin },
  rowBig: { gap: tokens.space[4] },
});
