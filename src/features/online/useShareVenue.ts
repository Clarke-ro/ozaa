import { useEffect, useState } from 'react';
import type { VenuePublic } from '@/lib/api/types';
import { env } from '@/lib/env';
import { shareVenueLink } from '@/features/venue';

/** Shares the venue's online menu link: the phone's share sheet, or a copy with "Link copied". */
export function useShareVenue(venue: Pick<VenuePublic, 'slug' | 'name'>) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(id);
  }, [copied]);
  const share = () => {
    const origin = globalThis.location?.origin;
    const base =
      typeof origin === 'string' && origin.startsWith('http') ? origin : env.EXPO_PUBLIC_SITE_URL;
    void shareVenueLink(`${base}/${venue.slug}`, venue.name).then((result) => {
      if (result === 'copied') setCopied(true);
    });
  };
  return { share, copied };
}
