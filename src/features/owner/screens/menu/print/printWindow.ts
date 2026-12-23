import { Platform } from 'react-native';
import { env } from '@/lib/env';

/** Printing a menu PDF needs a browser window. Native builds would need expo-print. */
export const canPrintMenu = Platform.OS === 'web' && typeof window !== 'undefined';

function toAbsoluteWebUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/') && typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}${trimmed}`;
  }
  return null;
}

/**
 * Resolves a dish photo URL so it loads inside an `about:blank` print popup.
 * In mock mode, maps `/media/...` sample paths to their bundled web asset URL.
 */
export function resolvePrintPhoto(url: string): string | null {
  if (env.EXPO_PUBLIC_API_MODE === 'mock') {
    const mod =
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('@/mocks/resolveMedia') as typeof import('@/mocks/resolveMedia');
    const asset = mod.resolveMedia(url);
    if (typeof asset === 'string') return toAbsoluteWebUrl(asset);
    if (asset && typeof asset === 'object' && 'uri' in asset && typeof asset.uri === 'string') {
      return toAbsoluteWebUrl(asset.uri);
    }
    return null;
  }
  return toAbsoluteWebUrl(url);
}

/**
 * Opens a browser print window for the menu HTML and waits briefly for dish photos to load
 * before opening the print / Save as PDF dialog. Returns false if pop-ups are blocked.
 */
export function openPrintMenu(html: string): boolean {
  if (!canPrintMenu) return false;
  const win = window.open('', '_blank');
  if (!win) return false;
  win.document.write(html);
  win.document.close();
  win.focus();

  let printed = false;
  const trigger = () => {
    if (printed) return;
    printed = true;
    win.print();
  };

  const imgs = Array.from(win.document.images ?? []);
  if (imgs.length === 0) {
    setTimeout(trigger, 200);
    return true;
  }

  let pending = imgs.filter((img) => !img.complete).length;
  if (pending === 0) {
    setTimeout(trigger, 150);
    return true;
  }
  const onDone = () => {
    pending -= 1;
    if (pending <= 0) setTimeout(trigger, 100);
  };
  for (const img of imgs) {
    if (img.complete) continue;
    img.addEventListener('load', onDone, { once: true });
    img.addEventListener('error', onDone, { once: true });
  }
  // Never hang the print dialog if a photo is slow or offline.
  setTimeout(trigger, 900);
  return true;
}
