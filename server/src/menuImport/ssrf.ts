import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { Problem } from '../http/problem.ts';

export type DnsResult = { address: string; family: number };
export type ResolveHost = (hostname: string) => Promise<DnsResult[]>;

const MAX_REDIRECTS = 3;
const MAX_LINK_BYTES = 2 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 8_000;

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255))
    return true;
  const [a, b] = parts as [number, number, number, number];
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isPrivateIp(raw: string): boolean {
  const ip = raw.toLowerCase().trim();
  const family = isIP(ip);
  if (family === 4) return isPrivateIpv4(ip);
  if (family === 6) {
    if (ip === '::' || ip === '::1') return true;
    // IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
    if (ip.startsWith('::ffff:')) {
      const mapped = ip.slice('::ffff:'.length);
      if (isIP(mapped) === 4) return isPrivateIpv4(mapped);
    }
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // unique local fc00::/7
    if (/^fe[89ab]/.test(ip)) return true; // link-local fe80::/10
    if (ip.startsWith('ff')) return true; // multicast
    return false;
  }
  return true;
}

/**
 * Checks that a restaurant website URL is public HTTPS and resolves only to public IP addresses.
 * Blocks SSRF attempts against loopback, private LANs, and cloud metadata IPs.
 */
export async function assertSafePublicUrl(
  rawUrl: string,
  resolveHost: ResolveHost = (host) => lookup(host, { all: true }),
): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Problem(400, 'invalid_url', 'Enter a valid https:// website link.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Problem(400, 'invalid_url', 'Website links must start with https://.');
  }
  if (parsed.username || parsed.password) {
    throw new Problem(400, 'invalid_url', 'Remove any username or password from the link.');
  }
  if (parsed.port && parsed.port !== '443') {
    throw new Problem(400, 'invalid_url', 'Use a standard website link without a port number.');
  }
  const host = parsed.hostname.replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Problem(400, 'unsafe_url', 'That website address cannot be read.');
  }
  if (isIP(host) !== 0) {
    if (isPrivateIp(host)) {
      throw new Problem(400, 'unsafe_url', 'That website address cannot be read.');
    }
    return parsed;
  }

  let addresses: DnsResult[];
  try {
    addresses = await resolveHost(host);
  } catch {
    throw new Problem(400, 'unreachable_url', 'Could not reach that website. Check the link.');
  }
  if (addresses.length === 0 || addresses.some((a) => isPrivateIp(a.address))) {
    throw new Problem(400, 'unsafe_url', 'That website address cannot be read.');
  }
  return parsed;
}

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, code: string) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    });
}

function asArray(val: unknown): unknown[] {
  if (Array.isArray(val)) return val;
  return val == null ? [] : [val];
}

function readOfferPrice(offers: unknown): string | null {
  for (const offer of asArray(offers)) {
    if (!offer || typeof offer !== 'object') continue;
    const rec = offer as Record<string, unknown>;
    const raw = rec.price ?? rec.lowPrice;
    if (typeof raw === 'number' && Number.isFinite(raw)) return String(raw);
    if (typeof raw === 'string' && raw.trim()) return raw.trim();
  }
  return null;
}

/** Pulls structured Menu / MenuSection / MenuItem entries from schema.org JSON-LD script tags. */
function extractJsonLdMenuLines(html: string): string[] {
  const lines: string[] = [];
  const visited = new Set<unknown>();

  const collectMenuItem = (item: Record<string, unknown>) => {
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    if (!name) return;
    const desc = typeof item.description === 'string' ? item.description.trim() : '';
    const price = readOfferPrice(item.offers);
    const label = desc ? `${name} — ${desc}` : name;
    lines.push(price ? `${label} - ${price}` : `${label} - TBD`);
  };

  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object' || visited.has(node)) return;
    visited.add(node);
    if (Array.isArray(node)) {
      for (const child of node) walk(child);
      return;
    }
    const rec = node as Record<string, unknown>;
    const types = asArray(rec['@type']).map((t) => String(t).toLowerCase());
    if (types.some((t) => t.endsWith('menusection'))) {
      if (typeof rec.name === 'string' && rec.name.trim()) lines.push(`${rec.name.trim()}:`);
      for (const item of asArray(rec.hasMenuItem)) {
        if (item && typeof item === 'object') collectMenuItem(item as Record<string, unknown>);
      }
      for (const sub of asArray(rec.hasMenuSection)) walk(sub);
      return;
    }
    if (types.some((t) => t.endsWith('menuitem'))) {
      collectMenuItem(rec);
      return;
    }
    for (const key of ['@graph', 'hasMenu', 'hasMenuSection', 'hasMenuItem', 'mainEntity']) {
      if (rec[key]) walk(rec[key]);
    }
  };

  for (const match of html.matchAll(
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    try {
      walk(JSON.parse(match[1] ?? ''));
    } catch {
      // Ignore malformed third-party JSON-LD blocks.
    }
  }
  return lines;
}

/** Extracts readable menu lines from HTML, checking schema.org JSON-LD before stripping markup. */
export function htmlToMenuText(html: string): string {
  const structured = extractJsonLdMenuLines(html);
  if (structured.length > 0) return structured.join('\n');

  const withoutNoise = html
    .replace(/<script[\s\S]*?<\/script>/gi, '\n')
    .replace(/<style[\s\S]*?<\/style>/gi, '\n')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, '\n')
    .replace(/<!--[\s\S]*?-->/g, '\n');

  const withBreaks = withoutNoise
    .replace(/<\/?(?:h[1-6]|p|div|li|tr|br|section|article|header|footer|dt|dd)[^>]*>/gi, '\n')
    .replace(/<\/?(?:td|th)[^>]*>/gi, '  ')
    .replace(/<[^>]+>/g, ' ');

  return decodeEntities(withBreaks)
    .split('\n')
    .map((line) => line.replace(/[ \t]{2,}/g, '  ').trim())
    .filter(Boolean)
    .join('\n');
}

async function readBoundedText(res: Response, maxBytes: number): Promise<string> {
  const headerLen = Number(res.headers.get('content-length') ?? 0);
  if (headerLen > maxBytes) {
    throw new Problem(400, 'page_too_large', 'That website page is too large to read.');
  }
  const reader = res.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new Problem(400, 'page_too_large', 'That website page is too large to read.');
    }
    chunks.push(value);
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(Buffer.concat(chunks));
}

/**
 * Fetches a restaurant menu web page safely: validates every hop against SSRF, allows at most 3
 * redirects, enforces an 8 s timeout and a 2 MB size cap, and returns plain menu text.
 */
export async function fetchSafeWebsiteMenu(
  rawUrl: string,
  opts?: { fetchFn?: typeof fetch; resolveHost?: ResolveHost; timeoutMs?: number },
): Promise<{ finalUrl: string; text: string }> {
  const fetchFn = opts?.fetchFn ?? fetch;
  const resolveHost = opts?.resolveHost;
  let current = await assertSafePublicUrl(rawUrl, resolveHost);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    let res: Response;
    try {
      res = await fetchFn(current.href, {
        method: 'GET',
        redirect: 'manual',
        headers: {
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-GB,en;q=0.9',
          'User-Agent': 'Mozilla/5.0 (compatible; CravinsMenuReader/1.0; +https://cravins.app)',
        },
        signal: AbortSignal.timeout(opts?.timeoutMs ?? FETCH_TIMEOUT_MS),
      });
    } catch {
      throw new Problem(
        400,
        'unreachable_url',
        'Could not reach that website. Check the link or paste the menu text instead.',
      );
    }

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc || hop === MAX_REDIRECTS) {
        throw new Problem(400, 'too_many_redirects', 'That website redirected too many times.');
      }
      current = await assertSafePublicUrl(new URL(loc, current).href, resolveHost);
      continue;
    }

    if (res.status === 401 || res.status === 403) {
      throw new Problem(
        400,
        'blocked_url',
        'That website blocked automated reading. Copy and paste the menu text instead.',
      );
    }
    if (!res.ok) {
      throw new Problem(400, 'unreachable_url', `That website returned status ${res.status}.`);
    }
    const raw = await readBoundedText(res, MAX_LINK_BYTES);
    const contentType = res.headers.get('content-type') ?? '';
    const text = contentType.includes('text/plain') ? raw : htmlToMenuText(raw);
    return { finalUrl: current.href, text };
  }

  throw new Problem(400, 'too_many_redirects', 'That website redirected too many times.');
}
