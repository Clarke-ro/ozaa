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
