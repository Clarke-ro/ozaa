import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBrowserRenderer } from './browserRender.ts';

test('createBrowserRenderer returns null when no browser credentials are configured', () => {
  assert.equal(createBrowserRenderer({}), null);
  assert.equal(createBrowserRenderer({ cloudflareAccountId: 'acct_only' }), null);
});

test('createBrowserRenderer uses Browserless /content and falls back to Cloudflare on 429', async () => {
  const calls: { url: string; auth: string | null; body: unknown }[] = [];
  const renderer = createBrowserRenderer({
    browserlessToken: 'secret_bl_token_12345',
    cloudflareAccountId: 'cf_acct_12345',
    cloudflareApiToken: 'secret_cf_token_12345',
    fetchFn: async (input, init) => {
      const url = String(input);
      const headers = new Headers(init?.headers);
      calls.push({
        url,
        auth: headers.get('authorization'),
        body: init?.body ? JSON.parse(String(init.body)) : null,
      });
      if (url.includes('browserless.io/content')) {
        return new Response('rate limited', { status: 429 });
      }
      return new Response(
        JSON.stringify({
          success: true,
          result: '<html><body><main><h2>DRINKS</h2><p>Sobolo - GH₵ 18</p></main></body></html>',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    },
  });

  assert.ok(renderer);
  const html = await renderer.renderHtml('https://orderplato.example.com/menu');
  assert.equal(calls.length, 2);
  assert.ok(calls[0]?.url.includes('browserless.io/content'));
  assert.equal(
    calls[1]?.url,
    'https://api.cloudflare.com/client/v4/accounts/cf_acct_12345/browser-rendering/content',
  );
  assert.equal(calls[1]?.auth, 'Bearer secret_cf_token_12345');
  assert.ok(html?.includes('Sobolo - GH₵ 18'));
});

test('createBrowserRenderer returns null when Browserless reports target 403 via X-Response-Code', async () => {
  const renderer = createBrowserRenderer({
    browserlessToken: 'secret_bl_token_12345',
    fetchFn: async () =>
      new Response('<html>Forbidden</html>', {
        status: 200,
        headers: { 'X-Response-Code': '403' },
      }),
  });

  assert.ok(renderer);
  const html = await renderer.renderHtml('https://blocked.example.com/menu');
  assert.equal(html, null);
});
