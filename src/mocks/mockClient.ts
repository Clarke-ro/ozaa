import type { ApiClient } from '@/lib/api/client';
import { decideMockCard } from './cardBox';
import { createMockContext, type MockOptions } from './mockContext';
import { mockAuthCalls } from './mockAuthCalls';
import { mockOwnerAuth } from './mockOwnerAuth';
import { loadDemo, saveDemoSoon } from './demoMemory';
import type { OwnerAuth } from '@/lib/auth/ownerAuth';
import { mockGuestCalls } from './mockGuestCalls';
import { mockGuestExtraCalls } from './mockGuestExtraCalls';
import { venueById } from './world';
import { mockOwnerVenueCalls } from './mockOwnerVenueCalls';
import { mockOwnerOrderCalls } from './mockOwnerOrderCalls';
import { mockOwnerLoyaltyCalls } from './mockOwnerLoyaltyCalls';
import { mockOwnerDeskCalls } from './mockOwnerDeskCalls';
import { mockOwnerBusinessCalls } from './mockOwnerBusinessCalls';
import { mockOwnerPromoCalls } from './mockOwnerPromoCalls';
import { mockOwnerTableCalls } from './mockOwnerTableCalls';
import { mockOwnerReservationCalls } from './mockOwnerReservationCalls';
import { mockOwnerNotificationCalls } from './mockOwnerNotificationCalls';
import { mockOwnerChannelCalls } from './mockOwnerChannelCalls';
import { mockOwnerAddOnCalls } from './mockOwnerAddOnCalls';
import { mockOwnerStockCalls } from './mockOwnerStockCalls';
import { createMockLive } from './mockLive';

export type { MockOptions } from './mockContext';

/**
 * Owner-only Menu Import & Photo Studio mocks load dynamically on first use so the guest
 * table home bundle never downloads parsers or draft fixtures (e2e/js-budget.spec.ts).
 */
function lazyMenuImportMocks(ctx: ReturnType<typeof createMockContext>) {
  type Bundle = ReturnType<typeof import('./mockOwnerMenuImportCalls').mockOwnerMenuImportCalls> &
    ReturnType<typeof import('./mockOwnerPhotoStudioCalls').mockOwnerPhotoStudioCalls>;
  let pending: Promise<Bundle> | null = null;
  const load = (): Promise<Bundle> => {
    if (process.env.NODE_ENV === 'test') {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const imp =
        require('./mockOwnerMenuImportCalls') as typeof import('./mockOwnerMenuImportCalls');
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const studio =
        require('./mockOwnerPhotoStudioCalls') as typeof import('./mockOwnerPhotoStudioCalls');
      return Promise.resolve({
        ...imp.mockOwnerMenuImportCalls(ctx),
        ...studio.mockOwnerPhotoStudioCalls(ctx),
      });
    }
    return (pending ??= Promise.all([
      import('./mockOwnerMenuImportCalls'),
      import('./mockOwnerPhotoStudioCalls'),
    ]).then(([imp, studio]) => ({
      ...imp.mockOwnerMenuImportCalls(ctx),
      ...studio.mockOwnerPhotoStudioCalls(ctx),
    })));
  };
  const call = <K extends keyof Bundle>(key: K): Bundle[K] =>
    ((...args: unknown[]) =>
      load().then((mod) =>
        (mod[key] as (...a: unknown[]) => Promise<unknown>)(...args),
      )) as Bundle[K];
  return {
    ownerCreateMenuSourceUpload: call('ownerCreateMenuSourceUpload'),
    ownerCreateMenuImport: call('ownerCreateMenuImport'),
    ownerGetMenuImport: call('ownerGetMenuImport'),
    ownerApplyMenuImport: call('ownerApplyMenuImport'),
    ownerCreatePhotoStudioJob: call('ownerCreatePhotoStudioJob'),
    ownerGetPhotoStudioJob: call('ownerGetPhotoStudioJob'),
    ownerRevertItemPhoto: call('ownerRevertItemPhoto'),
  } satisfies Partial<ApiClient>;
}

/**
 * Demo builds: after any owner change, save the owner's settings on this device (demoMemory.ts),
 * so a reload keeps what they switched on.
 */
function rememberOwnerChanges(
  api: ApiClient,
  world: ReturnType<typeof createMockContext>['world'],
): ApiClient {
  const wrapped = { ...api } as Record<string, unknown>;
  for (const [name, value] of Object.entries(api)) {
    if (typeof value !== 'function' || !(name.startsWith('owner') || name === 'updateMyProfile'))
      continue;
    // The live stream changes nothing and returns a stop function, not a promise.
    if (name === 'ownerWatchVenue') continue;
    const call = value as (...args: unknown[]) => Promise<unknown>;
    wrapped[name] = async (...args: unknown[]) => {
      const result = await call(...args);
      saveDemoSoon(world);
      return result;
    };
  }
  return wrapped as ApiClient;
}

// The calls that change a venue's menu: each moves its version (Menu.updatedAt), as the server does.
const MENU_WRITES = [
  'ownerCreateCategory',
  'ownerUpdateCategory',
  'ownerDeleteCategory',
  'ownerCreateItem',
  'ownerUpdateItem',
  'ownerDeleteItem',
  'ownerCreateModifierGroup',
  'ownerUpdateModifierGroup',
  'ownerDeleteModifierGroup',
  'ownerApplyMenuImport',
  'ownerCreatePhotoStudioJob',
  'ownerRevertItemPhoto',
] as const;

/** After a menu change succeeds, its updatedAt becomes now, so channels can tell they are behind. */
function stampMenuChanges(api: ApiClient, ctx: ReturnType<typeof createMockContext>): ApiClient {
  const wrapped = { ...api } as Record<string, unknown>;
  for (const name of MENU_WRITES) {
    const call = api[name] as (venueId: string, ...rest: unknown[]) => Promise<unknown>;
    wrapped[name] = async (venueId: string, ...rest: unknown[]) => {
      const result = await call(venueId, ...rest);
      const menu = ctx.world.menus[venueById(ctx.world, venueId).slug];
      if (menu) menu.updatedAt = new Date(ctx.now()).toISOString();
      return result;
    };
  }
  return wrapped as ApiClient;
}

/** The mock API on its own, for tests and screens that don't sign anyone in. */
export function createMockClient(options: MockOptions = {}): ApiClient {
  return createMockApi(options).api;
}

/**
 * The whole mock: one in-memory world shared by every call, plus the stand-in for Clerk sign-in
 * on the same world, so a mock sign-in works for the mock owner calls. Each area has its own file.
 */
export function createMockApi(options: MockOptions & { remember?: boolean } = {}): {
  api: ApiClient;
  auth: OwnerAuth;
} {
  const ctx = createMockContext(
    options.remember ? { ...options, beforeFirstCall: loadDemo } : options,
  );
  const { world } = ctx;

  const live = createMockLive(ctx);
  const api: ApiClient = live.withNudges(
    stampMenuChanges(
      {
        ...mockAuthCalls(ctx),
        ...mockGuestCalls(ctx),
        ...mockGuestExtraCalls(ctx),
        ...mockOwnerVenueCalls(ctx),
        ...mockOwnerOrderCalls(ctx),
        ...mockOwnerLoyaltyCalls(ctx),
        ...mockOwnerDeskCalls(ctx),
        ...mockOwnerBusinessCalls(ctx),
        ...mockOwnerPromoCalls(ctx),
        ...mockOwnerTableCalls(ctx),
        ...mockOwnerReservationCalls(ctx),
        ...mockOwnerNotificationCalls(ctx),
        ...mockOwnerChannelCalls(ctx),
        ...mockOwnerAddOnCalls(ctx),
        ...mockOwnerStockCalls(ctx),
        ...lazyMenuImportMocks(ctx),
        // Replaced by the live stream in withNudges; here so the object is a whole ApiClient.
        ownerWatchVenue: () => () => undefined,
      },
      ctx,
    ),
  );
  return {
    api: options.remember ? rememberOwnerChanges(api, world) : api,
    auth: mockOwnerAuth(ctx),
  };
}

export { decideMockCard };
