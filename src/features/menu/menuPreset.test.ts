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

describe('presetColumns & presetLayout (mobile-first + layout override)', () => {
  it('keeps guest menus mobile-first (at most 2 columns even on wide desktop screens)', () => {
    expect(presetColumns('studio_plate', 390, true)).toBe(2);
    expect(presetColumns('studio_plate', 1440, true)).toBe(2);
    expect(presetLayout('studio_plate', 390, false).view).toBe('grid');
  });

  it('defaults Clean List, Classic Sheet and Signature Card to 1-column mobile-first list', () => {
    for (const preset of ['quick_order', 'editorial', 'showcase'] as const) {
      expect(presetColumns(preset, 390, true)).toBe(1);
      expect(presetColumns(preset, 1440, true)).toBe(1);
      expect(presetLayout(preset, 1280, true).view).toBe('list');
    }
  });

  it('honors explicit layout="grid" or layout="list" on any template', () => {
    const cleanGrid = presetLayout('quick_order', 390, true, 'grid');
    expect(cleanGrid.view).toBe('grid');
    expect(cleanGrid.columns).toBe(2);
    expect(cleanGrid.look).toBe('plate');

    const photoList = presetLayout('studio_plate', 390, true, 'list');
    expect(photoList.view).toBe('list');
    expect(photoList.columns).toBe(1);
    expect(photoList.look).toBe('elevated_card');

    const editorialGrid = presetLayout('editorial', 540, true, 'grid');
    expect(editorialGrid.view).toBe('grid');
    expect(editorialGrid.columns).toBe(2);
    expect(editorialGrid.look).toBe('plate');
  });
});
