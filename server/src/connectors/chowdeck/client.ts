/**
 * Chowdeck's merchant API, only the calls the connector makes. One base URL serves test and live;
 * the venue's key decides which (we accept test keys only). Every call has a time limit, so a
 * slow Chowdeck can't hold up the outbox.
 */
const BASE_URL = 'https://api.chowdeck.com/merchant';
const TIMEOUT_MS = 15_000;

export type ChowdeckKeys = { merchantReference: string; secretKey: string };

/** A call Chowdeck refused or didn't answer. The outbox keeps only its name, never the body. */
export class ChowdeckError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`Chowdeck answered ${status}`);
    this.name = 'ChowdeckError';
    this.status = status;
  }
}

export function chowdeckApi(opts: { fetch?: typeof fetch; baseUrl?: string } = {}) {
  const doFetch = opts.fetch ?? fetch;
  const base = opts.baseUrl ?? BASE_URL;

  async function call(keys: ChowdeckKeys, method: string, path: string, body?: unknown) {
    const url = `${base}/${encodeURIComponent(keys.merchantReference)}${path}`;
    const res = await doFetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${keys.secretKey}`,
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new ChowdeckError(res.status);
  }

  const order = (ref: string) => `/order/${encodeURIComponent(ref)}`;
  return {
    /** Full sync: anything left out is switched off on Chowdeck. */
    bulkUpload: (keys: ChowdeckKeys, body: unknown) =>
      call(keys, 'POST', '/menu/bulk-upload', body),
    accept: (keys: ChowdeckKeys, ref: string, prepMinutes: number) =>
      call(keys, 'PUT', `${order(ref)}/accept`, { preparation_duration: prepMinutes }),
    reject: (keys: ChowdeckKeys, ref: string, reason: string) =>
      call(keys, 'PUT', `${order(ref)}/reject`, { reason }),
    ready: (keys: ChowdeckKeys, ref: string) => call(keys, 'PUT', `${order(ref)}/ready`),
  };
}

export type ChowdeckApi = ReturnType<typeof chowdeckApi>;
