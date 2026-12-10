import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { VenuePublic } from '@/lib/api/types';
import { guestKeys } from '@/lib/queryKeys';
import { venueJsonLd, venueSeoMeta } from './seo';

const JSON_LD_ID = 'cravins-venue-jsonld';

function setMeta(attr: 'name' | 'property', key: string, content: string | undefined) {
  const selector = `meta[${attr}="${key}"]`;
  const existing = document.head.querySelector<HTMLMetaElement>(selector);
  if (!content) {
    existing?.remove();
    return;
  }
  const el = existing ?? document.createElement('meta');
  el.setAttribute(attr, key);
  el.setAttribute('content', content);
  if (!existing) document.head.appendChild(el);
}

function setCanonical(href: string) {
  const existing = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  const el = existing ?? document.createElement('link');
  el.setAttribute('rel', 'canonical');
  el.setAttribute('href', href);
  if (!existing) document.head.appendChild(el);
}

function setJsonLd(payload: Record<string, unknown>) {
  const existing = document.getElementById(JSON_LD_ID) as HTMLScriptElement | null;
  const el = existing ?? document.createElement('script');
  el.id = JSON_LD_ID;
  el.type = 'application/ld+json';
  el.textContent = JSON.stringify(payload);
  if (!existing) document.head.appendChild(el);
}

/**
 * Keeps document title, Open Graph tags, canonical URL and schema.org Restaurant + Menu JSON-LD
 * in sync with the active venue's web storefront without adding a runtime dependency.
 */
export function VenueHead({ venue }: { venue: VenuePublic | undefined }) {
  const slug = venue?.slug ?? '';
  // Passively reads cached menu data whenever the guest visits the menu without extra fetches.
  const menu = useQuery({
    queryKey: guestKeys.menu(slug),
    queryFn: () => api.getMenu(slug),
    enabled: false,
  });

  useEffect(() => {
    if (!venue || typeof document === 'undefined' || typeof window === 'undefined') return;
    const origin = window.location.origin;
    const meta = venueSeoMeta(venue, origin);
    const previousTitle = document.title;

    document.title = meta.title;
    setMeta('name', 'description', meta.description);
    setMeta('property', 'og:type', 'website');
    setMeta('property', 'og:title', meta.title);
    setMeta('property', 'og:description', meta.description);
    setMeta('property', 'og:url', meta.canonicalUrl);
    setMeta('property', 'og:image', meta.imageUrl);
    setMeta('name', 'twitter:card', meta.imageUrl ? 'summary_large_image' : 'summary');
    setCanonical(meta.canonicalUrl);
    setJsonLd(venueJsonLd(venue, menu.data, origin));

    return () => {
      document.title = previousTitle;
      document.getElementById(JSON_LD_ID)?.remove();
    };
  }, [venue, menu.data]);

  return null;
}
