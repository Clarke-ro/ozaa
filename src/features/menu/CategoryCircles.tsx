import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { UtensilsCrossed } from 'lucide-react-native';
import type { Image, MenuCategory } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { guestFont, useTheme } from '@/ui/theme';

const SIZE = 88;

/**
 * "Full menu" on the online page, laid out like a storefront (Clarke, 2026-11-30): the sections
 * as round photos in a row that scrolls sideways, each named under it, then how many dishes
 * there are. A circle jumps to its section; the photo is the section's first dish.
 */
export function CategoryCircles({
  sections,
  photoOf,
  count,
  onSection,
}: {
  sections: MenuCategory[];
  photoOf: (sectionId: string) => Image | null;
  count: number;
  onSection: (id: string) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  if (sections.length === 0) return null;
  return (
    <View style={styles.wrap}>
      <Text variant="display-m" accessibilityRole="header" style={styles.pad}>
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
          return (
            <Pressable
              key={section.id}
              accessibilityRole="button"
              accessibilityLabel={section.name.en}
              onPress={() => onSection(section.id)}
              style={({ pressed }) => [styles.item, pressed && { opacity: 0.7 }]}
            >
              <View style={[styles.circle, { backgroundColor: theme.tint }]}>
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
  wrap: { gap: tokens.space[3], paddingTop: tokens.space[4] },
  pad: { paddingHorizontal: tokens.grid.mobile.margin },
  row: { gap: tokens.space[3], paddingHorizontal: tokens.grid.mobile.margin },
  item: { width: SIZE + 8, alignItems: 'center', gap: tokens.space[2] },
  circle: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { textAlign: 'center', fontFamily: guestFont.strong },
});
