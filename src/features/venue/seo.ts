import type { Menu, VenuePublic } from '@/lib/api/types';

type Localized = { en?: string; [lang: string]: string | undefined };

const SCHEMA_DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

function pickText(text: Localized | undefined): string {
  if (!text) return '';
  if (text.en?.trim()) return text.en.trim();
  for (const value of Object.values(text)) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

export type VenueSeoMeta = {
  title: string;
  description: string;
  canonicalUrl: string;
  imageUrl?: string;
};

/** Builds browser title, meta description, Open Graph and canonical URL for a venue's web page. */
export function venueSeoMeta(venue: VenuePublic, origin: string): VenueSeoMeta {
  const base = origin.replace(/\/+$/, '');
  const title = venue.tagline?.trim()
    ? `${venue.name} — ${venue.tagline.trim()}`
    : `${venue.name} — Menu & Ordering`;
  const description =
    pickText(venue.description) ||
    venue.tagline?.trim() ||
    (venue.location?.label
      ? `Order from ${venue.name} at ${venue.location.label}.`
      : `Order online from ${venue.name}.`);
  const imageUrl = venue.banner?.url || venue.logo?.url || undefined;
  return {
    title,
    description,
    canonicalUrl: `${base}/${venue.slug}`,
    ...(imageUrl ? { imageUrl } : {}),
  };
}

/**
 * Builds schema.org Restaurant + Menu JSON-LD so search engines and maps can index each
 * restaurant's menu, prices, hours, location, and ratings directly from its Cravins web page.
 */
export function venueJsonLd(
  venue: VenuePublic,
  menu: Menu | undefined,
  origin: string,
): Record<string, unknown> {
  const base = origin.replace(/\/+$/, '');
  const venueUrl = `${base}/${venue.slug}`;
  const description = pickText(venue.description);

  const openingHoursSpecification = (venue.hours?.weekly ?? []).flatMap((slots, idx) => {
    const dayOfWeek = SCHEMA_DAYS[idx];
    if (!dayOfWeek || !slots.length) return [];
    return slots.map((slot) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek,
      opens: slot.opens,
      closes: slot.closes,
    }));
  });

  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: venue.name,
    url: venueUrl,
    ...(description ? { description } : {}),
    ...(venue.banner?.url ? { image: venue.banner.url } : {}),
    ...(venue.logo?.url ? { logo: venue.logo.url } : {}),
    ...(venue.phone ? { telephone: venue.phone } : {}),
    ...(venue.location?.label
      ? {
          address: {
            '@type': 'PostalAddress',
            streetAddress: venue.location.label,
          },
        }
      : {}),
    ...(venue.location?.lat !== undefined && venue.location?.lng !== undefined
      ? {
          geo: {
            '@type': 'GeoCoordinates',
            latitude: venue.location.lat,
            longitude: venue.location.lng,
          },
        }
      : {}),
    ...(openingHoursSpecification.length > 0 ? { openingHoursSpecification } : {}),
    ...(venue.rating && venue.rating.count > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: Number(venue.rating.average.toFixed(1)),
            reviewCount: venue.rating.count,
          },
        }
      : {}),
  };

  if (menu) {
    const visibleCategories = menu.categories.filter((c) => !c.hidden);
    const hasMenuSection = visibleCategories
      .map((category) => {
        const items = menu.items.filter((item) => item.categoryId === category.id && !item.hidden);
        if (items.length === 0) return null;
        return {
          '@type': 'MenuSection',
          name: pickText(category.name),
          hasMenuItem: items.map((item) => {
            const effectivePesewas = item.salePricePesewas ?? item.pricePesewas;
            const itemDescription = pickText(item.description);
            return {
              '@type': 'MenuItem',
              name: pickText(item.name),
              ...(itemDescription ? { description: itemDescription } : {}),
              ...(item.photo?.url ? { image: item.photo.url } : {}),
              offers: {
                '@type': 'Offer',
                price: (effectivePesewas / 100).toFixed(2),
                priceCurrency: venue.currency,
                availability: item.available
                  ? 'https://schema.org/InStock'
                  : 'https://schema.org/OutOfStock',
              },
            };
          }),
        };
      })
      .filter((section): section is NonNullable<typeof section> => section !== null);

    data.hasMenu = {
      '@type': 'Menu',
      url: `${venueUrl}/menu`,
      ...(hasMenuSection.length > 0 ? { hasMenuSection } : {}),
    };
  }

  return data;
}
