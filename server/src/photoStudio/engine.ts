import { outboundSignal } from '../http/outbound.ts';

/**
 * Pluggable image AI backend for Photo Studio.
 * - `removeBackground`: fal.ai Bria RMBG 3.0 (falls back to BiRefNet v2 if configured)
 * - `relight`: Gemini Image (Nano Banana) preserving the real dish
 * - `generateSample`: opt-in Gemini Image sample photo for photo-less dishes
 * Tests inject a small deterministic fake producing real PNG buffers via sharp.
 */
export type PhotoStudioEngine = {
  removeBackground?(imageBytes: Uint8Array, contentType: string): Promise<Uint8Array>;
  relight?(imageBytes: Uint8Array, contentType: string, dishName: string): Promise<Uint8Array>;
  generateSample?(dishName: string, description: string): Promise<Uint8Array>;
};

const FAL_RMBG_URL = 'https://fal.run/fal-ai/bria/background/remove';
const DEFAULT_GEMINI_IMAGE_MODELS = ['gemini-3.1-flash-lite-image', 'gemini-3.1-flash-image'];

async function fetchBytes(
  url: string,
  fetchFn: typeof fetch,
  timeoutMs: number,
): Promise<Uint8Array> {
  const res = await fetchFn(url, { signal: outboundSignal(timeoutMs) });
  if (!res.ok) throw new Error(`Image fetch failed (${res.status})`);
  return new Uint8Array(await res.arrayBuffer());
}

async function callGeminiImage(
  apiKey: string,
  parts: Record<string, unknown>[],
  fetchFn: typeof fetch,
  timeoutMs: number,
): Promise<Uint8Array> {
  let lastStatus = 500;
  for (const model of DEFAULT_GEMINI_IMAGE_MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const res = await fetchFn(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: { responseModalities: ['IMAGE'] },
      }),
      signal: outboundSignal(timeoutMs),
    });
    if (res.status === 404) {
      lastStatus = 404;
      continue;
    }
    if (!res.ok) throw new Error(`Gemini image error (${res.status})`);
    const data = (await res.json()) as {
      candidates?: {
        content?: { parts?: { inlineData?: { data?: string; mimeType?: string } }[] };
      }[];
    };
    const b64 = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData
      ?.data;
    if (!b64) throw new Error('Gemini image returned no image data');
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  throw new Error(`Gemini image error (${lastStatus})`);
}

/**
 * Live Photo Studio engine backed by fal.ai (Bria RMBG 3.0) and Gemini Image.
 * Returns null when neither key is set so the server runs cleanly without AI keys.
 */
export function createPhotoStudioEngine(options: {
  falApiKey?: string;
  geminiApiKey?: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}): PhotoStudioEngine | null {
  const { falApiKey, geminiApiKey } = options;
  if (!falApiKey && !geminiApiKey) return null;
  const fetchFn = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? 30_000;

  return {
    removeBackground: falApiKey
      ? async (imageBytes, contentType) => {
          const dataUri = `data:${contentType};base64,${Buffer.from(imageBytes).toString('base64')}`;
          const res = await fetchFn(FAL_RMBG_URL, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Key ${falApiKey}`,
            },
            body: JSON.stringify({ image_url: dataUri }),
            signal: outboundSignal(timeoutMs),
          });
          if (!res.ok) throw new Error(`fal.ai background removal error (${res.status})`);
          const data = (await res.json()) as { image?: { url?: string } };
          if (!data.image?.url) throw new Error('fal.ai returned no cutout image');
          return fetchBytes(data.image.url, fetchFn, timeoutMs);
        }
      : undefined,

    relight: geminiApiKey
      ? async (imageBytes, contentType, dishName) => {
          const b64 = Buffer.from(imageBytes).toString('base64');
          return callGeminiImage(
            geminiApiKey,
            [
              { inlineData: { mimeType: contentType, data: b64 } },
              {
                text: `Studio food photography relighting for "${dishName}". Keep the exact real dish, ingredients, portion size, and plate completely unchanged. Only improve lighting, colour balance, sharpness, and place on a clean neutral studio background.`,
              },
            ],
            fetchFn,
            timeoutMs,
          );
        }
      : undefined,

    generateSample: geminiApiKey
      ? async (dishName, description) => {
          const hint = description ? ` (${description})` : '';
          return callGeminiImage(
            geminiApiKey,
            [
              {
                text: `Clean overhead studio food photograph of "${dishName}"${hint}, authentic West African / Ghanaian restaurant plating on a simple matte ceramic plate, soft natural daylight, plain white background, no text, no watermark.`,
              },
            ],
            fetchFn,
            timeoutMs,
          );
        }
      : undefined,
  };
}
