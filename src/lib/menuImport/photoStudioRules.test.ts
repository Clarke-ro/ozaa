import type { Image, MenuItem } from '@/lib/api/types';
import {
  canExportPhotoToChannel,
  filterItemsForAction,
  photoBadgeOf,
  usesTransparentCutout,
} from './photoStudioRules';

const dish = (id: string, photo: Image | null): MenuItem =>
  ({
    id,
    categoryId: 'cat_1',
    name: { en: id },
    description: { en: '' },
    pricePesewas: 5000,
    photo,
    available: true,
    dietary: [],
    badges: [],
    modifierGroups: [],
  }) as MenuItem;

describe('photoStudioRules', () => {
  it('selects real photos for cutout/retouch and photo-less dishes for sample generation', () => {
    const real = dish('itm_1', { url: 'https://img.test/1.webp', width: 800, height: 800 });
    const sample = dish('itm_2', {
      url: 'https://img.test/2.webp',
      width: 800,
      height: 800,
      sample: true,
    });
    const empty = dish('itm_3', null);

    expect(filterItemsForAction([real, sample, empty], 'cutout').map((d) => d.id)).toEqual([
      'itm_1',
    ]);
    expect(filterItemsForAction([real, sample, empty], 'retouch').map((d) => d.id)).toEqual([
      'itm_1',
    ]);
    expect(filterItemsForAction([real, sample, empty], 'sample').map((d) => d.id)).toEqual([
      'itm_3',
    ]);
  });

  it('classifies photo state badges accurately', () => {
    expect(photoBadgeOf(null)).toBe('missing');
    expect(photoBadgeOf({ url: 'https://img.test/a.webp', width: 100, height: 100 })).toBe(
      'original',
    );
    expect(
      photoBadgeOf({ url: 'https://img.test/a.webp', width: 100, height: 100, cutout: true }),
    ).toBe('cutout');
    expect(
      photoBadgeOf({
        url: 'https://img.test/a.webp',
        width: 100,
        height: 100,
        cutout: true,
        aiEdited: true,
      }),
    ).toBe('retouched');
    expect(
      photoBadgeOf({
        url: 'https://img.test/a.webp',
        width: 100,
        height: 100,
        sample: true,
      }),
    ).toBe('sample');
  });

  it('blocks sample photos from Chowdeck export unless explicitly allowed', () => {
    const sample: Image = { url: 'https://img.test/s.webp', width: 800, height: 800, sample: true };
    const realCutout: Image = {
      url: 'https://img.test/r.webp',
      width: 800,
      height: 800,
      cutout: true,
    };

    expect(canExportPhotoToChannel(sample, 'chowdeck', false)).toBe(false);
    expect(canExportPhotoToChannel(sample, 'chowdeck', true)).toBe(true);
    expect(canExportPhotoToChannel(sample, 'table', false)).toBe(true);
    expect(canExportPhotoToChannel(realCutout, 'chowdeck', false)).toBe(true);
  });

  it('detects transparent cutouts cleanly', () => {
    expect(usesTransparentCutout(null)).toBe(false);
    expect(usesTransparentCutout({ url: 'https://img.test/a.webp', width: 800, height: 800 })).toBe(
      false,
    );
    expect(
      usesTransparentCutout({
        url: 'https://img.test/a.webp',
        width: 800,
        height: 800,
        cutout: true,
      }),
    ).toBe(true);
  });
});
