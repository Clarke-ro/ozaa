const FIRST_MS = 1_000;
const MOST_MS = 30_000;

/**
 * How long to wait before reconnecting the live stream: 1 s, 2 s, 4 s … never more than 30 s.
 * Doubling stops a venue's tablets from all hammering a server that has just restarted.
 */
export function nextRetryMs(attempt: number): number {
  const step = Math.max(0, attempt);
  return Math.min(MOST_MS, FIRST_MS * 2 ** step);
}
