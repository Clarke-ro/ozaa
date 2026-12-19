import { Platform } from 'react-native';
import { api } from '@/lib/api';
import { env } from '@/lib/env';
import type { MenuImportSourceFile, MenuSourceContentType } from '@/lib/api/types';

export const MAX_SOURCE_FILES = 12;
const MAX_BYTES = 15 * 1024 * 1024;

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
  /** Read locally for CSV files so deterministic mock/client flows can parse real uploaded CSVs too. */
  localText?: string;
};

export type PickMenuFilesResult =
  | { ok: true; files: StagedMenuFile[] }
  | { ok: false; reason: 'cancelled' | 'unsupported' | 'type' | 'size' | 'failed' };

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
    input.onchange = () => resolve(Array.from(input.files ?? []));
    input.addEventListener('cancel', () => resolve([]));
    input.click();
  });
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
    const contentType = resolveMime(file);
    if (!contentType) return { ok: false, reason: 'type' };
    if (file.size <= 0 || file.size > MAX_BYTES) return { ok: false, reason: 'size' };

    try {
      const slot = await api.ownerCreateMenuSourceUpload(venueId, {
        filename: file.name,
        contentType,
        sizeBytes: file.size,
      });
      if (env.EXPO_PUBLIC_API_MODE !== 'mock') {
        const put = await fetch(slot.uploadUrl, {
          method: 'PUT',
          body: file,
          headers: { 'Content-Type': contentType },
        });
        if (!put.ok) return { ok: false, reason: 'failed' };
      }
      const localText = contentType === 'text/csv' ? await file.text() : undefined;
      staged.push({
        mediaId: slot.mediaId,
        filename: file.name,
        contentType,
        sizeBytes: file.size,
        localText,
      });
    } catch {
      return { ok: false, reason: 'failed' };
    }
  }

  return { ok: true, files: staged };
}
