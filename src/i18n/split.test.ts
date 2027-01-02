import en from './locales/en.json';
import enOwner from './locales/en.owner.json';

// The guest table page downloads en.json; owner wording lives in en.owner.json, which only the
// owner app loads (src/i18n/owner.ts). Owner copy in en.json is weight every guest pays for.
describe('English copy is split between guests and owners', () => {
  test('en.json holds no owner copy but the bits guest pages show', () => {
    const owner = Object.keys(en).filter((key) => key.startsWith('owner'));
    expect(owner.sort()).toEqual(['ownerMenu', 'ownerSocials']);
    // Guests see allergen names on a dish; the rest of the menu builder's words are owner-only.
    expect(Object.keys(en.ownerMenu)).toEqual(['allergen']);
  });

  test('every owner block is in en.owner.json', () => {
    const keys = Object.keys(enOwner);
    expect(keys.length).toBeGreaterThan(30);
    expect(keys.every((key) => key.startsWith('owner'))).toBe(true);
  });

  test('neither locale mentions the removed call-a-waiter feature', () => {
    const banned = /call\s+(?:a\s+)?waiter|waiter\s+calls?/i;
    const collect = (node: unknown, path = ''): string[] => {
      if (typeof node === 'string') return banned.test(node) ? [`${path}: ${node}`] : [];
      if (!node || typeof node !== 'object') return [];
      return Object.entries(node).flatMap(([k, v]) => collect(v, path ? `${path}.${k}` : k));
    };
    expect(collect(en)).toEqual([]);
    expect(collect(enOwner)).toEqual([]);
    expect('waiter' in en.services).toBe(false);
    expect('waiterCalls' in enOwner.owner).toBe(false);
    expect('calls' in enOwner.owner).toBe(false);
  });
});
