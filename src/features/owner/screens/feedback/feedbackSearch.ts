import type { FeedbackItem } from '@/lib/api/types';

type Searchable = Pick<FeedbackItem, 'text' | 'contactName' | 'contactPhone'>;

const digitsOf = (v: string) => v.replace(/\D/g, '');

/**
 * Whether a guest note matches what staff typed in the Feedback search: the note, the guest's
 * name, or their phone by its digits. It runs on the device, never on the server, so a phone
 * number someone searches for never goes into a web address, where logs could keep it (privacy
 * rule in AGENTS.md; Act 843).
 */
export function matchesSearch(item: Searchable, search: string): boolean {
  const q = search.trim().toLowerCase();
  if (!q) return true;
  if (item.text.toLowerCase().includes(q)) return true;
  if (item.contactName?.toLowerCase().includes(q)) return true;
  const digits = digitsOf(q);
  if (!digits || !item.contactPhone) return false;
  const phone = digitsOf(item.contactPhone);
  // "024…" typed the local way is "+233 24…" stored: drop the leading 0 and look again.
  return phone.includes(digits) || (digits.startsWith('0') && phone.includes(digits.slice(1)));
}
