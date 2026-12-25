import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertSafePublicUrl, fetchSafeWebsiteMenu, htmlToMenuText } from './ssrf.ts';

const publicDns = async () => [{ address: '93.184.216.34', family: 4 }];

test('assertSafePublicUrl allows public https URLs and rejects http, credentials, non-443 ports and private IPs', async () => {
  const ok = await assertSafePublicUrl('https://bistro.example.com/menu', publicDns);
  assert.equal(ok.href, 'https://bistro.example.com/menu');

  // Non-https refused
  await assert.rejects(() => assertSafePublicUrl('http://bistro.example.com/menu', publicDns));
  // Embedded credentials refused
  await assert.rejects(() =>
    assertSafePublicUrl('https://user:pass@bistro.example.com', publicDns),
  );
  // Custom port refused
  await assert.rejects(() =>
    assertSafePublicUrl('https://bistro.example.com:8443/menu', publicDns),
  );
  // Private/loopback/link-local/metadata DNS results refused
  for (const address of [
    '127.0.0.1',
    '10.0.0.5',
    '172.16.0.1',
    '192.168.1.10',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '::1',
    'fc00::1',
    'fe80::1',
    '::ffff:127.0.0.1',
  ]) {
    await assert.rejects(
      () =>
        assertSafePublicUrl('https://evil.example.com/menu', async () => [
          { address, family: address.includes(':') ? 6 : 4 },
        ]),
      `expected ${address} to be rejected`,
    );
  }
});

test('fetchSafeWebsiteMenu validates redirect hops, caps redirects at 3, and caps body size at 2 MB', async () => {
  // Redirect to a private host must be blocked
  const badRedirectFetch: typeof fetch = async () =>
    new Response(null, { status: 302, headers: { location: 'https://internal.local/secret' } });
  await assert.rejects(() =>
    fetchSafeWebsiteMenu('https://public.example.com/menu', {
      fetchFn: badRedirectFetch,
      resolveHost: async (host) =>
        host === 'internal.local'
          ? [{ address: '169.254.169.254', family: 4 }]
          : [{ address: '93.184.216.34', family: 4 }],
    }),
  );

  // More than 3 redirects must be blocked
  let hops = 0;
  const loopFetch: typeof fetch = async () => {
    hops += 1;
    return new Response(null, {
      status: 302,
      headers: { location: `https://public.example.com/step-${hops}` },
    });
  };
  await assert.rejects(() =>
    fetchSafeWebsiteMenu('https://public.example.com/start', {
      fetchFn: loopFetch,
      resolveHost: publicDns,
    }),
  );

  // Oversized response (> 2 MB) refused
  const hugeFetch: typeof fetch = async () =>
    new Response('x'.repeat(2 * 1024 * 1024 + 50), {
      status: 200,
      headers: { 'content-type': 'text/html' },
    });
  await assert.rejects(() =>
    fetchSafeWebsiteMenu('https://public.example.com/huge', {
      fetchFn: hugeFetch,
      resolveHost: publicDns,
    }),
  );
});

test('htmlToMenuText strips scripts/styles and preserves menu lines', () => {
  const html = `<!doctype html><html><head><style>body{color:red}</style><script>alert(1)</script></head>
  <body><h1>MAINS</h1><p>Jollof &amp; Chicken - GHS 65</p><div>Waakye Special — GH₵45</div></body></html>`;
  const text = htmlToMenuText(html);
  assert.ok(!text.includes('alert(1)'));
  assert.ok(!text.includes('color:red'));
  assert.ok(text.includes('MAINS'));
  assert.ok(text.includes('Jollof & Chicken - GHS 65'));
  assert.ok(text.includes('Waakye Special — GH₵45'));
});

test('htmlToMenuText extracts schema.org JSON-LD Menu sections and dishes before stripping scripts', () => {
  const html = `<!doctype html><html><head>
    <script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Restaurant',
      hasMenu: {
        '@type': 'Menu',
        hasMenuSection: [
          {
            '@type': 'MenuSection',
            name: 'Grill',
            hasMenuItem: [
              {
                '@type': 'MenuItem',
                name: 'Suya Platter',
                description: 'Spiced beef with onions',
                offers: { '@type': 'Offer', price: '70', priceCurrency: 'GHS' },
              },
            ],
          },
        ],
      },
    })}</script>
  </head><body><div id="root"></div></body></html>`;

  const text = htmlToMenuText(html);
  assert.ok(text.includes('Grill'));
  assert.ok(text.includes('Suya Platter'));
  assert.ok(text.includes('70'));
});

test('fetchSafeWebsiteMenu returns a plain message when a website blocks automated requests', async () => {
  await assert.rejects(
    () =>
      fetchSafeWebsiteMenu('https://blocked.example.com/menu', {
        fetchFn: async () => new Response('Forbidden', { status: 403 }),
        resolveHost: publicDns,
      }),
    /blocked|paste/i,
  );
});

test('fetchSafeWebsiteMenu strips head/nav/header/footer/icons and detects JS-rendered SPA shells', async () => {
  const spaHtml = `<!doctype html><html>
    <head><title>PLATO Menu | Shawarma, Burgers, Pizza &amp; More</title></head>
    <body>
      <header>
        <span class="material-icons">location_on</span> Loading.. <span class="material-icons">keyboard_arrow_down</span>
        <button><span class="material-icons">arrow_back</span></button>
        <nav><span class="material-icons">search</span> <span class="material-icons">shopping_cart</span> <span>0</span> <span class="material-icons">person</span></nav>
      </header>
      <mat-icon>watch</mat-icon><span aria-hidden="true">schedule</span>
      <div id="root"></div>
      <script type="module" src="/assets/index.js"></script>
      <footer>© 2026 PLATO</footer>
    </body>
  </html>`;

  const result = await fetchSafeWebsiteMenu('https://orderplato.example.com/menu', {
    fetchFn: async () =>
      new Response(spaHtml, { status: 200, headers: { 'content-type': 'text/html' } }),
    resolveHost: publicDns,
  });

  assert.equal(result.looksLikeSpaShell, true);
  assert.ok(!result.text.includes('PLATO Menu'));
  assert.ok(!result.text.includes('location_on'));
  assert.ok(!result.text.includes('arrow_back'));
  assert.ok(!result.text.includes('shopping_cart'));
  assert.ok(!result.text.includes('watch'));
  assert.ok(!result.text.includes('schedule'));
  assert.ok(!result.text.includes('2026'));
});

test('htmlToMenuText extracts dishes from Next.js __NEXT_DATA__ when present', () => {
  const nextHtml = `<!doctype html><html><head><title>Bistro</title></head><body>
    <div id="__next"></div>
    <script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
      props: {
        pageProps: {
          categories: [
            {
              name: 'Burgers',
              items: [
                { name: 'Classic Beef Burger', description: 'Cheddar and house sauce', price: 85 },
                { name: 'Crispy Chicken Burger', description: 'Spicy mayo', price: 75 },
              ],
            },
          ],
        },
      },
    })}</script>
  </body></html>`;

  const text = htmlToMenuText(nextHtml);
  assert.ok(text.includes('Burgers'));
  assert.ok(text.includes('Classic Beef Burger'));
  assert.ok(text.includes('85'));
  assert.ok(text.includes('Crispy Chicken Burger'));
});
