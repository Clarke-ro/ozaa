import { createApp } from '../app.ts';
import { staffMemberships, staffUsers } from '../db/schema.ts';
import { paymentStore } from '../db/paymentStore.ts';
import { seedOwner, seedSamples } from '../db/seedSamples.ts';
import { testDb } from '../db/testDb.ts';
import type { VerifyOwner } from '../owner/clerk.ts';
import { paymentService } from '../payments.ts';
import { PaystackError, type Paystack } from '../paystack.ts';
import { venuePaystack } from '../venues/venuePaystack.ts';
import { venueChowdeck } from '../venues/venueChowdeck.ts';
import type { MediaStorage } from '../media/storage.ts';
import type { ClerkAdmin } from '../owner/clerkAdmin.ts';
import { TEST_KEY } from './testHelpers.ts';
import type { OwnerMenuImportDeps } from './ownerMenuImport.ts';
import type { OwnerPhotoStudioDeps } from './ownerPhotoStudio.ts';
import sharp from 'sharp';

/** What a phone camera uploads: a 2400×1800 JPEG. Made once for every test. */
const PHONE_PHOTO = await sharp({
  create: { width: 2400, height: 1800, channels: 3, background: '#B5432A' },
})
  .jpeg()
  .toBuffer();

/**
 * A whole app for owner and staff tests: the sample venues, an owner (Ama, at all three), a waiter
 * and a cook at Mama's Kitchen, a fake Clerk and a fake Paystack. `tick` moves the clock on.
 */
export const NOW = Date.parse('2026-11-16T12:00:00Z');
export const OWNER = '+233200000001';
export const WAITER = '+233200000002';
export const KITCHEN = '+233200000003';

// Stands in for Clerk: "clerk:<user id>:<verified phone or email>" signs that person in.
export const fakeClerk: VerifyOwner = async (token) => {
  const [kind, clerkUserId, address = ''] = token.split(':');
  if (kind !== 'clerk' || !clerkUserId) return null;
  const email = address.includes('@') ? address : null;
  return { clerkUserId, email, phone: email ? null : address || null, firstName: null };
};
export const as = (clerkUserId: string, phone = '') => ({
  Authorization: `Bearer clerk:${clerkUserId}:${phone}`,
});

export async function ownerSetup(
  options: {
    verify?: VerifyOwner | null;
    connectors?: boolean;
    paystack?: Partial<Paystack>;
    menuImport?: Pick<
      OwnerMenuImportDeps,
      'aiReader' | 'browserRenderer' | 'menuImportDailyLimit' | 'fetchWebsite' | 'resolveHost'
    >;
    photoStudio?: Pick<OwnerPhotoStudioDeps, 'studioEngine' | 'studioLimits' | 'fetchPhoto'>;
  } = {},
) {
  let clock = NOW;
  const db = await testDb();
  const { venueIds } = await seedSamples(db);
  await seedOwner(db, {
    phone: '020 000 0001',
    email: 'Ama@Example.com',
    firstName: 'Ama',
    venueIds,
  });
  const mamas = venueIds.find((id) => id.includes('mama')) ?? venueIds[0]!;
  // A waiter and a cook at Mama's Kitchen only.
  for (const [id, phone, role] of [
    ['usr_waiter', WAITER, 'waiter'],
    ['usr_kitchen', KITCHEN, 'kitchen'],
  ] as const) {
    await db.insert(staffUsers).values({ id, phone, firstName: role });
    await db
      .insert(staffMemberships)
      .values({ id: `mem_${id}`, venueId: mamas, userId: id, role, status: 'invited' });
  }
  // Paystack accepts only the key "sk_test_goodkey12345".
  const client = (secret: string): Paystack => ({
    chargeMomo: async (input) =>
      options.paystack?.chargeMomo
        ? options.paystack.chargeMomo(input)
        : { status: 'pay_offline', reference: input.reference },
    initializeCheckout: async (input) =>
      options.paystack?.initializeCheckout
        ? options.paystack.initializeCheckout(input)
        : {
            authorization_url: 'https://checkout.paystack.com/x',
            reference: input.reference,
          },
    verify: async (ref) =>
      options.paystack?.verify
        ? options.paystack.verify(ref)
        : { status: 'ongoing', amount: 0, currency: 'GHS' },
    checkKey: async () => {
      if (secret !== 'sk_test_goodkey12345') throw new PaystackError('Invalid key', 401);
    },
  });
  // Storage: a file "arrives" once the test calls `upload(uploadUrl)`. Unless the test passes its
  // own bytes, it is a 2400×1800 phone photo. Files the server saves land in `stored`.
  const stored = new Map<string, Uint8Array | 'phone photo'>();
  const storage: MediaStorage = {
    signUpload: async (path) => `https://storage.test/upload/${path}?token=t`,
    publicUrl: (path) => `https://storage.test/public/${path}`,
    download: async (path) => {
      const file = stored.get(path);
      return file === 'phone photo' ? PHONE_PHOTO : (file ?? null);
    },
    put: async (path, bytes) => void stored.set(path, bytes),
    remove: async (path) => {
      stored.delete(path);
      return true;
    },
  };
  const upload = (uploadUrl: string, bytes?: Uint8Array) =>
    stored.set(new URL(uploadUrl).pathname.replace('/upload/', ''), bytes ?? 'phone photo');
  // Clerk's admin side: remembers the users it made and the sign-outs it was asked for.
  const clerkCalls: string[] = [];
  const clerkAdmin: ClerkAdmin = {
    ensureUser: async ({ email }) => {
      clerkCalls.push(`user ${email}`);
      return `user_clerk_${email.split('@')[0]}`;
    },
    revokeSessions: async (id) => void clerkCalls.push(`sign out ${id}`),
    deleteUser: async (id) => void clerkCalls.push(`delete ${id}`),
    signInToken: async (id) => {
      clerkCalls.push(`sign-in token ${id}`);
      return `sit_${id}`;
    },
  };
  const logs: Record<string, unknown>[] = [];
  const reported: Error[] = [];
  const venueKeys = venuePaystack({ db, key: TEST_KEY, client });
  const payments = paymentService({
    paystackFor: venueKeys.forVenueSlug,
    store: paymentStore(db),
    siteUrl: 'https://cravins-app.vercel.app',
    now: () => clock,
  });
  const app = createApp({
    guest: {
      db,
      guestSecret: 'test-guest-secret-that-is-long-enough',
      now: () => clock,
      loyaltyKey: TEST_KEY,
    },
    owner: {
      db,
      verify: options.verify === undefined ? fakeClerk : options.verify,
      now: () => clock,
      venueKeys,
      chowdeckKeys: venueChowdeck({ db, key: TEST_KEY }),
      paystackClient: client,
      storage,
      siteUrl: 'https://cravins-app.vercel.app',
      clerkAdmin,
    },
    payments,
    allowedOrigins: [],
    log: (event) => logs.push(event),
    report: (error) => reported.push(error),
    ping: async () => undefined,
    connectorsEnabled: options.connectors ?? false,
    menuImport: options.menuImport,
    photoStudio: options.photoStudio,
  });
  const call = async (
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
  ) => {
    const res = await app.request(`/v1${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const type = res.headers.get('Content-Type') ?? '';
    if (type.includes('text/event-stream')) {
      await res.body?.cancel();
      return { status: res.status, json: null, text: '', type };
    }
    const text = await res.text();
    // Most replies are JSON; a QR code is SVG text, kept in `text`.
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: res.status, json, text, type };
  };
  return {
    db,
    app,
    call,
    logs,
    reported,
    mamas,
    upload,
    stored,
    clerkCalls,
    tick: (ms: number) => (clock += ms),
  };
}
