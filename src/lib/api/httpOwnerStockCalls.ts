import type { ApiClient } from './client';
import { problem, type HttpContext } from './httpContext';

/** Real-server calls for Stock (Phase 8): ingredients, stock changes and recipes. */
export function httpOwnerStockCalls({ client, headers, ok }: HttpContext) {
  return {
    ownerListIngredients: (venueId) =>
      ok(
        client.GET('/owner/venues/{venueId}/ingredients', {
          params: { path: { venueId } },
          headers: headers('access'),
        }),
      ),
    ownerCreateIngredient: (venueId, body) =>
      ok(
        client.POST('/owner/venues/{venueId}/ingredients', {
          body,
          params: { path: { venueId } },
          headers: headers('access'),
        }),
      ),
    ownerUpdateIngredient: (venueId, ingredientId, body) =>
      ok(
        client.PATCH('/owner/venues/{venueId}/ingredients/{ingredientId}', {
          body,
          params: { path: { venueId, ingredientId } },
          headers: headers('access'),
        }),
      ),
    // 204 has no body, so this checks the status itself, like ownerDeleteItem.
    async ownerDeleteIngredient(venueId, ingredientId) {
      const result = await client.DELETE('/owner/venues/{venueId}/ingredients/{ingredientId}', {
        params: { path: { venueId, ingredientId } },
        headers: headers('access'),
      });
      if (!result.response.ok) throw problem(result.error, result.response.status);
    },
    ownerListStockChanges: (venueId, ingredientId) =>
      ok(
        client.GET('/owner/venues/{venueId}/ingredients/{ingredientId}/changes', {
          params: { path: { venueId, ingredientId } },
          headers: headers('access'),
        }),
      ),
    ownerAddStockChange: (venueId, ingredientId, body, call) =>
      ok(
        client.POST('/owner/venues/{venueId}/ingredients/{ingredientId}/changes', {
          body,
          params: {
            path: { venueId, ingredientId },
            header: { 'Idempotency-Key': call?.idempotencyKey ?? '' },
          },
          headers: headers('access', call),
        }),
      ),
    ownerGetRecipe: (venueId, menuItemId) =>
      ok(
        client.GET('/owner/venues/{venueId}/menu/items/{menuItemId}/recipe', {
          params: { path: { venueId, menuItemId } },
          headers: headers('access'),
        }),
      ),
    ownerSetRecipe: (venueId, menuItemId, body) =>
      ok(
        client.PUT('/owner/venues/{venueId}/menu/items/{menuItemId}/recipe', {
          body,
          params: { path: { venueId, menuItemId } },
          headers: headers('access'),
        }),
      ),
  } satisfies Partial<ApiClient>;
}
