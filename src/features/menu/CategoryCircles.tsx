import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { UtensilsCrossed } from 'lucide-react-native';
import type { Image, MenuCategory } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { guestFont, useTheme } from '@/ui/theme';
import { useStoreLayout } from './storeLayout';

/**
 * "Full menu" on the online page, laid out like a storefront (Clarke, 2026-11-30): the sections
 * as round photos in a row that scrolls sideways, each named under it, then how many dishes
 * there are. A circle jumps to its section; the photo is the section's first dish.
 */
export function CategoryCircles({
  sections,
  photoOf,
  count,
  active,
  onSection,
}: {
  sections: MenuCategory[];
  photoOf: (sectionId: string) => Image | null;
  count: number;
  /** The section being read gets a ring in the venue colour. */
  active: string;
  onSection: (id: string) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { wide, heading } = useStoreLayout();
  if (sections.length === 0) return null;
  const size = wide ? 96 : 76;
  return (
    <View style={styles.wrap}>
      <Text variant="display-m" accessibilityRole="header" style={[styles.pad, heading]}>
        {t('menu.fullMenu')}
      </Text>
      <ScrollView
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {sections.map((section) => {
          const photo = photoOf(section.id);
          const on = section.id === active;
          return (
            <Pressable
              key={section.id}
              accessibilityRole="button"
              accessibilityLabel={section.name.en}
              accessibilityState={{ selected: on }}
              onPress={() => onSection(section.id)}
              style={({ pressed }) => [
                styles.item,
                { width: size + 8 },
                pressed && { opacity: 0.7 },
              ]}
            >
              <View
                style={[
                  styles.circle,
                  {
                    width: size,
                    height: size,
                    borderRadius: size / 2,
                    backgroundColor: theme.tint,
                  },
                  on && { borderWidth: 3, borderColor: theme.fill },
                ]}
              >
                {photo ? (
                  <VenueImage
                    url={photo.url}
                    alt=""
                    blurhash={photo.blurhash}
                    style={StyleSheet.absoluteFill}
                  />
                ) : (
                  <UtensilsCrossed size={26} color={theme.ink} />
                )}
              </View>
              <Text variant="caption" numberOfLines={2} style={styles.name}>
                {section.name.en}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <Text variant="body" style={[styles.pad, { color: theme.muted }]}>
        {t('menu.itemCount', { count })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: tokens.space[4], paddingTop: tokens.space[6] },
  pad: { paddingHorizontal: tokens.grid.mobile.margin },
  row: { gap: tokens.space[3], paddingHorizontal: tokens.grid.mobile.margin },
  item: { alignItems: 'center', gap: tokens.space[2] },
  circle: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { textAlign: 'center', fontFamily: guestFont.strong },
});
