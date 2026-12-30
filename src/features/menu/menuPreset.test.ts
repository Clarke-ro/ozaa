import { MENU_PRESETS, presetColumns, presetLayout, presetSpec } from './menuPreset';

describe('MENU_PRESETS', () => {
  it('lists the four menu templates in display order', () => {
    expect(MENU_PRESETS).toEqual(['studio_plate', 'quick_order', 'editorial', 'showcase']);
  });
});

describe('presetSpec', () => {
  it('maps Photo Grid (studio_plate) to rounded banner, pill chips and photo-top cards', () => {
    expect(presetSpec('studio_plate')).toEqual({
      preset: 'studio_plate',
      look: 'plate',
      headerStyle: 'rounded_banner',
      metaStyle: 'inline',
      chipStyle: 'pill',
      tintPage: true,
    });
  });

  it('maps Clean List (quick_order) to top bar header, square chips and clean rows', () => {
    expect(presetSpec('quick_order')).toEqual({
      preset: 'quick_order',
      look: 'clean_list',
      headerStyle: 'top_bar',
      metaStyle: 'inline',
      chipStyle: 'square',
      tintPage: false,
    });
  });

  it('maps Classic Sheet (editorial) to centered hero, inline meta, accent pills and elevated cards', () => {
    expect(presetSpec('editorial')).toEqual({
      preset: 'editorial',
      look: 'elevated_card',
      headerStyle: 'centered_hero',
      metaStyle: 'inline',
      chipStyle: 'accent_pill',
      tintPage: true,
    });
  });

  it('maps Signature Card (showcase) to seam logo, boxed 3-cell meta, accent pills and elevated cards', () => {
    expect(presetSpec('showcase')).toEqual({
      preset: 'showcase',
      look: 'elevated_card',
      headerStyle: 'seam_logo',
      metaStyle: 'boxed',
      chipStyle: 'accent_pill',
      tintPage: true,
    });
  });
});

describe('presetColumns & presetLayout', () => {
  it('Photo Grid uses 2 columns on mobile and expands on wider screens', () => {
    expect(presetColumns('studio_plate', 390, true)).toBe(2);
    expect(presetColumns('studio_plate', 800, true)).toBe(3);
    expect(presetColumns('studio_plate', 1400, true)).toBe(5);
    expect(presetLayout('studio_plate', 390, false).view).toBe('grid');
  });

  it('Clean List, Classic Sheet and Signature Card are 1 column on mobile and 2 columns on web', () => {
    for (const preset of ['quick_order', 'editorial', 'showcase'] as const) {
      expect(presetColumns(preset, 390, true)).toBe(1);
      expect(presetLayout(preset, 390, true).view).toBe('list');
      expect(presetColumns(preset, 768, true)).toBe(2);
      expect(presetLayout(preset, 1280, true).view).toBe('grid');
    }
  });
});
