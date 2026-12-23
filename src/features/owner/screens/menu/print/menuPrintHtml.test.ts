import type { MenuCategory, MenuItem } from '@/lib/api/types';
import {
  buildPrintSections,
  defaultShowPhotos,
  menuPrintHtml,
  type PrintMenuInput,
} from './menuPrintHtml';

const cat = (
  id: string,
  name: string,
  kind: 'food' | 'drinks',
  position: number,
  hidden = false,
): MenuCategory => ({
  id,
  name: { en: name },
  kind,
  position,
  hidden,
});

const item = (overrides: Partial<MenuItem> & { id: string; categoryId: string }): MenuItem => ({
  name: { en: 'Jollof & chicken' },
  description: { en: 'Smoky party jollof with grilled chicken.' },
  pricePesewas: 6500,
  available: true,
  badges: [],
  dietary: [],
  allergens: [],
  modifierGroups: [],
  position: 0,
  ...overrides,
});

const LABELS: PrintMenuInput['labels'] = {
  popular: 'Popular',
  scanToOrder: 'Scan to order',
  poweredBy: 'Menu by Cravins',
};

describe('defaultShowPhotos', () => {
  it('defaults photos on for visual presets and off for text-first presets', () => {
    expect(defaultShowPhotos('studio_plate')).toBe(true);
    expect(defaultShowPhotos('showcase')).toBe(true);
    expect(defaultShowPhotos('editorial')).toBe(false);
    expect(defaultShowPhotos('quick_order')).toBe(false);
  });
});

describe('buildPrintSections', () => {
  it('orders food sections before drinks, skips hidden sections/dishes and empty sections', () => {
    const categories = [
      cat('c-drinks', 'Drinks', 'drinks', 1),
      cat('c-empty', 'Desserts', 'food', 2),
      cat('c-hidden', 'Staff Only', 'food', 3, true),
      cat('c-mains', 'Mains', 'food', 1),
    ];
    const items = [
      item({ id: 'i1', categoryId: 'c-drinks', name: { en: 'Sobolo' }, pricePesewas: 1500 }),
      item({ id: 'i2', categoryId: 'c-mains', name: { en: 'Waakye' }, pricePesewas: 4500 }),
      item({
        id: 'i3',
        categoryId: 'c-mains',
        name: { en: 'Secret Dish' },
        hidden: true,
        pricePesewas: 9900,
      }),
      item({
        id: 'i4',
        categoryId: 'c-mains',
        name: { en: 'Banku & tilapia' },
        available: false,
        pricePesewas: 9000,
      }),
      item({ id: 'i5', categoryId: 'c-hidden', name: { en: 'Staff Meal' }, pricePesewas: 1000 }),
    ];

    const sections = buildPrintSections(categories, items, 'name', 'GHS');
    expect(sections.map((s) => s.title)).toEqual(['Mains', 'Drinks']);
    // Hidden dish excluded; temporarily sold-out dish stays on the printed menu.
    expect(sections[0]?.items.map((d) => d.name)).toEqual(['Banku & tilapia', 'Waakye']);
    expect(sections[0]?.items[0]?.price).toBe('GH₵90');
    expect(sections[1]?.items[0]?.price).toBe('GH₵15');
  });

  it('uses the sale price when an active lower sale price exists and adds From for variable required choices', () => {
    const categories = [cat('c1', 'Mains', 'food', 1)];
    const items = [
      item({
        id: 'i1',
        categoryId: 'c1',
        name: { en: 'Jollof' },
        pricePesewas: 7000,
        salePricePesewas: 6000,
      }),
      item({
        id: 'i2',
        categoryId: 'c1',
        name: { en: 'Tilapia' },
        pricePesewas: 8000,
        modifierGroups: [
          {
            id: 'g1',
            name: { en: 'Size' },
            min: 1,
            max: 1,
            options: [
              { id: 'o1', name: { en: 'Regular' }, pricePesewas: 0 },
              { id: 'o2', name: { en: 'Large' }, pricePesewas: 2500 },
            ],
          },
        ],
      }),
    ];

    const sections = buildPrintSections(categories, items, 'manual', 'GHS', {
      fromLabel: (price) => `From ${price}`,
    });
    expect(sections[0]?.items[0]?.price).toBe('GH₵60');
    expect(sections[0]?.items[1]?.price).toBe('From GH₵80');
  });
});

describe('menuPrintHtml', () => {
  const base: PrintMenuInput = {
    venueName: "Mama's Kitchen",
    tagline: 'Fresh Ghanaian cooking in Osu',
    accentColor: '#D24000',
    preset: 'studio_plate',
    paper: 'A4',
    showPhotos: true,
    qrUrl: 'https://cravins.app/mamas-kitchen',
    sections: [
      {
        id: 'mains',
        title: 'Mains',
        items: [
          {
            name: 'Jollof & chicken',
            description: 'Smoky party jollof with plantain.',
            price: 'GH₵65',
            photoUrl: 'https://cdn.cravins.app/jollof.webp',
            cutout: true,
            popular: true,
          },
        ],
      },
    ],
    labels: LABELS,
  };

  it('escapes HTML in venue, section and dish fields and rejects unsafe URLs or colours', () => {
    const html = menuPrintHtml({
      ...base,
      venueName: '<script>alert(1)</script>',
      accentColor: 'red;background:url(x)',
      sections: [
        {
          id: 's1',
          title: '<b>Specials</b>',
          items: [
            {
              name: 'Fish & <chips>',
              description: '"Crispy" <img onerror=1>',
              price: 'GH₵50',
              photoUrl: 'javascript:alert(1)',
            },
          ],
        },
      ],
    });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('&lt;b&gt;Specials&lt;/b&gt;');
    expect(html).toContain('Fish &amp; &lt;chips&gt;');
    expect(html).not.toContain('javascript:');
    expect(html).toContain('#D24000');
  });

  it('includes the QR SVG when qrUrl is provided and omits it when null', () => {
    const withQr = menuPrintHtml(base);
    expect(withQr).toContain('<svg');
    expect(withQr).toContain('Scan to order');
    expect(withQr).toContain('cravins.app/mamas-kitchen');

    const withoutQr = menuPrintHtml({ ...base, qrUrl: null });
    expect(withoutQr).not.toContain('<svg');
    expect(withoutQr).not.toContain('Scan to order');
  });

  it('renders each preset and paper size cleanly and respects showPhotos', () => {
    for (const preset of ['studio_plate', 'editorial', 'showcase', 'quick_order'] as const) {
      const html = menuPrintHtml({ ...base, preset, paper: 'A5' });
      expect(html).toContain('size: A5');
      expect(html).toContain(`data-preset="${preset}"`);
      expect(html).toContain('Jollof &amp; chicken');
    }

    const noPhotos = menuPrintHtml({ ...base, showPhotos: false });
    expect(noPhotos).not.toContain('<img ');

    const withCutout = menuPrintHtml({ ...base, showPhotos: true });
    expect(withCutout).toContain('class="photo cutout"');
  });
});
