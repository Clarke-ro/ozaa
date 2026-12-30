import { parseMenuText } from '@/lib/menuImport/parseMenuText';
import { STARTER_MENU_TEMPLATES, templatePriceRange, templateToCsv } from './menuTemplates';

test('every starter menu template round-trips through parseMenuText with high confidence', () => {
  expect(STARTER_MENU_TEMPLATES.length).toBeGreaterThanOrEqual(5);
  for (const tpl of STARTER_MENU_TEMPLATES) {
    const csv = templateToCsv(tpl);
    const parsed = parseMenuText(csv);
    expect(parsed.format).toBe('csv');
    expect(parsed.items).toHaveLength(tpl.dishes.length);
    for (let i = 0; i < tpl.dishes.length; i += 1) {
      const expected = tpl.dishes[i]!;
      const actual = parsed.items[i]!;
      expect(actual.categoryName).toBe(expected.section);
      expect(actual.name).toBe(expected.name);
      expect(actual.pricePesewas).toBe(expected.pricePesewas);
      expect(actual.description).toBe(expected.description);
      expect(actual.confidence).toBe('high');
    }
  }
});

test('templatePriceRange computes valid integer pesewas bounds', () => {
  for (const tpl of STARTER_MENU_TEMPLATES) {
    const range = templatePriceRange(tpl);
    expect(range.minPesewas).toBeGreaterThan(0);
    expect(range.maxPesewas).toBeGreaterThanOrEqual(range.minPesewas);
  }
});
