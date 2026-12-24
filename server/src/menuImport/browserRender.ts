import { outboundSignal } from '../http/outbound.ts';

const DEFAULT_BROWSERLESS_URL = 'https://production-sfo.browserless.io';
const MAX_RENDER_BYTES = 2 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 25_000;

/**
 * Renders a public HTTPS menu URL in a remote headless Chromium browser and returns the final
 * DOM HTML (or null if the provider could not render the page). Always call after SSRF checks.
 */
export type BrowserRenderer = {
  renderHtml(url: string): Promise<string | null>;
};

export type BrowserRendererOptions = {
  browserlessToken?: string;
  browserlessBaseUrl?: string;
  cloudflareAccountId?: string;
  cloudflareApiToken?: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
};

async function readLimitedText(res: Response, maxBytes: number): Promise<string> {
  const headerLen = Number(res.headers.get('content-length') ?? 0);
  if (headerLen > maxBytes) return '';
  const text = await res.text();
  return Buffer.byteLength(text, 'utf8') > maxBytes ? text.slice(0, maxBytes) : text;
}

async function renderViaBrowserless(
  targetUrl: string,
  token: string,
  baseUrl: string,
  fetchFn: typeof fetch,
  timeoutMs: number,
): Promise<string | null> {
  const endpoint = `${baseUrl.replace(/\/+$/, '')}/content?token=${encodeURIComponent(token)}`;
  const res = await fetchFn(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' },
    body: JSON.stringify({
      url: targetUrl,
      gotoOptions: { waitUntil: 'networkidle2', timeout: Math.min(timeoutMs - 2_000, 18_000) },
      rejectResourceTypes: ['image', 'media', 'font'],
      bestAttempt: true,
    }),
    signal: outboundSignal(timeoutMs),
  });
  if (!res.ok) return null;
  // Browserless returns 200 even when the target website answered 403/404/500.
  const targetCode = Number(res.headers.get('x-response-code') ?? 200);
  if (Number.isFinite(targetCode) && targetCode >= 400) return null;
  const html = await readLimitedText(res, MAX_RENDER_BYTES);
  return html.trim() ? html : null;
}

async function renderViaCloudflare(
  targetUrl: string,
  accountId: string,
  apiToken: string,
  fetchFn: typeof fetch,
  timeoutMs: number,
): Promise<string | null> {
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/browser-rendering/content`;
  const res = await fetchFn(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      url: targetUrl,
      gotoOptions: { waitUntil: 'networkidle2', timeout: Math.min(timeoutMs - 2_000, 18_000) },
      rejectResourceTypes: ['image', 'media', 'font'],
    }),
    signal: outboundSignal(timeoutMs),
  });
  if (!res.ok) return null;
  const raw = await readLimitedText(res, MAX_RENDER_BYTES);
  if (!raw) return null;
  const data = JSON.parse(raw) as { success?: boolean; result?: unknown };
  if (data.success === false || typeof data.result !== 'string') return null;
  return data.result.trim() ? data.result : null;
}

/**
 * Creates a headless-browser renderer using Browserless (primary) and/or Cloudflare Browser
 * Rendering (fallback). Returns null when neither provider is configured.
 */
export function createBrowserRenderer(options: BrowserRendererOptions): BrowserRenderer | null {
  const { browserlessToken, cloudflareAccountId, cloudflareApiToken } = options;
  const hasBrowserless = Boolean(browserlessToken);
  const hasCloudflare = Boolean(cloudflareAccountId && cloudflareApiToken);
  if (!hasBrowserless && !hasCloudflare) return null;

  const browserlessBaseUrl = options.browserlessBaseUrl || DEFAULT_BROWSERLESS_URL;
  const fetchFn = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  return {
    async renderHtml(targetUrl) {
      if (browserlessToken) {
        try {
          const html = await renderViaBrowserless(
            targetUrl,
            browserlessToken,
            browserlessBaseUrl,
            fetchFn,
            timeoutMs,
          );
          if (html) return html;
        } catch {
          // Fall through to Cloudflare if configured, otherwise return null cleanly.
        }
      }
      if (cloudflareAccountId && cloudflareApiToken) {
        try {
          return await renderViaCloudflare(
            targetUrl,
            cloudflareAccountId,
            cloudflareApiToken,
            fetchFn,
            timeoutMs,
          );
        } catch {
          return null;
        }
      }
      return null;
    },
  };
}
