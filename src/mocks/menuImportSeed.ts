import type {
  Menu,
  MenuImportItem,
  MenuImportModifierGroup,
  MenuImportQuestion,
  PhotoStudioAllowance,
} from '@/lib/api/types';
import { matchExistingDuplicates } from '@/lib/menuImport/mergeImportItems';
import { sampleMedia, type SampleMediaKey } from './media';

export function defaultPhotoAllowance(): PhotoStudioAllowance {
  return {
    cutoutsRemaining: 200,
    cutoutsLimit: 200,
    retouchesRemaining: 40,
    retouchesLimit: 40,
    samplesRemaining: 25,
    samplesLimit: 25,
  };
}

const SAMPLE_DISH_MEDIA: readonly SampleMediaKey[] = [
  'img/jollof.jpg',
  'img/waakye.jpg',
  'img/banku-tilapia.jpg',
  'img/kelewele.jpg',
  'img/fufu.jpg',
  'img/redred.jpg',
  'img/sobolo.jpg',
  'img/kenkey.jpg',
];

/** Picks a bundled sample dish photo URL that resolveMedia maps to a real local asset. */
export function sampleDishPhotoUrl(name: string, index: number): string {
  const lower = name.toLowerCase();
  let key: SampleMediaKey = SAMPLE_DISH_MEDIA[index % SAMPLE_DISH_MEDIA.length]!;
  if (lower.includes('jollof')) key = 'img/jollof.jpg';
  else if (lower.includes('waakye')) key = 'img/waakye.jpg';
  else if (lower.includes('banku') || lower.includes('tilapia') || lower.includes('fish'))
    key = 'img/banku-tilapia.jpg';
  else if (lower.includes('kelewele') || lower.includes('plantain')) key = 'img/kelewele.jpg';
  else if (lower.includes('fufu') || lower.includes('soup')) key = 'img/fufu.jpg';
  else if (lower.includes('red') || lower.includes('beans')) key = 'img/redred.jpg';
  else if (lower.includes('sobolo') || lower.includes('drink') || lower.includes('juice'))
    key = 'img/sobolo.jpg';
  else if (lower.includes('kenkey')) key = 'img/kenkey.jpg';
  return `https://mock.cravins.app/media/${key}`;
}

/**
 * In mock mode, swaps `img/jollof.jpg` to `img/jollof-2.jpg` when a cleaner variant exists
 * so the Before/After comparison slider displays two distinct bundled photos.
 */
export function studioVariantUrl(originalUrl: string): string {
  const marker = '/media/';
  const idx = originalUrl.indexOf(marker);
  if (idx < 0) return originalUrl;
  const key = originalUrl.slice(idx + marker.length);
  const alt = key.replace(/\.jpg$/, '-2.jpg');
  if (alt !== key && alt in sampleMedia) {
    return `${originalUrl.slice(0, idx + marker.length)}${alt}`;
  }
  return originalUrl;
}

/** Builds a realistic Ghanaian restaurant draft for file/photo/URL imports in mock mode. */
export function sampleFileOrUrlDraft(
  sourceLabel: string,
  existingMenu: Menu | undefined,
): {
  items: MenuImportItem[];
  modifierGroups: MenuImportModifierGroup[];
  questions: MenuImportQuestion[];
} {
  const existingFirst = existingMenu?.items[0]?.name.en ?? 'Jollof Rice with Grilled Chicken';

  const modifierGroups: MenuImportModifierGroup[] = [
    {
      key: 'mg_protein',
      name: 'Protein choice',
      min: 0,
      max: 1,
      options: [
        { name: 'Grilled Chicken', pricePesewas: 2500 },
        { name: 'Chargrilled Beef', pricePesewas: 3000 },
        { name: 'Fried Fish', pricePesewas: 3500 },
      ],
      existingGroupId: null,
      itemKeys: ['imp_1', 'imp_2'],
    },
    {
      key: 'mg_spice',
      name: 'Spice level',
      min: 0,
      max: 1,
      options: [
        { name: 'Mild', pricePesewas: 0 },
        { name: 'Medium shito', pricePesewas: 0 },
        { name: 'Extra hot', pricePesewas: 0 },
      ],
      existingGroupId:
        existingMenu?.modifierGroups?.find((g) => g.name.en.toLowerCase().includes('spice'))?.id ??
        null,
      itemKeys: ['imp_1', 'imp_3', 'imp_4'],
    },
  ];

  const rawItems: MenuImportItem[] = [
    {
      key: 'imp_1',
      categoryName: 'Mains',
      name: existingFirst,
      description: 'Smoky firewood jollof served with shito and crisp coleslaw.',
      pricePesewas: 6800,
      dietary: [],
      modifierGroupKeys: ['mg_protein', 'mg_spice'],
      confidence: 'high',
      flagReason: null,
      duplicateOfItemId: null,
      mergeAction: 'create',
      sourceRef: `${sourceLabel} · p.1`,
      selected: true,
    },
    {
      key: 'imp_2',
      categoryName: 'Mains',
      name: 'Waakye Special',
      description: 'Rice and black-eyed beans with gari, talia, egg, and wele.',
      pricePesewas: 5500,
      dietary: [],
      modifierGroupKeys: ['mg_protein'],
      confidence: 'high',
      flagReason: null,
      duplicateOfItemId: null,
      mergeAction: 'create',
      sourceRef: `${sourceLabel} · p.1`,
      selected: true,
    },
    {
      key: 'imp_3',
      categoryName: 'Grills',
      name: 'Whole Grilled Tilapia & Banku',
      description: 'Fresh Volta tilapia marinated in ginger, garlic, and pepper.',
      pricePesewas: null,
      dietary: [],
      modifierGroupKeys: ['mg_spice'],
      confidence: 'low',
      flagReason: 'Price was blurry on menu photo',
      duplicateOfItemId: null,
      mergeAction: 'create',
      sourceRef: `${sourceLabel} · p.2`,
      selected: true,
    },
    {
      key: 'imp_4',
      categoryName: 'Sides',
      name: 'Spiced Kelewele',
      description: 'Ripe fried plantain cubes tossed with ginger, clove, and roasted peanuts.',
      pricePesewas: 3000,
      dietary: ['vegan'],
      modifierGroupKeys: ['mg_spice'],
      confidence: 'high',
      flagReason: null,
      duplicateOfItemId: null,
      mergeAction: 'create',
      sourceRef: `${sourceLabel} · p.2`,
      selected: true,
    },
    {
      key: 'imp_5',
      categoryName: 'Drinks',
      name: 'Chilled Ginger Sobolo',
      description: 'House-brewed hibiscus drink with fresh pineapple and clove.',
      pricePesewas: 1800,
      dietary: ['vegan'],
      modifierGroupKeys: [],
      confidence: 'high',
      flagReason: null,
      duplicateOfItemId: null,
      mergeAction: 'create',
      sourceRef: `${sourceLabel} · p.2`,
      selected: true,
    },
  ];

  const questions: MenuImportQuestion[] = [
    {
      id: 'q_protein',
      prompt: 'Link "Protein choice" as one shared add-on group across rice dishes?',
      kind: 'modifier_choice',
      options: [
        { id: 'shared', label: 'Yes, share across dishes' },
        { id: 'separate', label: 'Keep dishes without add-ons' },
      ],
      answerId: null,
    },
  ];

  return {
    items: matchExistingDuplicates(rawItems, existingMenu),
    modifierGroups,
    questions,
  };
}
