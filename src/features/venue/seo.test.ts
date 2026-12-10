import type { Menu, VenuePublic } from '@/lib/api/types';
import { venueJsonLd, venueSeoMeta } from './seo';

const VENUE: VenuePublic = {
  id: 'ven_mamas',
  slug: 'mamas-kitchen',
  name: "Mama's Kitchen",
  tagline: 'Accra classics, cooked fresh',
  description: { en: 'Jollof, banku, and grilled tilapia in Osu.' },
  location: { label: 'Oxford Street, Osu, Accra', lat: 5.556, lng: -0.181 },
  hours: {
    timezone: 'Africa/Accra',
    weekly: [
      [{ opens: '09:00', closes: '22:00' }],
      [{ opens: '09:00', closes: '22:00' }],
      [],
      [{ opens: '10:00', closes: '23:00' }],
      [{ opens: '10:00', closes: '23:00' }],
      [{ opens: '10:00', closes: '23:00' }],
      [],
    ],
  },
  phone: '+233241234567',
  theme: { accent: '#D95D24', fontPair: 'cravins' } as VenuePublic['theme'],
  banner: { url: 'https://cdn.cravins.app/mamas-banner.jpg', width: 1200, height: 630 },
  logo: { url: 'https://cdn.cravins.app/mamas-logo.png', width: 256, height: 256 },
  services: [],
  currency: 'GHS',
  languages: ['en'],
  rating: { average: 4.76, count: 42 },
  payEnabled: true,
};

const MENU: Menu = {
  venueId: 'ven_mamas',
  updatedAt: '2026-11-16T12:00:00Z',
  categories: [
    { id: 'cat_mains', name: { en: 'Mains' }, kind: 'food', position: 0 },
    { id: 'cat_hidden', name: { en: 'Staff Only' }, kind: 'food', position: 1, hidden: true },
  ],
  items: [
    {
      id: 'item_jollof',
      categoryId: 'cat_mains',
      name: { en: 'Jollof Rice' },
      description: { en: 'Smoky party jollof with grilled chicken.' },
      pricePesewas: 6500,
      salePricePesewas: 5500,
      available: true,
      dietary: [],
      badges: ['popular'],
      modifierGroups: [],
    },
    {
      id: 'item_tilapia',
      categoryId: 'cat_mains',
      name: { en: 'Grilled Tilapia' },
      description: { en: 'Served with banku and pepper.' },
      pricePesewas: 9000,
      available: false,
      dietary: [],
      badges: [],
      modifierGroups: [],
    },
    {
      id: 'item_secret',
      categoryId: 'cat_mains',
      name: { en: 'Hidden Test Dish' },
      description: { en: 'Not for guests' },
      pricePesewas: 100,
      available: true,
      hidden: true,
      dietary: [],
      badges: [],
      modifierGroups: [],
    },
    {
      id: 'item_hidden_cat',
      categoryId: 'cat_hidden',
      name: { en: 'Staff Meal' },
      description: { en: '' },
      pricePesewas: 100,
      available: true,
      dietary: [],
      badges: [],
      modifierGroups: [],
    },
  ],
};

describe('venueSeoMeta', () => {
  it('builds title, description, canonical URL and preview image from venue data', () => {
    const meta = venueSeoMeta(VENUE, 'https://cravins.app/');
    expect(meta).toEqual({
      title: "Mama's Kitchen — Accra classics, cooked fresh",
      description: 'Jollof, banku, and grilled tilapia in Osu.',
      canonicalUrl: 'https://cravins.app/mamas-kitchen',
      imageUrl: 'https://cdn.cravins.app/mamas-banner.jpg',
    });
  });

  it('falls back cleanly when tagline and description are empty', () => {
    const minimal: VenuePublic = {
      ...VENUE,
      tagline: undefined,
      description: { en: '' },
    };
    const meta = venueSeoMeta(minimal, 'https://cravins.app');
    expect(meta.title).toBe("Mama's Kitchen — Menu & Ordering");
    expect(meta.description).toBe("Order from Mama's Kitchen at Oxford Street, Osu, Accra.");
  });
});

describe('venueJsonLd', () => {
  it('builds schema.org Restaurant + Menu JSON-LD excluding hidden categories and dishes', () => {
    const ld = venueJsonLd(VENUE, MENU, 'https://cravins.app/');
    expect(ld['@type']).toBe('Restaurant');
    expect(ld.name).toBe("Mama's Kitchen");
    expect(ld.url).toBe('https://cravins.app/mamas-kitchen');
    expect(ld.telephone).toBe('+233241234567');
    expect(ld.geo).toEqual({ '@type': 'GeoCoordinates', latitude: 5.556, longitude: -0.181 });
    expect(ld.aggregateRating).toEqual({
      '@type': 'AggregateRating',
      ratingValue: 4.8,
      reviewCount: 42,
    });
    expect(ld.openingHoursSpecification).toHaveLength(5);

    const hasMenu = ld.hasMenu as {
      url: string;
      hasMenuSection: {
        name: string;
        hasMenuItem: { name: string; offers: Record<string, string> }[];
      }[];
    };
    expect(hasMenu.url).toBe('https://cravins.app/mamas-kitchen/menu');
    expect(hasMenu.hasMenuSection).toHaveLength(1);
    expect(hasMenu.hasMenuSection[0]?.name).toBe('Mains');
    expect(hasMenu.hasMenuSection[0]?.hasMenuItem).toHaveLength(2);
    // Uses salePricePesewas when set, and OutOfStock when unavailable
    expect(hasMenu.hasMenuSection[0]?.hasMenuItem[0]?.offers).toEqual({
      '@type': 'Offer',
      price: '55.00',
      priceCurrency: 'GHS',
      availability: 'https://schema.org/InStock',
    });
    expect(hasMenu.hasMenuSection[0]?.hasMenuItem[1]?.offers).toEqual({
      '@type': 'Offer',
      price: '90.00',
      priceCurrency: 'GHS',
      availability: 'https://schema.org/OutOfStock',
    });
  });

  it('omits hasMenu when menu is not loaded yet', () => {
    const ld = venueJsonLd(VENUE, undefined, 'https://cravins.app');
    expect(ld.hasMenu).toBeUndefined();
  });
});
