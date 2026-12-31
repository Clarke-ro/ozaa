import type { MenuDesignPreset, MenuStyle } from '@/lib/api/types';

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
export type MenuCardLayout = NonNullable<MenuStyle['layout']>;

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
 * Default layout for each template when the owner has not explicitly overridden List vs Grid.
 * Photo Grid defaults to 2-column grid; Clean List, Classic Sheet and Signature Card default to
 * single-column mobile-first list.
 */
export function defaultLayoutForPreset(preset: MenuDesignPreset): MenuCardLayout {
  return preset === 'studio_plate' ? 'grid' : 'list';
}

/**
 * Mobile-first column count for Website Menu, Table Menu and Owner Previews (Clarke, 31 Dec 2026):
 * Guest menus always keep a mobile-first column width even on desktop, so Grid uses 2 crisp
 * columns and List uses 1 full-width column.
 */
export function presetColumns(
  preset: MenuDesignPreset,
  _width: number,
  _store: boolean,
  layout?: MenuCardLayout,
): number {
  const chosen = layout ?? defaultLayoutForPreset(preset);
  return chosen === 'grid' ? 2 : 1;
}

/** Full resolved layout for a menu preset and optional List/Grid layout choice. */
export function presetLayout(
  preset: MenuDesignPreset,
  width: number,
  store: boolean,
  layout?: MenuCardLayout,
): { view: MenuCardLayout; look: DishLook; columns: number; spec: MenuPresetSpec } {
  const spec = presetSpec(preset);
  const view = layout ?? defaultLayoutForPreset(preset);
  const columns = presetColumns(preset, width, store, view);
  // Grid always renders top-photo cards; List uses the template's horizontal card style.
  const look: DishLook =
    view === 'grid' ? 'plate' : spec.look === 'clean_list' ? 'clean_list' : 'elevated_card';
  return {
    view,
    look,
    columns,
    spec,
  };
}
