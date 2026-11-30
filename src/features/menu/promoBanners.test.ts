import { promoBanners } from './promoBanners';

const dish = (id: string, extra: Record<string, unknown> = {}) =>
  ({
    id,
    categoryId: 'cat_1',
    pricePesewas: 5000,
    available: true,
    hidden: false,
    ...extra,
  }) as never;
const now = Date.parse('2026-11-30T12:00:00Z');
const offer = (id: string, extra: Record<string, unknown> = {}) =>
  ({ id, title: { en: `Offer ${id}` }, ...extra }) as never;

test('no offers: no banners', () => {
  expect(promoBanners([dish('a')], [], now)).toEqual([]);
});

test('an offer for a dish shows with that dish; a general offer shows on its own', () => {
  const banners = promoBanners(
    [dish('a')],
    [offer('o1', { menuItemId: 'a', detail: { en: 'Second plate half price' } }), offer('o2')],
    now,
  );
  expect(banners).toEqual([
    {
      id: 'o1',
      title: 'Offer o1',
      detail: 'Second plate half price',
      item: expect.objectContaining({ id: 'a' }),
      endsAt: null,
    },
    { id: 'o2', title: 'Offer o2', detail: null, item: null, endsAt: null },
  ]);
});

test('ended offers and offers for dishes guests cannot order stay out', () => {
  const banners = promoBanners(
    [dish('a', { available: false }), dish('b', { hidden: true })],
    [
      offer('gone', { endsAt: '2026-11-29T12:00:00Z' }),
      offer('soldout', { menuItemId: 'a' }),
      offer('hidden', { menuItemId: 'b' }),
      offer('missing', { menuItemId: 'zzz' }),
      offer('soon', { endsAt: '2026-12-01T12:00:00Z' }),
    ],
    now,
  );
  expect(banners.map((b) => b.id)).toEqual(['soon']);
});
