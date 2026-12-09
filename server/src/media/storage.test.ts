import { test } from 'node:test';
import assert from 'node:assert/strict';
import { supabaseStorage } from './storage.ts';

// A 2×3 PNG: the signature, then the IHDR chunk that holds the size.
const PNG = Buffer.from('89504e470d0a1a0a0000000d494844520000000200000003080600000000', 'hex');

test('Supabase: signs a one-file upload, reads the photo back, and saves the resized copy', async () => {
  const seen: { url: string; method: string; headers: Record<string, string> }[] = [];
  const fetchFn = (async (url: string, init?: RequestInit) => {
    seen.push({
      url,
      method: init?.method ?? 'GET',
      headers: (init?.headers ?? {}) as Record<string, string>,
    });
    if (url.includes('/upload/sign/'))
      return Response.json({ url: '/object/upload/sign/media/v1/a.png?token=abc' });
    if (url.endsWith('/missing.png')) return new Response('not found', { status: 400 });
    if (url.endsWith('/huge.png'))
      return new Response(PNG, { headers: { 'content-length': String(50 * 1024 * 1024) } });
    if (init?.method === 'POST') return Response.json({ Key: 'media/v1/a-1080.webp' });
    return new Response(PNG);
  }) as typeof fetch;
  const storage = supabaseStorage({
    url: 'https://p.supabase.co/',
    secretKey: 'sb_secret_example_key_123',
    bucket: 'media',
    fetchFn,
  });

  assert.equal(
    await storage.signUpload('v1/a.png'),
    'https://p.supabase.co/storage/v1/object/upload/sign/media/v1/a.png?token=abc',
  );
  assert.equal(seen[0]!.headers.apikey, 'sb_secret_example_key_123');
  assert.equal(
    storage.publicUrl('v1/a.png'),
    'https://p.supabase.co/storage/v1/object/public/media/v1/a.png',
  );
  assert.deepEqual(await storage.download('v1/a.png'), new Uint8Array(PNG));
  // Reading uses the public file, with no key.
  assert.equal(seen[1]!.headers.apikey, undefined);
  assert.equal(await storage.download('v1/missing.png'), null);
  assert.equal(await storage.download('v1/huge.png'), null, 'far bigger than any upload: not read');

  await storage.put('v1/a-1080.webp', new Uint8Array([1, 2]), 'image/webp');
  const put = seen.at(-1)!;
  assert.equal(put.url, 'https://p.supabase.co/storage/v1/object/media/v1/a-1080.webp');
  assert.equal(put.headers.apikey, 'sb_secret_example_key_123');
  assert.equal(put.headers['Content-Type'], 'image/webp');
});

test('Supabase: deletes a file with the secret key, and logs a failure instead of throwing', async () => {
  const seen: { url: string; method: string; headers: Record<string, string> }[] = [];
  const logged: Record<string, unknown>[] = [];
  let status = 200;
  const fetchFn = (async (url: string, init?: RequestInit) => {
    seen.push({
      url,
      method: init?.method ?? 'GET',
      headers: (init?.headers ?? {}) as Record<string, string>,
    });
    return new Response('{}', { status });
  }) as typeof fetch;
  const storage = supabaseStorage({
    url: 'https://p.supabase.co',
    secretKey: 'sb_secret_example_key_123',
    bucket: 'media',
    fetchFn,
    log: (entry) => void logged.push({ ...entry }),
  });

  await storage.remove('v1/a.jpg');
  assert.equal(seen[0]!.method, 'DELETE');
  assert.equal(seen[0]!.url, 'https://p.supabase.co/storage/v1/object/media/v1/a.jpg');
  assert.equal(seen[0]!.headers.apikey, 'sb_secret_example_key_123');
  assert.deepEqual(logged, []);

  // Already gone is fine; anything else is logged with its status, never the file's name.
  status = 404;
  await storage.remove('v1/a.jpg');
  assert.deepEqual(logged, []);
  status = 500;
  await storage.remove('v1/a.jpg');
  assert.deepEqual(logged, [{ event: 'media_original_not_deleted', status: 500 }]);
});
