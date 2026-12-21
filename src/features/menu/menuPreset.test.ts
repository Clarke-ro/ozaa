import { presetColumns, presetLook } from './menuPreset';

describe('presetLook', () => {
  it('studio plate keeps the venue list or grid on the table menu', () => {
    expect(presetLook('studio_plate', 'list', false)).toEqual({ view: 'list', look: 'row' });
    expect(presetLook('studio_plate', 'grid', false)).toEqual({ view: 'grid', look: 'plate' });
  });

  it('studio plate always shows cards on the online page', () => {
    expect(presetLook('studio_plate', 'list', true)).toEqual({ view: 'grid', look: 'plate' });
  });

  it('editorial and quick order are lists, whatever the layout says', () => {
    expect(presetLook('editorial', 'grid', true)).toEqual({ view: 'list', look: 'line' });
    expect(presetLook('quick_order', 'grid', false)).toEqual({ view: 'list', look: 'quick' });
  });

  it('showcase is always big cards', () => {
    expect(presetLook('showcase', 'list', false)).toEqual({ view: 'grid', look: 'feature' });
  });
});

describe('presetColumns', () => {
  it('showcase uses fewer, bigger columns', () => {
    expect(presetColumns('showcase', 390, true)).toBe(1);
    expect(presetColumns('showcase', 800, true)).toBe(2);
    expect(presetColumns('showcase', 1400, true)).toBe(3);
  });

  it('other presets keep the normal grid columns', () => {
    expect(presetColumns('studio_plate', 390, true)).toBe(2);
    expect(presetColumns('studio_plate', 1400, true)).toBe(5);
    expect(presetColumns('editorial', 1400, false)).toBe(3);
  });
});
