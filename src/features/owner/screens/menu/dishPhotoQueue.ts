export type UploadedDishPhoto = {
  mediaId: string;
  previewUrl: string;
  suggestedName: string;
};

const CAMERA_OR_GENERIC_NAME =
  /^(?:img|pxl|dsc|dcim|mvimg|vid|photo|image|pic|picture|snap|capture|screenshot|whatsapp\s+image|signal|telegram|untitled|scan|file)[\s_-]*\d*/i;

const UUID_OR_HEX_NAME = /^[0-9a-f]{8,}$/i;

/**
 * Turns a meaningful dish filename (like `jollof-chicken.jpg`) into a clean title-cased dish name,
 * while returning `''` for camera/WhatsApp/generic filenames (like `IMG_4821.JPG`).
 */
export function guessDishNameFromFilename(filename: string): string {
  const base = filename
    .trim()
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!base || base.length < 2 || base.length > 60) return '';
  if (CAMERA_OR_GENERIC_NAME.test(base)) return '';
  if (UUID_OR_HEX_NAME.test(base.replace(/\s+/g, ''))) return '';
  if (/^\d[\d\s.]*$/.test(base)) return '';

  return base
    .split(' ')
    .map((word) => (word ? word[0]!.toUpperCase() + word.slice(1).toLowerCase() : ''))
    .join(' ');
}

/** Removes one photo from the bulk dish queue and returns the next valid active index. */
export function removeQueuedPhoto(
  queue: readonly UploadedDishPhoto[],
  index: number,
): { queue: UploadedDishPhoto[]; nextIndex: number } {
  const next = queue.filter((_, i) => i !== index);
  const nextIndex = next.length === 0 ? 0 : Math.min(index, next.length - 1);
  return { queue: next, nextIndex };
}
