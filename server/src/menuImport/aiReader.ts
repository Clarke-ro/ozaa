import sharp from 'sharp';
import { z } from 'zod';
import { outboundSignal } from '../http/outbound.ts';
import type { ParsedDraftItem } from './textParser.ts';
import type { RawModifierGroup } from './buildDraft.ts';
import { normalizeAllergens } from './spreadsheet.ts';

export type AiFileInput = {
  filename: string;
  contentType: string;
  bytes: Uint8Array;
};

export type AiReadResult = {
  items: ParsedDraftItem[];
  modifierGroups: RawModifierGroup[];
};

export type AiPhotoCandidate = {
  index: number;
  bytes: Uint8Array;
  contentType: string;
};

/**
 * Pluggable AI menu reader for photos, PDFs, and messy text. Production uses Gemini 3.5 Flash Lite
 * with optional Claude Sonnet fallback; tests pass a small deterministic fake.
 */
export type MenuAiReader = {
  readFile(file: AiFileInput): Promise<AiReadResult>;
  readText?(text: string, sourceRef: string | null): Promise<AiReadResult>;
  /** Matches extracted PDF dish photos (photoIndex) to dish indexes (dishIndex -> photoIndex). */
  matchPhotos?(
    dishes: { index: number; name: string; categoryName: string }[],
    photos: AiPhotoCandidate[],
  ): Promise<Map<number, number>>;
};

const DIETARY = z.enum(['vegetarian', 'vegan', 'gluten_free', 'halal', 'spicy']);

const aiOutputSchema = z.object({
  items: z
    .array(
      z.object({
        categoryName: z.string().min(1).max(60),
        name: z.string().min(1).max(100),
        description: z.string().max(400).nullable().optional(),
        priceCedis: z.number().min(0).max(1_000_000).nullable().optional(),
        dietary: z.array(DIETARY).optional(),
        allergens: z.array(z.string().min(1).max(40)).max(20).optional(),
        confidence: z.enum(['high', 'medium', 'low']).optional(),
        flagReason: z.string().max(120).nullable().optional(),
      }),
    )
    .max(400),
  modifierGroups: z
    .array(
      z.object({
        name: z.string().min(1).max(80),
        min: z.number().int().min(0).max(80).default(0),
        max: z.number().int().min(1).max(80).default(1),
        options: z
          .array(
            z.object({
              name: z.string().min(1).max(80),
              priceCedis: z.number().min(0).max(1_000_000).default(0),
            }),
          )
          .min(1)
          .max(80),
        itemIndexes: z.array(z.number().int().min(0)).default([]),
      }),
    )
    .max(40)
    .optional(),
});

const photoMatchSchema = z.object({
  matches: z
    .array(
      z.object({
        dishIndex: z.number().int().min(0),
        photoIndex: z.number().int().min(0),
      }),
    )
    .max(100),
});

const SYSTEM_PROMPT = `You extract restaurant menus into structured JSON.
Return ONLY valid JSON matching:
{"items":[{"categoryName":"Mains","name":"Jollof & Chicken","description":"... or null","priceCedis":65,"dietary":[],"allergens":[],"confidence":"high|medium|low","flagReason":"short reason or null"}],"modifierGroups":[{"name":"Spice level","min":0,"max":1,"options":[{"name":"Mild","priceCedis":0}],"itemIndexes":[0]}]}
Rules:
- Never invent dishes or prices. If a price is missing or blurry, set priceCedis to null, confidence to "low", and a short plain flagReason.
- Ignore website chrome: page titles, navigation bars, buttons, icon names (like watch, schedule, star, arrow_back, location_on, shopping_cart, add_2), prep times (like 15-20 mins), loading placeholders, addresses, opening hours, phone numbers, and footers.
- If the input has no real menu dishes (for example a loading screen or empty app shell), return {"items":[],"modifierGroups":[]}.
- Read prices cleanly regardless of currency symbol (GH₵, GHS, ₦, $, £, €) and put the numeric amount in priceCedis.
- Keep descriptions concise (max 2 lines) or null if none is written.
- Only include dietary tags from: vegetarian, vegan, gluten_free, halal, spicy.
- Extract any listed or clear menu allergens into allergens using standard IDs when matching (celery, gluten, crustaceans, eggs, fish, lupin, milk, molluscs, mustard, tree_nuts, peanuts, sesame, soya, sulphites) or short plain names (e.g. Coconut). Use [] if none are listed.`;

function parseAiJson(raw: string, sourceRef: string | null): AiReadResult {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  const parsed = aiOutputSchema.parse(JSON.parse(cleaned));
  return {
    items: parsed.items.map((item) => {
      const pricePesewas = item.priceCedis == null ? null : Math.round(item.priceCedis * 100);
      const allergens = item.allergens ? normalizeAllergens(item.allergens) : [];
      return {
        categoryName: item.categoryName.trim().slice(0, 60),
        name: item.name.trim().slice(0, 100),
        description: item.description?.trim().slice(0, 400) || null,
        pricePesewas,
        dietary: item.dietary ?? [],
        ...(allergens.length > 0 ? { allergens } : {}),
        confidence: pricePesewas === null ? 'low' : (item.confidence ?? 'high'),
        flagReason:
          item.flagReason ?? (pricePesewas === null ? 'Price was missing or blurry' : null),
        sourceRef,
      };
    }),
    modifierGroups: (parsed.modifierGroups ?? []).map((g, idx) => ({
      key: `grp_${idx + 1}`,
      name: g.name,
      min: g.min,
      max: g.max,
      options: g.options.map((o) => ({
        name: o.name,
        pricePesewas: Math.round(o.priceCedis * 100),
      })),
      itemIndexes: g.itemIndexes,
    })),
  };
}

const DEFAULT_GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];

async function callGemini(
  apiKey: string,
  parts: Record<string, unknown>[],
  fetchFn: typeof fetch,
  timeoutMs: number,
  models: readonly string[] = DEFAULT_GEMINI_MODELS,
): Promise<string> {
  let lastStatus = 500;
  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const res = await fetchFn(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
      signal: outboundSignal(timeoutMs),
    });
    if (res.status === 404) {
      lastStatus = 404;
      continue;
    }
    if (!res.ok) throw new Error(`Gemini error (${res.status})`);
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Gemini returned empty output');
    return text;
  }
  throw new Error(`Gemini error (${lastStatus})`);
}

async function callClaude(
  apiKey: string,
  content: Record<string, unknown>[],
  fetchFn: typeof fetch,
  timeoutMs: number,
): Promise<string> {
  const res = await fetchFn('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content }],
    }),
    signal: outboundSignal(timeoutMs),
  });
  if (!res.ok) throw new Error(`Claude error (${res.status})`);
  const data = (await res.json()) as { content?: { type?: string; text?: string }[] };
  const text = data.content?.find((b) => b.type === 'text')?.text;
  if (!text) throw new Error('Claude returned empty output');
  return text;
}

/**
 * Creates a live AI menu reader using Gemini 2.5 Flash primary + optional Claude Sonnet fallback.
 * Returns null when neither key is configured so the server runs cleanly without AI keys.
 */
export function createMenuAiReader(options: {
  geminiApiKey?: string;
  anthropicApiKey?: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}): MenuAiReader | null {
  const { geminiApiKey, anthropicApiKey } = options;
  if (!geminiApiKey && !anthropicApiKey) return null;
  const fetchFn = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? 25_000;

  return {
    async readFile(file) {
      const b64 = Buffer.from(file.bytes).toString('base64');
      if (geminiApiKey) {
        try {
          const text = await callGemini(
            geminiApiKey,
            [
              { inlineData: { mimeType: file.contentType, data: b64 } },
              { text: `Extract every menu dish from ${file.filename}.` },
            ],
            fetchFn,
            timeoutMs,
          );
          const result = parseAiJson(text, file.filename);
          if (result.items.length > 0 || !anthropicApiKey) return result;
        } catch (err) {
          if (!anthropicApiKey) throw err;
        }
      }
      if (anthropicApiKey) {
        const block =
          file.contentType === 'application/pdf'
            ? {
                type: 'document',
                source: { type: 'base64', media_type: 'application/pdf', data: b64 },
              }
            : {
                type: 'image',
                source: { type: 'base64', media_type: file.contentType, data: b64 },
              };
        const text = await callClaude(
          anthropicApiKey,
          [block, { type: 'text', text: `Extract every menu dish from ${file.filename}.` }],
          fetchFn,
          timeoutMs,
        );
        return parseAiJson(text, file.filename);
      }
      return { items: [], modifierGroups: [] };
    },
    async readText(rawText, sourceRef) {
      const prompt = `Extract every menu dish from this text:\n\n${rawText.slice(0, 40_000)}`;
      if (geminiApiKey) {
        try {
          const text = await callGemini(geminiApiKey, [{ text: prompt }], fetchFn, timeoutMs);
          const result = parseAiJson(text, sourceRef);
          if (result.items.length > 0 || !anthropicApiKey) return result;
        } catch (err) {
          if (!anthropicApiKey) throw err;
        }
      }
      if (anthropicApiKey) {
        const text = await callClaude(
          anthropicApiKey,
          [{ type: 'text', text: prompt }],
          fetchFn,
          timeoutMs,
        );
        return parseAiJson(text, sourceRef);
      }
      return { items: [], modifierGroups: [] };
    },
    async matchPhotos(dishes, photos) {
      const matched = new Map<number, number>();
      if (!geminiApiKey || dishes.length === 0 || photos.length === 0) return matched;
      const parts: Record<string, unknown>[] = [];
      for (const photo of photos.slice(0, 16)) {
        const thumb = await sharp(photo.bytes)
          .resize(256, 256, { fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 75 })
          .toBuffer();
        parts.push({ text: `Photo ${photo.index}:` });
        parts.push({ inlineData: { mimeType: 'image/jpeg', data: thumb.toString('base64') } });
      }
      const list = dishes
        .slice(0, 120)
        .map((d) => `${d.index}: ${d.name} (${d.categoryName})`)
        .join('\n');
      parts.push({
        text: `Match each food photo to the best dish from this list. Ignore logos, banners, icons, and decorative backgrounds.\nReturn ONLY JSON: {"matches":[{"dishIndex":0,"photoIndex":0}]}\nDishes:\n${list}`,
      });
      try {
        const raw = await callGemini(geminiApiKey, parts, fetchFn, timeoutMs);
        const cleaned = raw
          .trim()
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/, '');
        const parsed = photoMatchSchema.parse(JSON.parse(cleaned));
        const usedPhotos = new Set<number>();
        for (const m of parsed.matches) {
          if (m.dishIndex >= dishes.length || m.photoIndex >= photos.length) continue;
          if (matched.has(m.dishIndex) || usedPhotos.has(m.photoIndex)) continue;
          matched.set(m.dishIndex, m.photoIndex);
          usedPhotos.add(m.photoIndex);
        }
      } catch {
        // Photo matching is best-effort; never fail a menu import if it cannot match images.
      }
      return matched;
    },
  };
}
