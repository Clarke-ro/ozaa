import { and, eq, gte } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { photoStudioJobs } from '../db/schema.ts';
import type { PhotoStudioAction, PhotoStudioAllowance } from '../shared/types.ts';

export type PhotoStudioLimits = {
  cutouts: number;
  retouches: number;
  samples: number;
};

export const DEFAULT_STUDIO_LIMITS: PhotoStudioLimits = {
  cutouts: 50,
  retouches: 15,
  samples: 10,
};

/** Start of the current UTC calendar month, matching the "left this month" UI allowance. */
export function startOfMonthUtc(now: number): Date {
  const d = new Date(now);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1, 0, 0, 0, 0));
}

/** Reads how many cutouts, retouches and sample photos this venue has left this month. */
export async function studioAllowanceOf(
  db: Db,
  venueId: string,
  now: number,
  limits: PhotoStudioLimits = DEFAULT_STUDIO_LIMITS,
): Promise<PhotoStudioAllowance> {
  const since = startOfMonthUtc(now);
  const rows = await db
    .select({ action: photoStudioJobs.action, completedCount: photoStudioJobs.completedCount })
    .from(photoStudioJobs)
    .where(and(eq(photoStudioJobs.venueId, venueId), gte(photoStudioJobs.createdAt, since)));

  let usedCutouts = 0;
  let usedRetouches = 0;
  let usedSamples = 0;
  for (const row of rows) {
    if (row.action === 'cutout') usedCutouts += row.completedCount;
    else if (row.action === 'retouch') usedRetouches += row.completedCount;
    else if (row.action === 'sample') usedSamples += row.completedCount;
  }

  return {
    cutoutsRemaining: Math.max(0, limits.cutouts - usedCutouts),
    cutoutsLimit: limits.cutouts,
    retouchesRemaining: Math.max(0, limits.retouches - usedRetouches),
    retouchesLimit: limits.retouches,
    samplesRemaining: Math.max(0, limits.samples - usedSamples),
    samplesLimit: limits.samples,
  };
}

/** Remaining count for one specific action from an allowance snapshot. */
export function remainingForAction(
  allowance: PhotoStudioAllowance,
  action: PhotoStudioAction,
): number {
  if (action === 'cutout') return allowance.cutoutsRemaining;
  if (action === 'retouch') return allowance.retouchesRemaining;
  return allowance.samplesRemaining;
}
