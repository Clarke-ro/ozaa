import { orderPage } from './orderPages';

const items = ['10', '11', '12', '13', '14'].map((h, i) => ({
  id: `o${i}`,
  createdAt: `2026-12-07T${h}:00:00Z`,
}));

test('pages go back in time, every order once, then no cursor', () => {
  const first = orderPage(items, undefined, true, 2);
  expect(first.items.map((o) => o.id)).toEqual(['o4', 'o3']);
  const second = orderPage(items, first.nextCursor!, true, 2);
  expect(second.items.map((o) => o.id)).toEqual(['o2', 'o1']);
  const last = orderPage(items, second.nextCursor!, true, 2);
  expect(last.items.map((o) => o.id)).toEqual(['o0']);
  expect(last.nextCursor).toBeNull();
});

test('a poll for changes is one list, not pages', () => {
  expect(orderPage(items, undefined, false, 2).items).toHaveLength(5);
});
