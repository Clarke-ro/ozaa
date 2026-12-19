import type { ApiClient } from './client';
import type { HttpContext } from './httpContext';

/** Real-server calls for Menu Setup imports and Photo Studio. */
export function httpOwnerMenuImportCalls({ client, headers, ok }: HttpContext) {
  return {
    ownerCreateMenuSourceUpload: (venueId, body, call) =>
      ok(
        client.POST('/owner/venues/{venueId}/menu-imports/uploads', {
          body,
          params: {
            path: { venueId },
            header: call?.idempotencyKey ? { 'Idempotency-Key': call.idempotencyKey } : undefined,
          },
          headers: headers('access', call),
        }),
      ),
    ownerCreateMenuImport: (venueId, body, call) =>
      ok(
        client.POST('/owner/venues/{venueId}/menu-imports', {
          body,
          params: {
            path: { venueId },
            header: call?.idempotencyKey ? { 'Idempotency-Key': call.idempotencyKey } : undefined,
          },
          headers: headers('access', call),
        }),
      ),
    ownerGetMenuImport: (venueId, importId) =>
      ok(
        client.GET('/owner/venues/{venueId}/menu-imports/{importId}', {
          params: { path: { venueId, importId } },
          headers: headers('access'),
        }),
      ),
    ownerApplyMenuImport: (venueId, importId, body, call) =>
      ok(
        client.POST('/owner/venues/{venueId}/menu-imports/{importId}/apply', {
          body,
          params: {
            path: { venueId, importId },
            header: call?.idempotencyKey ? { 'Idempotency-Key': call.idempotencyKey } : undefined,
          },
          headers: headers('access', call),
        }),
      ),
    ownerCreatePhotoStudioJob: (venueId, body, call) =>
      ok(
        client.POST('/owner/venues/{venueId}/photo-studio', {
          body,
          params: {
            path: { venueId },
            header: call?.idempotencyKey ? { 'Idempotency-Key': call.idempotencyKey } : undefined,
          },
          headers: headers('access', call),
        }),
      ),
    ownerGetPhotoStudioJob: (venueId, jobId) =>
      ok(
        client.GET('/owner/venues/{venueId}/photo-studio/{jobId}', {
          params: { path: { venueId, jobId } },
          headers: headers('access'),
        }),
      ),
    ownerRevertItemPhoto: (venueId, menuItemId) =>
      ok(
        client.POST('/owner/venues/{venueId}/menu/items/{menuItemId}/photo/revert', {
          params: { path: { venueId, menuItemId } },
          headers: headers('access'),
        }),
      ),
  } satisfies Partial<ApiClient>;
}
