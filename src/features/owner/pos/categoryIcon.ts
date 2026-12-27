/** Which icon a category's chip shows on the Owner Menu page; the screen turns it into a lucide icon. */
export type CategoryIcon =
  'all' | 'food' | 'drink' | 'hot' | 'soup' | 'side' | 'grill' | 'fish' | 'dessert' | 'breakfast';

// Words a venue uses in its section names, checked in this order. A plain line icon reads faster
// than a dish photo, which only repeats a tile below it (Clarke, 8 Dec 2026).
const WORDS: readonly [CategoryIcon, RegExp][] = [
  ['soup', /soup|stew|pepper/],
  ['fish', /fish|seafood|tilapia|prawn/],
  ['grill', /grill|chicken|meat|kebab|suya|khebab/],
  ['side', /side|snack|starter|small/],
  ['dessert', /dessert|sweet|cake|ice cream/],
  ['breakfast', /breakfast|brunch|egg/],
  ['hot', /hot drink|coffee|tea/],
];

/** The icon for a category, from its name; unknown names fall back to food or drink. */
export function categoryIcon(name: string, kind: 'food' | 'drinks'): CategoryIcon {
  const words = name.toLowerCase();
  const found = WORDS.find(([, pattern]) => pattern.test(words));
  if (found) return found[0];
  return kind === 'drinks' ? 'drink' : 'food';
}
