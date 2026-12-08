/** As the server: at most this many orders in one reply. */
export const MOCK_ORDER_PAGE = 300;

/**
 * One page of orders, newest first, as the server sends them. The cursor is how many orders came
 * before (the server uses the last order's time instead; the app never looks inside either).
 * A poll for changes (`paged` false) is never cut into pages.
 */
export function orderPage<T extends { id: string; createdAt: string }>(
  items: readonly T[],
  cursor: string | undefined,
  paged: boolean,
  size = MOCK_ORDER_PAGE,
): { items: T[]; nextCursor: string | null } {
  const sorted = [...items].sort(
    (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
  );
  if (!paged) return { items: sorted, nextCursor: null };
  const start = Number(cursor ?? 0) || 0;
  const page = sorted.slice(start, start + size);
  const end = start + page.length;
  return { items: page, nextCursor: end < sorted.length ? String(end) : null };
}
