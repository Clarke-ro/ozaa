/**
 * Chowdeck's merchant API, only the calls the connector makes. One base URL serves test and live;
 * the venue's key decides which (we accept test keys only). Every call has a time limit, so a
 * slow Chowdeck can't hold up the outbox.
 */
const BASE_URL = 'https://api.chowdeck.com/merchant';
const TIMEOUT_MS = 15_000;

export type ChowdeckKeys = { merchantReference: string; secretKey: string };

/**
 * A call Chowdeck refused or didn't answer. The outbox keeps its status and Chowdeck's short
 * reason ("Order has already been accepted"), never the rest of the reply: cut to 120 characters,
 * with any run of digits that could be a phone number taken out.
 */
export class ChowdeckError extends Error {
  readonly status: number;
  readonly reason: string;
  /** True when trying again can't help: a 4xx other than a timeout or "too many requests". */
  readonly permanent: boolean;
  constructor(status: number, reason = '') {
    super(`Chowdeck answered ${status}`);
    this.name = 'ChowdeckError';
    this.status = status;
    this.reason = reason;
    this.permanent = status >= 400 && status < 500 && status !== 408 && status !== 429;
  }
}

async function reasonOf(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { message?: unknown };
    if (typeof body.message !== 'string') return '';
    return body.message
      .replace(/\+?\d[\d\s-]{5,}\d/g, '…')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120);
  } catch {
    return '';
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
    if (!res.ok) throw new ChowdeckError(res.status, await reasonOf(res));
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
