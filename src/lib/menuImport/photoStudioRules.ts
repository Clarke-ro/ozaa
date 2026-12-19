import type { ChannelKind, Image, MenuItem, PhotoStudioAction } from '@/lib/api/types';

export type PhotoBadgeKind = 'missing' | 'original' | 'cutout' | 'retouched' | 'sample';

/** Picks eligible menu items for a batch Photo Studio action. */
export function filterItemsForAction(
  items: readonly MenuItem[],
  action: PhotoStudioAction,
): MenuItem[] {
  if (action === 'sample') {
    return items.filter((item) => !item.photo);
  }
  // Cutout and Studio Retouch operate on real kitchen photos, never synthetic samples.
  return items.filter((item) => Boolean(item.photo && !item.photo.sample));
}

/** Classifies a dish photo for crisp status tags in Menu and Photo Studio. */
export function photoBadgeOf(photo: Image | null | undefined): PhotoBadgeKind {
  if (!photo) return 'missing';
  if (photo.sample) return 'sample';
  if (photo.aiEdited) return 'retouched';
  if (photo.cutout) return 'cutout';
  return 'original';
}

/**
 * Channel safety rule: AI sample photos stay off Chowdeck unless the owner explicitly opts in,
 * so delivery listings never misrepresent the kitchen's real plates.
 */
export function canExportPhotoToChannel(
  photo: Image | null | undefined,
  channel: ChannelKind,
  allowSampleOnChannels = false,
): boolean {
  if (!photo) return false;
  if (photo.sample && channel === 'chowdeck' && !allowSampleOnChannels) return false;
  return true;
}

/** True when a dish card should render the plate as a transparent floating cutout without crop zoom. */
export function usesTransparentCutout(photo: Image | null | undefined): boolean {
  return Boolean(photo?.cutout);
}
