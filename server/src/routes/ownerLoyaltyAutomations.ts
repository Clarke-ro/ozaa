import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { body } from '../http/problem.ts';
import type { Log } from '../log.ts';
import {
  decideLoyaltyAction,
  readAutomationsView,
  scanLoyaltyAutomations,
  updateAutomationsConfig,
} from '../loyalty/agentStore.ts';
import { createSandboxOutreachSender, type OutreachSender } from '../loyalty/outreachSender.ts';
import { roleAt, ROLES, signedIn, type OwnerDeps } from '../owner/staff.ts';
import { venueRowById } from '../venues/venueData.ts';

const playbookSchema = z.object({
  kind: z.enum(['winback', 'birthday', 'vip_milestone', 'low_rating_recovery']),
  enabled: z.boolean(),
  triggerDays: z.number().int().min(1).max(180),
  rewardLabel: z.string().trim().min(1).max(60),
  rewardPercent: z.number().int().min(0).max(80).optional(),
  rewardPesewas: z.number().int().min(0).optional(),
  bonusStamps: z.number().int().min(0).max(10).optional(),
  channel: z.enum(['sms', 'whatsapp']),
  requiresApproval: z.boolean(),
});

const patchSchema = z.object({
  settings: z
    .object({
      approvalMode: z.enum(['ask_first', 'auto']).optional(),
      monthlyBudgetPesewas: z.number().int().min(0).optional(),
      cooldownDays: z.number().int().min(1).max(90).optional(),
      quietStartHour: z.number().int().min(0).max(23).optional(),
      quietEndHour: z.number().int().min(0).max(23).optional(),
    })
    .optional(),
  playbooks: z.array(playbookSchema).optional(),
});

const decisionSchema = z.object({
  decision: z.enum(['approve', 'dismiss']),
  message: z.string().trim().min(1).max(400).optional(),
});

/**
 * Agentic loyalty routes (api/openapi.yaml owner-loyalty automations).
 * Owners and managers (ROLES.menu) configure guardrails, scan opted-in members, and approve/skip outreach.
 */
export function ownerLoyaltyAutomationsRoutes(
  deps: OwnerDeps & { log: Log; outreachSender?: OutreachSender },
) {
  const app = new Hono();
  const { db } = deps;
  const sender = deps.outreachSender ?? createSandboxOutreachSender(deps.log);

  const venueForDesk = async (c: Context) => {
    const who = await signedIn(c, deps);
    const venueId = c.req.param('venueId') ?? '';
    roleAt(who, venueId, ROLES.menu);
    return venueRowById(db, venueId);
  };

  app.get('/owner/venues/:venueId/loyalty/automations', async (c) => {
    const venue = await venueForDesk(c);
    const view = await db.transaction((tx) =>
      readAutomationsView(tx, venue.id, venue.currency, deps.now()),
    );
    return c.json(view);
  });

  app.patch('/owner/venues/:venueId/loyalty/automations', async (c) => {
    const venue = await venueForDesk(c);
    const patch = await body(c, patchSchema);
    const view = await db.transaction((tx) =>
      updateAutomationsConfig(tx, venue.id, venue.currency, patch, deps.now()),
    );
    return c.json(view);
  });

  app.post('/owner/venues/:venueId/loyalty/automations/scan', async (c) => {
    const venue = await venueForDesk(c);
    const result = await db.transaction((tx) =>
      scanLoyaltyAutomations(tx, venue, sender, deps.now()),
    );
    return c.json(result);
  });

  app.post('/owner/venues/:venueId/loyalty/automations/actions/:actionId', async (c) => {
    const venue = await venueForDesk(c);
    const input = await body(c, decisionSchema);
    const actionId = c.req.param('actionId') ?? '';
    const updated = await db.transaction((tx) =>
      decideLoyaltyAction(tx, venue.id, venue.currency, actionId, input, sender, deps.now()),
    );
    return c.json(updated);
  });

  return app;
}
