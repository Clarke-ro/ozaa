import type { VenuePublic } from '@/lib/api/types';

/** Native no-op: browser document head tags apply only on the web storefront (`VenueHead.web.tsx`). */
export function VenueHead(_props: { venue: VenuePublic | undefined }) {
  return null;
}
