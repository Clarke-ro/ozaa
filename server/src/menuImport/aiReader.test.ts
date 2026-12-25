import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMenuAiReader } from './aiReader.ts';

test('createMenuAiReader implements readText with Gemini primary and Claude fallback', async () => {
  const calls: string[] = [];
  const reader = createMenuAiReader({
    geminiApiKey: 'test_gemini_key_12345',
    anthropicApiKey: 'test_claude_key_12345',
    fetchFn: async (url) => {
      const target = String(url);
      calls.push(target);
      if (target.includes('generativelanguage.googleapis.com')) {
        return new Response('rate limited', { status: 429 });
      }
      return new Response(
        JSON.stringify({
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                items: [
                  {
                    categoryName: 'Mains',
                    name: 'Jollof & Chicken',
                    description: 'Smoky party jollof',
                    priceCedis: 65,
                    dietary: [],
                    confidence: 'high',
                    flagReason: null,
                  },
                ],
                modifierGroups: [],
              }),
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    },
  });

  assert.ok(reader);
  assert.equal(typeof reader.readText, 'function');
  const res = await reader.readText!('We sell Jollof & Chicken for sixty five cedis', 'WhatsApp');
  assert.equal(calls.length, 2);
  assert.equal(res.items.length, 1);
  assert.equal(res.items[0]?.name, 'Jollof & Chicken');
  assert.equal(res.items[0]?.pricePesewas, 6500);
  assert.equal(res.items[0]?.sourceRef, 'WhatsApp');
});

test('createMenuAiReader uses gemini-3.5-flash-lite without deprecated temperature and falls back on 404', async () => {
  const seenUrls: string[] = [];
  const bodies: Record<string, unknown>[] = [];
  const reader = createMenuAiReader({
    geminiApiKey: 'test_gemini_key_12345',
    fetchFn: async (url, init) => {
      const target = String(url);
      seenUrls.push(target);
      bodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
      if (target.includes('gemini-3.5-flash-lite')) {
        return new Response('not found', { status: 404 });
      }
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      items: [
                        {
                          categoryName: 'Grill',
                          name: 'Suya Platter',
                          description: null,
                          priceCedis: 70,
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    },
  });

  assert.ok(reader);
  const res = await reader.readText!('Suya Platter 70 cedis', 'https://bistro.example.com/menu');
  assert.equal(seenUrls.length, 2);
  assert.ok(seenUrls[0]?.includes('models/gemini-3.5-flash-lite:generateContent'));
  assert.ok(seenUrls[1]?.includes('models/gemini-3.8-flash:generateContent'));
  const genCfg = bodies[0]?.generationConfig as Record<string, unknown> | undefined;
  assert.equal(genCfg?.temperature, undefined);
  assert.equal(res.items[0]?.name, 'Suya Platter');
  assert.equal(res.items[0]?.pricePesewas, 7000);
});
