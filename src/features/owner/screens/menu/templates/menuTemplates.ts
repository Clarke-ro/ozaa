import type { Pesewas } from '@/lib/brand';
import { pesewas } from '@/lib/brand';

export type StarterMenuTemplateId =
  'ghanaian_kitchen' | 'cafe_bakery' | 'grill_lounge' | 'fast_food' | 'bar_drinks';

export type StarterTemplateDish = {
  section: string;
  name: string;
  pricePesewas: Pesewas;
  description: string;
};

export type StarterMenuTemplate = {
  id: StarterMenuTemplateId;
  sections: readonly string[];
  dishes: readonly StarterTemplateDish[];
};

const d = (
  section: string,
  name: string,
  cedis: number,
  description: string,
): StarterTemplateDish => ({
  section,
  name,
  pricePesewas: pesewas(Math.round(cedis * 100)),
  description,
});

/**
 * Curated Ghana-ready starter menu templates for fast menu creation.
 * Owners pick a template, preview its sections and dishes, then customize names and prices
 * inside the standard Import Review step before saving to their live menu.
 */
export const STARTER_MENU_TEMPLATES: readonly StarterMenuTemplate[] = [
  {
    id: 'ghanaian_kitchen',
    sections: ['Local Classics', 'Soups & Fufu', 'Sides', 'Drinks'],
    dishes: [
      d(
        'Local Classics',
        'Jollof Rice & Grilled Chicken',
        65,
        'Smoky party jollof served with spicy grilled chicken and shito.',
      ),
      d(
        'Local Classics',
        'Waakye Special',
        60,
        'Rice and beans with stew, gari, spaghetti, egg, and fried plantain.',
      ),
      d(
        'Local Classics',
        'Banku & Grilled Tilapia',
        95,
        'Fresh charcoal-grilled tilapia with banku and hot pepper sauce.',
      ),
      d(
        'Local Classics',
        'Red-Red & Fried Plantain',
        50,
        'Slow-cooked black-eyed pea stew with sweet ripe fried plantain.',
      ),
      d(
        'Soups & Fufu',
        'Goat Light Soup & Fufu',
        80,
        'Tender goat meat in aromatic light soup with pounded fufu.',
      ),
      d(
        'Soups & Fufu',
        'Groundnut Soup & Omo Tuo',
        75,
        'Creamy roasted peanut soup with soft mashed rice balls.',
      ),
      d('Sides', 'Kelewele', 30, 'Spiced fried ripe plantain cubes with roasted peanuts.'),
      d(
        'Sides',
        'Fried Yam & Chofi',
        55,
        'Crispy yam chips served with fried turkey tail and pepper.',
      ),
      d('Drinks', 'Chilled Sobolo', 18, 'Spiced hibiscus drink infused with ginger and pineapple.'),
      d(
        'Drinks',
        'Fresh Pineapple Ginger Juice',
        22,
        'Cold-pressed sweet pineapple with fresh ginger.',
      ),
      d('Drinks', 'Bottled Water', 8, 'Chilled still mineral water (500 ml).'),
    ],
  },
  {
    id: 'cafe_bakery',
    sections: ['Coffee & Espresso', 'Pastries & Brunch', 'Cold Drinks'],
    dishes: [
      d(
        'Coffee & Espresso',
        'Caffe Latte',
        38,
        'Double espresso topped with velvety steamed milk.',
      ),
      d('Coffee & Espresso', 'Cappuccino', 36, 'Balanced espresso with thick micro-foam.'),
      d(
        'Coffee & Espresso',
        'Iced Caramel Latte',
        45,
        'Chilled espresso over ice with milk and caramel.',
      ),
      d(
        'Coffee & Espresso',
        'Ghanaian Hot Chocolate',
        40,
        'Rich dark cocoa made from local roasted beans.',
      ),
      d(
        'Pastries & Brunch',
        'Butter Croissant',
        30,
        'Flaky golden croissant baked fresh every morning.',
      ),
      d(
        'Pastries & Brunch',
        'Savory Meat Pie',
        25,
        'Crisp pastry filled with seasoned minced beef.',
      ),
      d(
        'Pastries & Brunch',
        'Chicken & Avocado Sandwich',
        62,
        'Toasted sourdough with grilled chicken, avocado, and greens.',
      ),
      d(
        'Pastries & Brunch',
        'Banana Bread Slice',
        28,
        'Warm spiced banana loaf with roasted walnuts.',
      ),
      d('Cold Drinks', 'Fresh Orange Juice', 30, 'Freshly squeezed chilled orange juice.'),
      d(
        'Cold Drinks',
        'Mango Passion Smoothie',
        42,
        'Blended ripe mango, passionfruit, and yogurt.',
      ),
    ],
  },
  {
    id: 'grill_lounge',
    sections: ['From the Grill', 'Sharing Platters', 'Drinks & Cocktails'],
    dishes: [
      d(
        'From the Grill',
        'Charcoal Grilled Tilapia',
        110,
        'Whole marinated tilapia grilled over charcoal with banku or yam.',
      ),
      d(
        'From the Grill',
        'Spicy Beef Suya Skewers',
        65,
        'Flame-seared beef strips dusted in spiced peanut suya rub.',
      ),
      d(
        'From the Grill',
        'Half Flame-Grilled Chicken',
        85,
        'Peri-peri glazed half chicken served with coleslaw.',
      ),
      d(
        'From the Grill',
        'BBQ Pork Ribs',
        120,
        'Slow-smoked ribs brushed with house barbecue glaze.',
      ),
      d(
        'Sharing Platters',
        'Grill Platter for Two',
        210,
        'Chicken, beef suya, crispy wings, fried yam, and dips.',
      ),
      d(
        'Sharing Platters',
        'Crispy Buffalo Wings (8pc)',
        75,
        'Tossed in tangy spicy glaze with cool dipping sauce.',
      ),
      d(
        'Sharing Platters',
        'Loaded Yam Fries',
        55,
        'Crispy yam chips topped with spicy mayo and herbs.',
      ),
      d(
        'Drinks & Cocktails',
        'Classic Chapman',
        35,
        'Refreshing citrus mocktail with cucumber and bitters.',
      ),
      d(
        'Drinks & Cocktails',
        'Passionfruit Mojito',
        65,
        'White rum, fresh mint, lime, and passionfruit over crushed ice.',
      ),
      d(
        'Drinks & Cocktails',
        'Chilled Lager Beer',
        25,
        'Ice-cold local bottle served straight from the cooler.',
      ),
    ],
  },
  {
    id: 'fast_food',
    sections: ['Burgers & Wraps', 'Chicken & Fries', 'Shakes & Sodas'],
    dishes: [
      d(
        'Burgers & Wraps',
        'Classic Beef Burger',
        68,
        'Grilled beef patty, cheddar, lettuce, tomato, and house sauce.',
      ),
      d(
        'Burgers & Wraps',
        'Crispy Chicken Burger',
        65,
        'Crunchy spiced chicken fillet with slaw and garlic mayo.',
      ),
      d(
        'Burgers & Wraps',
        'Spicy Chicken Shawarma',
        58,
        'Flame-grilled strips wrapped with garlic sauce and pickles.',
      ),
      d(
        'Chicken & Fries',
        '2-Piece Fried Chicken & Fries',
        72,
        'Golden crispy chicken with seasoned fries and ketchup.',
      ),
      d(
        'Chicken & Fries',
        'Chicken Nuggets (6pc)',
        45,
        'Tender breaded chicken bites with sweet chili dip.',
      ),
      d(
        'Chicken & Fries',
        'Loaded Cheesy Fries',
        48,
        'Skin-on fries topped with melted cheese and crispy bits.',
      ),
      d('Shakes & Sodas', 'Vanilla Bean Milkshake', 42, 'Thick hand-spun vanilla ice cream shake.'),
      d('Shakes & Sodas', 'Chilled Soft Drink', 15, 'Coke, Fanta, Sprite, or Malta (330 ml).'),
      d('Shakes & Sodas', 'Bottled Water', 8, 'Chilled still mineral water.'),
    ],
  },
  {
    id: 'bar_drinks',
    sections: ['Signature Cocktails', 'Beers & Wine', 'Bar Bites'],
    dishes: [
      d(
        'Signature Cocktails',
        'Accra Sunset',
        75,
        'Spiced rum, pineapple, hibiscus reduction, and fresh lime.',
      ),
      d(
        'Signature Cocktails',
        'Hibiscus Gin Fizz',
        72,
        'Dry gin, chilled sobolo syrup, lemon, and soda.',
      ),
      d(
        'Signature Cocktails',
        'Classic Mojito',
        68,
        'Fresh mint, lime, cane sugar, rum, and sparkling soda.',
      ),
      d('Beers & Wine', 'Club Beer (Large)', 28, 'Ice-cold Ghanaian lager bottle.'),
      d('Beers & Wine', 'Guinness Foreign Extra Stout', 30, 'Rich dark stout served chilled.'),
      d('Beers & Wine', 'House Red Wine (Glass)', 55, 'Smooth dry red poured to order.'),
      d(
        'Bar Bites',
        'Spicy Gizzard Skewers',
        55,
        'Peppered grilled gizzards with onions and bell peppers.',
      ),
      d(
        'Bar Bites',
        'Vegetable Spring Rolls (4pc)',
        40,
        'Crisp golden rolls with sweet chili dipping sauce.',
      ),
      d('Bar Bites', 'Roasted Spiced Cashews', 35, 'Warm sea-salt and chili roasted cashews.'),
    ],
  },
];

function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

/**
 * Serializes a starter template as CSV so both the mock and live server `ownerCreateMenuImport`
 * (`mode: 'text'`) parse every section, dish name, price, and description with high confidence.
 */
export function templateToCsv(template: StarterMenuTemplate): string {
  const lines = ['category,name,price,description'];
  for (const dish of template.dishes) {
    const price = (dish.pricePesewas / 100).toFixed(2);
    lines.push([dish.section, dish.name, price, dish.description].map(csvCell).join(','));
  }
  return lines.join('\n');
}

export function templatePriceRange(template: StarterMenuTemplate): {
  minPesewas: Pesewas;
  maxPesewas: Pesewas;
} {
  let min = Number.POSITIVE_INFINITY;
  let max = 0;
  for (const dish of template.dishes) {
    if (dish.pricePesewas < min) min = dish.pricePesewas;
    if (dish.pricePesewas > max) max = dish.pricePesewas;
  }
  return {
    minPesewas: pesewas(Number.isFinite(min) ? min : 0),
    maxPesewas: pesewas(max),
  };
}
