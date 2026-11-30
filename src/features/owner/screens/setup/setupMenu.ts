import type { MenuCategory } from '@/lib/api/types';
import { parseMoneyInput } from '@/lib/money';

/**
 * The Menu step of Setup (BUILD.md 5b.8): tick the sections, type a few dishes, or skip. Photos,
 * sizes and add-ons come later, in Menu. These rules check a typed dish and work out what to
 * create, so a second run never makes a section twice.
 */

/** The sections offered as chips. Drinks go on the drinks side of the menu; the rest are food. */
export const SUGGESTED_SECTIONS = ['Mains', 'Sides', 'Drinks', 'Soups', 'Desserts', 'Breakfast'];
const DRINKS = new Set(['drinks']);

export type DishDraft = { name: string; price: string; section: string };
export type SetupDish = { name: string; pricePesewas: number; section: string };

/** A typed dish, ready to add to the list, or the first field that needs fixing. */
export function checkDish(
  draft: DishDraft,
  sections: readonly string[],
): { ok: true; dish: SetupDish } | { ok: false; field: 'name' | 'price' | 'section' } {
  const name = draft.name.trim();
  if (!name) return { ok: false, field: 'name' };
  const pricePesewas = parseMoneyInput(draft.price);
  if (pricePesewas === null || pricePesewas <= 0) return { ok: false, field: 'price' };
  if (!sections.includes(draft.section)) return { ok: false, field: 'section' };
  return { ok: true, dish: { name, pricePesewas, section: draft.section } };
}

const key = (name: string) => name.trim().toLowerCase();

/**
 * What to create: the ticked sections, and any a dish uses, that the venue doesn't have yet
 * (names match without minding case), placed after its own; then the dishes.
 */
export function menuPlan(
  existing: readonly Pick<MenuCategory, 'name' | 'position'>[],
  picked: readonly string[],
  dishes: readonly SetupDish[],
): {
  sections: { name: string; kind: 'food' | 'drinks'; position: number }[];
  dishes: SetupDish[];
} {
  const have = new Set(existing.map((c) => key(c.name.en ?? '')));
  const next = existing.reduce((max, c) => Math.max(max, c.position + 1), 0);
  const wanted = [...picked, ...dishes.map((d) => d.section)];
  const sections: { name: string; kind: 'food' | 'drinks'; position: number }[] = [];
  for (const name of wanted) {
    if (have.has(key(name))) continue;
    have.add(key(name));
    sections.push({
      name: name.trim(),
      kind: DRINKS.has(key(name)) ? 'drinks' : 'food',
      position: next + sections.length,
    });
  }
  return { sections, dishes: [...dishes] };
}
