import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { MenuCategory, MenuDesignPreset, MenuItem, VenuePublic } from '@/lib/api/types';
import { DEFAULT_CURRENCY } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { guestFont, useTheme } from '@/ui/theme';
import { DishCard } from './DishCard';
import { DishCleanRow } from './DishCleanRow';
import { DishTemplateCard } from './DishTemplateCard';
import { MenuTemplateHeader } from './MenuTemplateHeader';
import { presetLayout } from './menuPreset';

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
 * Live owner preview of any of the four guest menu templates across Website Menu and Table Menu,
 * Mobile and Web. Uses the exact same MenuTemplateHeader and dish card components as guests see.
 */
export function MenuTemplatePreview({
  venue,
  categories,
  dishes,
  preset,
  channel,
  device = 'mobile',
  tableCode = '12',
  onBackToTableHome,
}: {
  venue: VenuePublic;
  categories?: readonly MenuCategory[];
  dishes?: readonly MenuItem[];
  preset: MenuDesignPreset;
  channel: 'website' | 'table';
  device?: 'mobile' | 'web';
  tableCode?: string;
  onBackToTableHome?: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const wide = device === 'web';
  const simWidth = wide ? 860 : 360;
  const { look, columns, spec } = presetLayout(preset, simWidth, true);
  const dark = theme.scheme === 'dark';
  const pageBg = spec.tintPage && !dark ? theme.tint : theme.bg;
  const currency = venue.currency ?? DEFAULT_CURRENCY;

  const liveCats = (categories ?? []).filter((c) => !c.hidden);
  const liveDishes = (dishes ?? []).filter((d) => !d.hidden);
  const shownCats = liveCats.length > 0 ? liveCats : FALLBACK_CATS;
  const shownDishes = liveDishes.length > 0 ? liveDishes : FALLBACK_DISHES;
  const activeCat =
    selectedCat === 'all' || shownCats.some((c) => c.id === selectedCat) ? selectedCat : 'all';
  const visible =
    activeCat === 'all' ? shownDishes : shownDishes.filter((d) => d.categoryId === activeCat);
  const slice = visible.slice(0, wide ? 6 : 4);
  const sectionTitle =
    activeCat === 'all'
      ? (shownCats[0]?.name.en ?? t('menu.title'))
      : (shownCats.find((c) => c.id === activeCat)?.name.en ?? t('menu.title'));

  const tabs = [
    { id: 'all', label: t('menu.allSections') },
    ...shownCats.map((c) => ({ id: c.id, label: c.name.en })),
  ];
  const padH = wide ? tokens.space[5] : tokens.space[3];
  const headingColor = look === 'clean_list' ? theme.text : theme.ink;
  const noop = () => undefined;

  const renderCard = (item: MenuItem) => {
    const common = { item, currency, onOpen: noop, onAdd: noop, back: null };
    if (look === 'clean_list') return <DishCleanRow key={item.id} {...common} />;
    if (look === 'elevated_card') return <DishTemplateCard key={item.id} {...common} />;
    return <DishCard key={item.id} {...common} />;
  };

  const rows: MenuItem[][] = [];
  for (let i = 0; i < slice.length; i += columns) rows.push(slice.slice(i, i + columns));

  return (
    <View style={[styles.root, { backgroundColor: pageBg }]}>
      <MenuTemplateHeader
        venue={venue}
        preset={preset}
        tableCode={channel === 'table' ? tableCode : null}
        wide={wide}
        pageBg={pageBg}
        onBack={channel === 'table' ? (onBackToTableHome ?? noop) : undefined}
        onInfo={channel === 'website' ? noop : undefined}
        onSearch={noop}
        onShare={noop}
        onToggleTheme={noop}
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

      <View style={[styles.body, { paddingHorizontal: padH }]}>
        <Text
          variant="title"
          style={[styles.sectionHeading, { color: headingColor, fontFamily: theme.fonts.strong }]}
        >
          {sectionTitle}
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
  body: { paddingTop: tokens.space[2], gap: tokens.space[3] },
  sectionHeading: { fontSize: 16, lineHeight: 22 },
  list: { gap: tokens.space[2] + 2 },
  row: { flexDirection: 'row', gap: tokens.space[2] + 2 },
  filler: { flex: 1 },
});
