import { z } from 'zod';

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const words = z.string().max(120);
const count = z.number().int().min(0).max(10_000);

/**
 * The body of PUT /owner/venues/{venueId}/loyalty, as LoyaltyProgram in api/openapi.yaml.
 * The rule fields (earn, tiers, rewards and the rest) are checked in full by parseProgramme in
 * shared/loyaltyFacts.ts. The other settings are only stored and sent back, so they are checked
 * here, and any key the contract doesn't have is refused: nothing else ends up in the database.
 */
export const programmeBody = z
  .object({
    enabled: z.unknown(),
    currency: z.unknown(),
    earn: z.unknown(),
    tiers: z.unknown(),
    rewards: z.unknown(),
    expiryDays: z.unknown(),
    claimTtlSeconds: z.unknown(),
    birthdayTreat: z.unknown(),
    // Read-only: the app sends back what it read. Ignored.
    memberCount: z.unknown(),
    stampOnPaidOrder: z.boolean().optional(),
    programKind: z.enum(['rewards_pass', 'stamp_card', 'both']).optional(),
    cooldown: z.enum(['none', '1h', '4h', '1d']).optional(),
    lockscreenMessage: z.string().max(60).optional(),
    stampsRequired: count.optional(),
    secondTierReward: words.optional(),
    secondTierStamps: count.optional(),
    automations: z
      .object({
        welcomeReward: words,
        birthdayReward: words,
        winbackDays: count,
        winbackReward: words,
        reviewAskReward: words,
      })
      .partial()
      .strict()
      .optional(),
    passAppearance: z
      .object({
        bgHex: hex,
        textHex: hex,
        coverUrl: z.string().max(500),
        logoUrl: z.string().max(500),
      })
      .partial()
      .strict()
      .optional(),
  })
  .strict();

/** The settings stored beside the rules (everything but the rules and the member count). */
export const EXTRA_KEYS = [
  'stampOnPaidOrder',
  'programKind',
  'cooldown',
  'lockscreenMessage',
  'stampsRequired',
  'secondTierReward',
  'secondTierStamps',
  'automations',
  'passAppearance',
] as const;

/** Only the extra settings, from a checked body or from a stored programme. */
export function extrasOf(source: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    EXTRA_KEYS.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]),
  );
}
