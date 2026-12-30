import type { MenuDesignPreset } from '@/lib/api/types';
import { menuColumns } from './guestMenu';

/**
 * The four guest menu templates in display order:
 * - studio_plate: Photo Grid (default)
 * - quick_order: Clean List
 * - editorial: Classic Sheet
 * - showcase: Signature Card
 */
export const MENU_PRESETS: readonly MenuDesignPreset[] = [
  'studio_plate',
  'quick_order',
  'editorial',
  'showcase',
];

/**
 * How one dish card/row is drawn:
 * - plate: Photo Grid card with top photo, description, accent price and + Add (DishCard)
 * - clean_list: Clean List row with square left photo, description and right accent price (DishCleanRow)
 * - elevated_card: Classic Sheet & Signature Card elevated horizontal card with + button (DishTemplateCard)
 */
export type DishLook = 'plate' | 'clean_list' | 'elevated_card';

export type TemplateHeaderStyle = 'rounded_banner' | 'top_bar' | 'centered_hero' | 'seam_logo';
export type TemplateMetaStyle = 'inline' | 'boxed';
export type TemplateChipStyle = 'pill' | 'square' | 'accent_pill';

export type MenuPresetSpec = {
  preset: MenuDesignPreset;
  look: DishLook;
  headerStyle: TemplateHeaderStyle;
  metaStyle: TemplateMetaStyle;
  chipStyle: TemplateChipStyle;
  /** Subtle warm/accent page wash in light mode when the template uses tinted cards/canvas. */
  tintPage: boolean;
};

const SPECS: Record<MenuDesignPreset, MenuPresetSpec> = {
  studio_plate: {
    preset: 'studio_plate',
    look: 'plate',
    headerStyle: 'rounded_banner',
    metaStyle: 'inline',
    chipStyle: 'pill',
    tintPage: true,
  },
  quick_order: {
    preset: 'quick_order',
    look: 'clean_list',
    headerStyle: 'top_bar',
    metaStyle: 'inline',
    chipStyle: 'square',
    tintPage: false,
  },
  editorial: {
    preset: 'editorial',
    look: 'elevated_card',
    headerStyle: 'centered_hero',
    metaStyle: 'inline',
    chipStyle: 'accent_pill',
    tintPage: true,
  },
  showcase: {
    preset: 'showcase',
    look: 'elevated_card',
    headerStyle: 'seam_logo',
    metaStyle: 'boxed',
    chipStyle: 'accent_pill',
    tintPage: true,
  },
};

export function presetSpec(preset: MenuDesignPreset): MenuPresetSpec {
  return SPECS[preset] ?? SPECS.studio_plate;
}

/**
 * Responsive columns for both Website Menu and Table Menu:
 * - Photo Grid: 2 cols on phones, expanding up to 5 on wide storefront web.
 * - Clean List, Classic Sheet & Signature Card: 1 col mobile-first, 2 cols on tablets/web.
 */
export function presetColumns(preset: MenuDesignPreset, width: number, store: boolean): number {
  if (preset === 'studio_plate') return menuColumns(width, store);
  return width >= 768 ? 2 : 1;
}

/** Full resolved layout for a menu preset at a given viewport width. */
export function presetLayout(
  preset: MenuDesignPreset,
  width: number,
  store: boolean,
): { view: 'list' | 'grid'; look: DishLook; columns: number; spec: MenuPresetSpec } {
  const spec = presetSpec(preset);
  const columns = presetColumns(preset, width, store);
  return {
    view: columns > 1 ? 'grid' : 'list',
    look: spec.look,
    columns,
    spec,
  };
}
