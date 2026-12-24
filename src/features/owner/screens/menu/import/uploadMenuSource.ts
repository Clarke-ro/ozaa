import { Platform } from 'react-native';
import { api } from '@/lib/api';
import { env } from '@/lib/env';
import type { MenuImportSourceFile, MenuSourceContentType } from '@/lib/api/types';

export const MAX_SOURCE_FILES = 12;
const MAX_BYTES = 15 * 1024 * 1024;
// Resize phone photos larger than 3.5 MB to max 2200px JPEG so they fit under 5 MB buckets
// while keeping small printed menu prices razor-sharp for OCR.
const SHRINK_THRESHOLD_BYTES = 3.5 * 1024 * 1024;
const MAX_PHOTO_EDGE = 2200;

const EXT_TO_MIME: Record<string, MenuSourceContentType> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
  csv: 'text/csv',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

const ACCEPT_ATTR = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'text/csv',
  '.csv',
  '.xlsx',
  '.docx',
].join(',');

export type StagedMenuFile = MenuImportSourceFile & {
  sizeBytes: number;
  /** Read locally for CSV files so CSV imports work without needing storage MIME changes. */
  localText?: string;
};

export type PickMenuFilesResult =
  | { ok: true; files: StagedMenuFile[] }
  | {
      ok: false;
      reason: 'cancelled' | 'unsupported' | 'type' | 'size' | 'failed';
      detail?: string;
    };

export const canPickMenuFiles = Platform.OS === 'web' && typeof document !== 'undefined';

function resolveMime(file: File): MenuSourceContentType | null {
  const known = Object.values(EXT_TO_MIME);
  if (known.includes(file.type as MenuSourceContentType)) {
    return file.type as MenuSourceContentType;
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return EXT_TO_MIME[ext] ?? null;
}

function selectFilesFromBrowser(cameraOnly: boolean): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = !cameraOnly;
    input.accept = cameraOnly ? 'image/*' : ACCEPT_ATTR;
    if (cameraOnly) input.setAttribute('capture', 'environment');
    // Attaching to document.body is required on iOS Safari so onchange fires reliably.
    input.style.position = 'fixed';
    input.style.opacity = '0';
    input.style.pointerEvents = 'none';
    input.style.width = '0';
    input.style.height = '0';
    document.body.appendChild(input);

    let settled = false;
    const finish = (files: File[]) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(files);
    };
    input.onchange = () => finish(Array.from(input.files ?? []));
    input.addEventListener('cancel', () => finish([]));
    input.click();
  });
}

async function maybeShrinkMenuPhoto(
  file: File,
  contentType: MenuSourceContentType,
): Promise<{ body: Blob; contentType: MenuSourceContentType; sizeBytes: number }> {
  if (!contentType.startsWith('image/') || file.size <= SHRINK_THRESHOLD_BYTES) {
    return { body: file, contentType, sizeBytes: file.size };
  }
  try {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new window.Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('decode_failed'));
        el.src = url;
      });
      const scale = Math.min(1, MAX_PHOTO_EDGE / Math.max(img.naturalWidth, img.naturalHeight, 1));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return { body: file, contentType, sizeBytes: file.size };
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.88),
      );
      if (blob && blob.size > 0 && blob.size < file.size) {
        return { body: blob, contentType: 'image/jpeg', sizeBytes: blob.size };
      }
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    // Fall back to the original file if canvas decode is unavailable.
  }
  return { body: file, contentType, sizeBytes: file.size };
}

async function storageErrorDetail(res: Response): Promise<string | undefined> {
  const raw = await res.text().catch(() => '');
  const lower = raw.toLowerCase();
  if (res.status === 415 || lower.includes('mime') || lower.includes('not supported')) {
    return 'Storage rejected this file type. Allow PDF, CSV, Excel and Word in your Supabase bucket or set MENU_SOURCE_BUCKET.';
  }
  if (res.status === 413 || lower.includes('maximum allowed size') || lower.includes('too large')) {
    return 'This file is larger than your storage bucket limit. Raise the Supabase bucket limit to 15 MB or pick a smaller file.';
  }
  return undefined;
}

/** Picks and uploads up to `remaining` menu source files into private 24h auto-swept storage. */
export async function pickAndUploadMenuFiles(
  venueId: string,
  remaining: number,
  cameraOnly = false,
): Promise<PickMenuFilesResult> {
  if (!canPickMenuFiles) return { ok: false, reason: 'unsupported' };
  const picked = await selectFilesFromBrowser(cameraOnly);
  if (picked.length === 0) return { ok: false, reason: 'cancelled' };

  const slice = picked.slice(0, Math.max(1, remaining));
  const staged: StagedMenuFile[] = [];

  for (const file of slice) {
    const rawType = resolveMime(file);
    if (!rawType) return { ok: false, reason: 'type' };
    if (file.size <= 0 || file.size > MAX_BYTES) return { ok: false, reason: 'size' };

    // CSV files are plain text: read locally so they work without touching image-only buckets.
    if (rawType === 'text/csv') {
      try {
        const localText = await file.text();
        staged.push({
          mediaId: `local_csv_${Date.now()}_${staged.length}`,
          filename: file.name,
          contentType: 'text/csv',
          sizeBytes: file.size,
          localText,
        });
        continue;
      } catch {
        return { ok: false, reason: 'failed' };
      }
    }

    try {
      const prepared = await maybeShrinkMenuPhoto(file, rawType);
      const slot = await api.ownerCreateMenuSourceUpload(venueId, {
        filename: file.name,
        contentType: prepared.contentType,
        sizeBytes: prepared.sizeBytes,
      });
      if (env.EXPO_PUBLIC_API_MODE !== 'mock') {
        const put = await fetch(slot.uploadUrl, {
          method: 'PUT',
          body: prepared.body,
          headers: { 'Content-Type': prepared.contentType },
        });
        if (!put.ok) {
          return { ok: false, reason: 'failed', detail: await storageErrorDetail(put) };
        }
      }
      staged.push({
        mediaId: slot.mediaId,
        filename: file.name,
        contentType: prepared.contentType,
        sizeBytes: prepared.sizeBytes,
      });
    } catch (err) {
      const detail = err instanceof Error && err.message ? err.message : undefined;
      return { ok: false, reason: 'failed', detail };
    }
  }

  return { ok: true, files: staged };
}
