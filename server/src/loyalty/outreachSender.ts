import { randomUUID } from 'node:crypto';
import type { Log } from '../log.ts';
import type { LoyaltyOutreachChannel, LoyaltyPlaybookKind } from '../shared/types.ts';

export type OutreachPayload = {
  venueId: string;
  actionId: string;
  memberId: string;
  playbook: LoyaltyPlaybookKind;
  channel: LoyaltyOutreachChannel;
  /** The recipient's phone, passed only to the SMS/WhatsApp provider; never logged. */
  phone: string;
  message: string;
};

export type OutreachResult = {
  ok: boolean;
  providerId: string;
};

/**
 * Provider-agnostic SMS / WhatsApp dispatch boundary. Real providers (Hubtel, Arkesel, Meta
 * WhatsApp Cloud) plug in here without touching the retention engine or routes.
 */
export interface OutreachSender {
  send(payload: OutreachPayload): Promise<OutreachResult>;
}

/**
 * Sandbox/dev adapter. Records a structured audit log without phone numbers, names, or message
 * bodies so Ghana Act 843 personal data never reaches server logs.
 */
export function createSandboxOutreachSender(log: Log): OutreachSender {
  return {
    async send(payload) {
      const providerId = `sbx_${randomUUID().slice(0, 12)}`;
      log({
        event: 'loyalty_outreach_dispatched',
        venueId: payload.venueId,
        actionId: payload.actionId,
        memberId: payload.memberId,
        playbook: payload.playbook,
        channel: payload.channel,
        providerId,
      });
      return { ok: true, providerId };
    },
  };
}
