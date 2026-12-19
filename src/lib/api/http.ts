import type { ApiClient, LiveHandlers, TokenSource } from './client';
import { createHttpContext } from './httpContext';
import { httpAuthCalls } from './httpAuthCalls';
import { httpGuestCalls } from './httpGuestCalls';
import { httpOwnerVenueCalls } from './httpOwnerVenueCalls';
import { httpOwnerOrderCalls } from './httpOwnerOrderCalls';
import { httpOwnerMoreCalls } from './httpOwnerMoreCalls';
import { httpOwnerExtraCalls } from './httpOwnerExtraCalls';
import { httpOwnerChannelCalls } from './httpOwnerChannelCalls';
import { httpOwnerStockCalls } from './httpOwnerStockCalls';
import { httpOwnerReservationCalls } from './httpOwnerReservationCalls';
import { httpOwnerMenuImportCalls } from './httpOwnerMenuImportCalls';

/** The app's client for the real server, one file per area. Every call is typed by api/openapi.yaml. */
export function createHttpClient(baseUrl: string, tokens: TokenSource): ApiClient {
  const ctx = createHttpContext(baseUrl, tokens);
  return {
    ...httpAuthCalls(ctx),
    ...httpGuestCalls(ctx),
    ...httpOwnerVenueCalls(ctx),
    ...httpOwnerOrderCalls(ctx),
    ...httpOwnerMoreCalls(ctx),
    ...httpOwnerExtraCalls(ctx),
    ...httpOwnerChannelCalls(ctx),
    ...httpOwnerStockCalls(ctx),
    ...httpOwnerReservationCalls(ctx),
    ...httpOwnerMenuImportCalls(ctx),
    ownerWatchVenue: (venueId, handlers) => watchLater(baseUrl, tokens, venueId, handlers),
  };
}

/**
 * The stream's code loads the first time an owner screen opens it (a dynamic import, split into
 * its own file), so guest pages don't download it. If it can't load, polling carries on as before.
 */
function watchLater(
  baseUrl: string,
  tokens: TokenSource,
  venueId: string,
  handlers: LiveHandlers,
): () => void {
  let stop: (() => void) | null = null;
  let closed = false;
  handlers.onState('connecting');
  import('./httpOwnerLive')
    .then((module) => {
      if (!closed) stop = module.httpOwnerLive(baseUrl, tokens).ownerWatchVenue(venueId, handlers);
    })
    .catch(() => {
      if (!closed) handlers.onState('down');
    });
  return () => {
    closed = true;
    stop?.();
  };
}
