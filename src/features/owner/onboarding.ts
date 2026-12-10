const RESERVED_SLUGS = new Set([
  'owner',
  'api',
  't',
  'legal',
  'help',
  'dev',
  'assets',
  'sample',
  'icons',
  'auth',
  'webhooks',
]);

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Converts a venue name into a URL-safe menu link slug (e.g. "Osu Grill House" -> "osu-grill-house"). */
export function slugifyVenueName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug.trim().toLowerCase());
}

export function isValidSlug(slug: string): boolean {
  const clean = slug.trim().toLowerCase();
  return (
    clean.length >= 2 && clean.length <= 60 && SLUG_RE.test(clean) && !RESERVED_SLUGS.has(clean)
  );
}
