import { Platform } from 'react-native';
import { api } from '@/lib/api';
import { env } from '@/lib/env';
import { registerMockUpload } from '@/mocks/mediaRegistry';
import { shrinkImage } from './shrinkImage';

export type MediaKind = 'banner' | 'logo' | 'dish_photo';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
// The contract's limit (api/openapi.yaml, ownerCreateMediaUpload): 5 MB keeps guest pages quick.
// Most phone photos fit; a bigger one is refused here before anything is sent.
const MAX_BYTES = 5 * 1024 * 1024;

export type UploadResult =
  | { ok: true; mediaId: string; previewUrl: string }
  | { ok: false; reason: 'cancelled' | 'unsupported' | 'type' | 'size' | 'failed' };

export type LocalImageResult =
  | { ok: true; dataUrl: string }
  | { ok: false; reason: 'cancelled' | 'unsupported' | 'type' | 'size' | 'failed' };

/** True where a file can be picked. Phones need expo-image-picker, which is not installed yet. */
export const canPickImages = Platform.OS === 'web' && typeof document !== 'undefined';

function pickFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = TYPES.join(',');
    input.onchange = () => resolve(input.files?.[0] ?? null);
    // Some browsers fire no event on cancel; `cancel` covers the ones that do.
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}

function measure(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({ width: 0, height: 0 });
    img.src = url;
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('read_failed'));
    reader.readAsDataURL(blob);
  });
}

async function uploadBlob(venueId: string, kind: MediaKind, blob: Blob): Promise<UploadResult> {
  try {
    const contentType = blob.type || 'image/jpeg';
    const slot = await api.ownerCreateMediaUpload(venueId, {
      kind,
      contentType,
      sizeBytes: blob.size,
    });
    const previewUrl = URL.createObjectURL(blob);
    if (env.EXPO_PUBLIC_API_MODE === 'mock') {
      registerMockUpload(slot.mediaId, { url: previewUrl, ...(await measure(previewUrl)) });
    } else {
      const put = await fetch(slot.uploadUrl, {
        method: 'PUT',
        body: blob,
        headers: { 'Content-Type': contentType },
      });
      if (!put.ok) return { ok: false, reason: 'failed' };
    }
    return { ok: true, mediaId: slot.mediaId, previewUrl };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

/** Lets the owner choose a photo, then uploads it. Returns the media id to save on the dish or venue. */
export async function pickAndUploadImage(venueId: string, kind: MediaKind): Promise<UploadResult> {
  if (!canPickImages) return { ok: false, reason: 'unsupported' };
  const picked = await pickFile();
  if (!picked) return { ok: false, reason: 'cancelled' };
  if (!TYPES.includes(picked.type)) return { ok: false, reason: 'type' };
  // Shrunk first, so guests download a few hundred KB instead of the phone's full photo, and a
  // big photo that shrinks under the limit is accepted instead of refused.
  const file = await shrinkImage(picked, kind);
  if (file.size > MAX_BYTES) return { ok: false, reason: 'size' };
  return uploadBlob(venueId, kind, file);
}

/** Picks and shrinks an image locally as a data URL so onboarding can cache it before the venue exists. */
export async function pickLocalImageDataUrl(kind: MediaKind): Promise<LocalImageResult> {
  if (!canPickImages) return { ok: false, reason: 'unsupported' };
  const picked = await pickFile();
  if (!picked) return { ok: false, reason: 'cancelled' };
  if (!TYPES.includes(picked.type)) return { ok: false, reason: 'type' };
  const file = await shrinkImage(picked, kind);
  if (file.size > MAX_BYTES) return { ok: false, reason: 'size' };
  try {
    const dataUrl = await blobToDataUrl(file);
    return { ok: true, dataUrl };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

/** Uploads a cached data URL to a newly created venue and returns its media id. */
export async function uploadDataUrl(
  venueId: string,
  kind: MediaKind,
  dataUrl: string,
): Promise<UploadResult> {
  try {
    const response = await fetch(dataUrl);
    const blob = await response.blob();
    return uploadBlob(venueId, kind, blob);
  } catch {
    return { ok: false, reason: 'failed' };
  }
}
