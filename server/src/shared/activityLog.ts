// Generated from src/lib/activityLog.ts by scripts/sync-server-shared.mjs. Do not edit here.
import type { ActivityCategory, ShiftNoteInput, StaffRole } from './types.ts';

/** All nine operational domains recorded in the restaurant log book. */
export const ACTIVITY_CATEGORIES: readonly ActivityCategory[] = [
  'shift',
  'order',
  'payment',
  'table',
  'menu',
  'stock',
  'loyalty',
  'guest',
  'settings',
];

const ROLE_CATEGORIES: Record<StaffRole, readonly ActivityCategory[]> = {
  owner: ACTIVITY_CATEGORIES,
  manager: ACTIVITY_CATEGORIES,
  viewer: ACTIVITY_CATEGORIES,
  waiter: ['shift', 'order', 'payment', 'table', 'menu', 'stock', 'loyalty', 'guest'],
  kitchen: ['shift', 'order', 'menu', 'stock'],
  staff_scanner: [],
};

const SHIFT_NOTE_ROLES: ReadonlySet<StaffRole> = new Set(['owner', 'manager', 'waiter', 'kitchen']);

/** Categories this staff role may read in the restaurant log book. */
export function visibleCategoriesForRole(role: StaffRole): readonly ActivityCategory[] {
  return ROLE_CATEGORIES[role] ?? [];
}

/** True when this role may post shift starts, handovers, and operational notes. */
export function canLogShiftNote(role: StaffRole): boolean {
  return SHIFT_NOTE_ROLES.has(role);
}

export type ActivityCursor = { occurredAt: string; id: string };

/** Encodes a keyset pagination cursor into a URL-safe string (works in browser, RN, and Node). */
export function encodeActivityCursor(cursor: ActivityCursor): string {
  const raw = JSON.stringify({ o: cursor.occurredAt, i: cursor.id });
  const bytes = new TextEncoder().encode(raw);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/** Decodes a keyset cursor, returning null if malformed. */
export function decodeActivityCursor(token: string): ActivityCursor | null {
  if (!token || token.length > 256) return null;
  try {
    const padded =
      token.replaceAll('-', '+').replaceAll('_', '/') + '==='.slice((token.length + 3) % 4);
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as { o?: unknown; i?: unknown };
    if (typeof parsed.o !== 'string' || typeof parsed.i !== 'string') return null;
    if (Number.isNaN(Date.parse(parsed.o)) || !/^log_[A-Za-z0-9]+$/.test(parsed.i)) return null;
    return { occurredAt: parsed.o, id: parsed.i };
  } catch {
    return null;
  }
}

const SHIFT_ACTION: Record<ShiftNoteInput['kind'], string> = {
  shift_start: 'shift.start',
  shift_end: 'shift.end',
  handover: 'shift.handover',
  note: 'shift.note',
};

const SHIFT_TITLE: Record<ShiftNoteInput['kind'], string> = {
  shift_start: 'Shift started',
  shift_end: 'Shift ended',
  handover: 'Shift handover',
  note: 'Shift note',
};

export function shiftNoteAction(kind: ShiftNoteInput['kind']): string {
  return SHIFT_ACTION[kind];
}

export function shiftNoteTitle(
  kind: ShiftNoteInput['kind'],
  staffFirstName: string | null,
): string {
  const base = SHIFT_TITLE[kind];
  return staffFirstName ? `${base} · ${staffFirstName}` : base;
}

/** Shortens log detail strings to a calm length without splitting cleanly. */
export function trimLogText(text: string | null | undefined, max = 140): string | null {
  if (!text) return null;
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return null;
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}
