import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { MenuCategory, MenuDesignPreset, MenuItem, VenuePublic } from '@/lib/api/types';
import { sortDishes, type FullMenuStyle } from '@/lib/menuStyle';
import { DEFAULT_CURRENCY } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { guestFont, useTheme } from '@/ui/theme';
import { DishCard } from './DishCard';
import { DishCleanRow } from './DishCleanRow';
import { DishTemplateCard } from './DishTemplateCard';
import { MenuTemplateHeader } from './MenuTemplateHeader';
import { presetLayout, type MenuCardLayout } from './menuPreset';

const FALLBACK_CATS: MenuCategory[] = [
  { id: 'c-mains', name: { en: 'Mains' }, kind: 'food', position: 0, hidden: false },
  { id: 'c-sides', name: { en: 'Sides' }, kind: 'food', position: 1, hidden: false },
  { id: 'c-drinks', name: { en: 'Drinks' }, kind: 'drinks', position: 2, hidden: false },
];

const FALLBACK_DISHES: MenuItem[] = [
  {
    id: 'p1',
    categoryId: 'c-mains',
    name: { en: 'Jollof Rice & Chicken' },
    description: { en: 'Smoky party jollof with grilled chicken and shito' },
    pricePesewas: 6500,
    available: true,
    badges: ['popular'],
    dietary: [],
    allergens: [],
    modifierGroups: [],
    position: 0,
  },
  {
    id: 'p2',
    categoryId: 'c-mains',
    name: { en: 'Banku & Tilapia' },
    description: { en: 'Charcoal-grilled tilapia with fresh banku and pepper' },
    pricePesewas: 9500,
    available: true,
    badges: [],
    dietary: [],
    allergens: [],
    modifierGroups: [],
    position: 1,
  },
  {
    id: 'p3',
    categoryId: 'c-sides',
    name: { en: 'Spiced Kelewele' },
    description: { en: 'Crispy spiced ripe plantain cubes with roasted peanuts' },
    pricePesewas: 3000,
    available: true,
    badges: [],
    dietary: [],
    allergens: [],
    modifierGroups: [],
    position: 2,
  },
  {
    id: 'p4',
    categoryId: 'c-drinks',
    name: { en: 'Chilled Sobolo' },
    description: { en: 'Hibiscus drink brewed with pineapple and ginger' },
    pricePesewas: 1800,
    available: true,
    badges: [],
    dietary: [],
    allergens: [],
    modifierGroups: [],
    position: 3,
  },
];

/**
 * Live mobile-first owner preview of any of the four guest menu templates across Website Menu and
 * Table Menu. Uses the exact same MenuTemplateHeader and dish card components as guests see.
 */
export function MenuTemplatePreview({
  venue,
  categories,
  dishes,
  preset,
  layout,
  itemSort = 'manual',
  channel,
  tableCode = '12',
  inPhone = false,
  onBackToTableHome,
}: {
  venue: VenuePublic;
  categories?: readonly MenuCategory[];
  dishes?: readonly MenuItem[];
  preset: MenuDesignPreset;
  layout?: MenuCardLayout;
  itemSort?: FullMenuStyle['itemSort'];
  channel: 'website' | 'table';
  tableCode?: string;
  /** Inside the iPhone preview frame: keeps full-bleed art while clearing the Dynamic Island. */
  inPhone?: boolean;
  onBackToTableHome?: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const { look, columns, spec } = presetLayout(preset, 360, true, layout);
  const dark = theme.scheme === 'dark';
  const pageBg = spec.tintPage && !dark ? theme.tint : theme.bg;
  const currency = venue.currency ?? DEFAULT_CURRENCY;

  const liveCats = (categories ?? []).filter((c) => !c.hidden);
  const liveDishes = (dishes ?? []).filter((d) => !d.hidden);
  const shownCats = liveCats.length > 0 ? liveCats : FALLBACK_CATS;
  const shownDishes = sortDishes(liveDishes.length > 0 ? liveDishes : FALLBACK_DISHES, itemSort);
  const activeCat =
    selectedCat === 'all' || shownCats.some((c) => c.id === selectedCat) ? selectedCat : 'all';

  // Group dishes by their true category so "All" never renders Drinks under "Mains".
  const sectionsToRender: { id: string; title: string; items: MenuItem[] }[] = [];
  let remaining = 6;
  const catsForView = activeCat === 'all' ? shownCats : shownCats.filter((c) => c.id === activeCat);
  for (const cat of catsForView) {
    if (remaining <= 0) break;
    const catDishes = shownDishes.filter((d) => d.categoryId === cat.id).slice(0, remaining);
    if (catDishes.length > 0) {
      sectionsToRender.push({ id: cat.id, title: cat.name.en, items: catDishes });
      remaining -= catDishes.length;
    }
  }

  const tabs = [
    { id: 'all', label: t('menu.allSections') },
    ...shownCats.map((c) => ({ id: c.id, label: c.name.en })),
  ];
  const padH = tokens.space[3];
  const headingColor = look === 'clean_list' ? theme.text : theme.ink;
  const noop = () => undefined;

  const renderCard = (item: MenuItem) => {
    const common = { item, currency, onOpen: noop, onAdd: noop, back: null };
    if (look === 'clean_list') return <DishCleanRow key={item.id} {...common} />;
    if (look === 'elevated_card') return <DishTemplateCard key={item.id} {...common} />;
    return <DishCard key={item.id} {...common} compact={columns > 1} />;
  };

  return (
    <View style={[styles.root, { backgroundColor: pageBg }]}>
      <MenuTemplateHeader
        venue={venue}
        preset={preset}
        tableCode={channel === 'table' ? tableCode : null}
        wide={false}
        inPhone={inPhone}
        pageBg={pageBg}
        onBack={channel === 'table' ? onBackToTableHome : undefined}
        onInfo={channel === 'website' ? undefined : undefined}
        onSearch={undefined}
        onShare={undefined}
        onToggleTheme={undefined}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.chips, { paddingHorizontal: padH }]}
      >
        {tabs.map((tab) => {
          const on = tab.id === activeCat;
          const radius = spec.chipStyle === 'square' ? tokens.radius.md : tokens.radius.full;
          const borderColor = on
            ? theme.fill
            : spec.chipStyle === 'accent_pill'
              ? theme.ink
              : theme.line;
          return (
            <Pressable
              key={tab.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              // React Native Web doesn't map accessibilityState.selected to aria-selected.
              aria-selected={on}
              onPress={() => setSelectedCat(tab.id)}
              style={[
                styles.chip,
                {
                  borderRadius: radius,
                  borderColor,
                  backgroundColor: on ? theme.fill : theme.surface,
                },
              ]}
            >
              <Text
                variant="caption"
                numberOfLines={1}
                style={{
                  color: on ? theme.onFill : theme.text,
                  fontFamily: on ? guestFont.strong : guestFont.regular,
                }}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={[styles.body, { paddingHorizontal: padH }]} pointerEvents="none">
        {sectionsToRender.map((section) => {
          const rows: MenuItem[][] = [];
          for (let i = 0; i < section.items.length; i += columns) {
            rows.push(section.items.slice(i, i + columns));
          }
          return (
            <View key={section.id} style={styles.sectionBlock}>
              <Text
                variant="title"
                style={[
                  styles.sectionHeading,
                  { color: headingColor, fontFamily: theme.fonts.strong },
                ]}
              >
                {section.title}
              </Text>
              <View style={styles.list}>
                {rows.map((chunk) => (
                  <View key={chunk.map((c) => c.id).join('|')} style={styles.row}>
                    {chunk.map(renderCard)}
                    {Array.from({ length: columns - chunk.length }, (_, idx) => (
                      <View key={`gap-${idx}`} style={styles.filler} />
                    ))}
                  </View>
                ))}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexGrow: 1, paddingBottom: tokens.space[6] },
  chips: { gap: 6, paddingTop: tokens.space[3], paddingBottom: tokens.space[2] },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { paddingTop: tokens.space[2], gap: tokens.space[4] },
  sectionBlock: { gap: tokens.space[2] + 2 },
  sectionHeading: { fontSize: 16, lineHeight: 22 },
  list: { gap: tokens.space[2] + 2 },
  row: { flexDirection: 'row', gap: tokens.space[2] + 2 },
  filler: { flex: 1 },
});
