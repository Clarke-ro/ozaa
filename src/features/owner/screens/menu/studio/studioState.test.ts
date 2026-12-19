import type { Image, MenuItem } from '@/lib/api/types';
import { filterStudioDishes, studioCounts, uncleanedRealPhotoIds } from './studioState';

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

const dishes = [
  dish('raw', { url: 'https://img.test/raw.jpg', width: 800, height: 800 }),
  dish('cut', {
    url: 'https://img.test/cut.webp',
    width: 1024,
    height: 1024,
    cutout: true,
    originalUrl: 'https://img.test/raw2.jpg',
  }),
  dish('sample', {
    url: 'https://img.test/sample.webp',
    width: 1024,
    height: 1024,
    cutout: true,
    sample: true,
  }),
  dish('empty', null),
];

describe('studioState', () => {
  it('counts dishes across Photo Studio buckets accurately', () => {
    expect(studioCounts(dishes)).toEqual({
      all: 4,
      needsCutout: 1,
      cleaned: 2,
      missing: 1,
    });
  });

  it('filters dishes by Photo Studio filter tab', () => {
    expect(filterStudioDishes(dishes, 'all').map((d) => d.id)).toEqual([
      'raw',
      'cut',
      'sample',
      'empty',
    ]);
    expect(filterStudioDishes(dishes, 'needs_cutout').map((d) => d.id)).toEqual(['raw']);
    expect(filterStudioDishes(dishes, 'cleaned').map((d) => d.id)).toEqual(['cut', 'sample']);
    expect(filterStudioDishes(dishes, 'missing').map((d) => d.id)).toEqual(['empty']);
  });

  it('picks only real non-cutout photos for batch Clean all', () => {
    expect(uncleanedRealPhotoIds(dishes)).toEqual(['raw']);
  });
});
