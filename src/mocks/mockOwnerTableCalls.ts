import type { ApiClient } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import type { MockContext } from './mockContext';
import { staffRole } from './mockRules';
import { venueById } from './world';
import { env } from '@/lib/env';
import { tableLink } from '@/lib/tableLink';
import { mockTableKey } from './tableKeys';

/** Mock calls: a table's name, area, seats and QR key (BUILD.md 9b.2). Owners and managers only. */
export function mockOwnerTableCalls(ctx: MockContext) {
  const { world, tokens, gate } = ctx;
  return {
    async ownerUpdateTable(venueId, tableId, body) {
      await gate();
      const role = staffRole(world, tokens);
      if (role !== 'owner' && role !== 'manager')
        throw new ApiError(403, 'forbidden', 'Only owners and managers can change tables');
      venueById(world, venueId);
      const tables = world.tables[venueId] ?? [];
      const table = tables.find((item) => item.id === tableId);
      if (!table) throw new ApiError(404, 'not_found', 'Table not found');
      // A missing field keeps what the table had; null clears it (TablePatch).
      const next = { ...table, ...body };
      world.tables[venueId] = tables.map((item) => (item.id === tableId ? next : item));
      return next;
    },
    async ownerRotateTableKey(venueId, tableId) {
      await gate();
      const role = staffRole(world, tokens);
      if (role !== 'owner' && role !== 'manager')
        throw new ApiError(403, 'forbidden', 'Only owners and managers can change tables');
      const venue = venueById(world, venueId);
      const tables = world.tables[venueId] ?? [];
      const table = tables.find((item) => item.id === tableId);
      if (!table) throw new ApiError(404, 'not_found', 'Table not found');
      const next = {
        ...table,
        qrUrl: tableLink(env.EXPO_PUBLIC_SITE_URL, venue.slug, table.code, mockTableKey()),
      };
      world.tables[venueId] = tables.map((item) => (item.id === tableId ? next : item));
      // Like the server: every visit started with the old QR code ends.
      for (const [token, session] of world.sessions) {
        if (session.slug === venue.slug && session.tableCode === table.code)
          world.sessions.delete(token);
      }
      return next;
    },
  } satisfies Partial<ApiClient>;
}
