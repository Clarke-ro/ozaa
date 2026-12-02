/**
 * Stops the server for a deploy or Heroku's daily restart. Heroku sends SIGTERM and kills the
 * process 30 s later. `server.close` only calls back once every open connection has ended, and
 * Heroku's router keeps connections open, so waiting on it alone meant the database connections
 * were never closed. Supabase's pooler then held them for about 18 minutes, the new server
 * couldn't connect, and every query failed (2026-12-01 21:58 to 22:16). Now idle connections are
 * dropped at once, requests in flight get `graceMs`, and the database is closed either way.
 */
export async function stopGracefully(deps: {
  server: { close(cb: () => void): void; closeIdleConnections(): void };
  closeDb: () => Promise<void>;
  graceMs: number;
  exit: (code: number) => void;
}): Promise<void> {
  const { server, closeDb, graceMs, exit } = deps;
  const requestsDone = new Promise<void>((resolve) => server.close(() => resolve()));
  server.closeIdleConnections();
  let timer: NodeJS.Timeout | undefined;
  const graceOver = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, graceMs);
  });
  await Promise.race([requestsDone, graceOver]);
  clearTimeout(timer);
  await closeDb().catch(() => undefined);
  exit(0);
}
