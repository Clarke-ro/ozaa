import { VENUE_KINDS, kindOf, withKind } from './venueKinds';

describe('venue kinds for the Setup backdrop', () => {
  test('lists every business category once, restaurant first', () => {
    expect(VENUE_KINDS[0]).toBe('restaurant');
    expect(new Set(VENUE_KINDS).size).toBe(VENUE_KINDS.length);
    expect([...VENUE_KINDS].sort()).toEqual(
      ['bakery', 'bar', 'cafe', 'catering', 'chop_bar', 'fast_food', 'lounge', 'restaurant'].sort(),
    );
  });

  test("a venue's kind is its business's first category, else restaurant", () => {
    expect(kindOf(['cafe', 'bakery'])).toBe('cafe');
    expect(kindOf([])).toBe('restaurant');
    expect(kindOf(undefined)).toBe('restaurant');
  });

  test('picking a kind puts it first and keeps the other categories', () => {
    expect(withKind(['restaurant', 'bar'], 'bar')).toEqual(['bar', 'restaurant']);
    expect(withKind(['restaurant'], 'cafe')).toEqual(['cafe', 'restaurant']);
    expect(withKind(undefined, 'lounge')).toEqual(['lounge']);
  });
});
