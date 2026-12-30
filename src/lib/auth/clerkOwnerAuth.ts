import { ApiError } from '@/lib/api/errors';
import type { OwnerAuth } from './ownerAuth';

type Factor = { strategy: string; phoneNumberId?: string; emailAddressId?: string };
type Strategy = 'phone_code' | 'email_code';
type SignInAttempt = {
  supportedFirstFactors: Factor[] | null;
  prepareFirstFactor: (
    params:
      | { strategy: 'phone_code'; phoneNumberId: string }
      | { strategy: 'email_code'; emailAddressId: string },
  ) => Promise<unknown>;
  attemptFirstFactor: (params: {
    strategy: Strategy;
    code: string;
  }) => Promise<{ status: string | null; createdSessionId: string | null }>;
};
type NewPhone = {
  id: string;
  prepareVerification: () => Promise<unknown>;
  attemptVerification: (params: { code: string }) => Promise<unknown>;
};

/**
 * The few parts of Clerk our sign-in uses. Clerk's own object has all of these; tests pass a
 * small fake with the same shape, so no test needs Clerk's servers.
 */
export type ClerkLike = {
  loaded: boolean;
  client:
    | {
        signIn: {
          create: (params: {
            identifier?: string;
            strategy?: 'ticket';
            ticket?: string;
          }) => Promise<
            SignInAttempt & { status?: string | null; createdSessionId?: string | null }
          >;
        };
      }
    | undefined;
  session:
    { getToken: (options?: { skipCache?: boolean }) => Promise<string | null> } | null | undefined;
  user:
    | {
        phoneNumbers: { id: string; destroy: () => Promise<void> }[];
        createPhoneNumber: (params: { phoneNumber: string }) => Promise<NewPhone>;
        update: (params: { primaryPhoneNumberId: string }) => Promise<unknown>;
      }
    | null
    | undefined;
  setActive: (params: { session: string }) => Promise<void>;
  /** Passing a callback stops Clerk JS on web from forcing a full-page redirect to "/". */
  signOut: (callback?: () => void) => Promise<void>;
};

/**
 * Clerk's errors in the words our screens already know. Every code problem is the same 401, so
 * the screen says one thing ("That code didn't work") whether the number is unknown, the code is
 * wrong or it expired: nobody can use the screen to find out which numbers have an account.
 */
function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  const e = error as { status?: number; errors?: { code?: string }[] };
  const code = e?.errors?.[0]?.code;
  if (e?.status === 429 || code === 'too_many_requests')
    return new ApiError(429, 'rate_limited', 'Too many tries');
  if (code === 'session_exists')
    return new ApiError(409, 'session_exists', 'Already signed in on this device');
  if (code === 'form_identifier_exists')
    return new ApiError(409, 'phone_taken', 'Someone already signs in with that number');
  if (code?.startsWith('form_') || code?.startsWith('verification_'))
    return new ApiError(401, 'bad_code', 'That code is wrong');
  return new ApiError(503, 'auth_unavailable', 'Sign-in is not answering. Try again.');
}

const badCode = () => new ApiError(401, 'bad_code', 'That code is wrong');
const stayHere = () => undefined;

/**
 * Owner and staff sign-in through Clerk (BUILD.md section 4), behind the same OwnerAuth the mock
 * fills in, so the screens don't change. `getClerk` waits until Clerk has loaded.
 *
 * Sign-in is by email code for now: Clerk keeps SMS to Ghana locked (its "Tier D") until its
 * support switches it on, and Clarke chose email over waiting (2026-11-16). `identifier` switches
 * back to phone in one place when SMS is available.
 */
export function clerkOwnerAuth(
  getClerk: () => Promise<ClerkLike>,
  identifier: 'phone' | 'email' = 'email',
): OwnerAuth {
  const strategy: Strategy = identifier === 'email' ? 'email_code' : 'phone_code';
  let attempt: SignInAttempt | null = null;
  let newPhone: NewPhone | null = null;

  const run = async <T>(work: (clerk: ClerkLike) => Promise<T>): Promise<T> => {
    try {
      return await work(await getClerk());
    } catch (error) {
      throw toApiError(error);
    }
  };

  return {
    identifier,
    sendCode: (address) =>
      run(async (clerk) => {
        if (!clerk.client) throw new ApiError(503, 'auth_unavailable', 'Sign-in is not ready');
        // A session can be left over when Clerk took the code but a later step failed (no
        // token, or the server didn't answer). Clerk refuses a new sign-in while one is active,
        // so clear it in-place (with a callback so Clerk JS does not navigate away from /owner/login).
        if (clerk.session) await clerk.signOut(stayHere);
        attempt = await clerk.client.signIn.create({ identifier: address.trim() });
        const factor = attempt.supportedFirstFactors?.find((f) => f.strategy === strategy);
        // With strict enumeration protection an unknown address gets no factor and no code.
        // We still move on to the code step, so the screen looks the same either way.
        if (factor?.emailAddressId) {
          await attempt.prepareFirstFactor({
            strategy: 'email_code',
            emailAddressId: factor.emailAddressId,
          });
        } else if (factor?.phoneNumberId) {
          await attempt.prepareFirstFactor({
            strategy: 'phone_code',
            phoneNumberId: factor.phoneNumberId,
          });
        }
      }),
    verifyCode: (code) =>
      run(async (clerk) => {
        if (!attempt?.supportedFirstFactors?.some((f) => f.strategy === strategy)) throw badCode();
        const result = await attempt.attemptFirstFactor({ strategy, code });
        if (result.status !== 'complete' || !result.createdSessionId) throw badCode();
        await clerk.setActive({ session: result.createdSessionId });
        attempt = null;
      }),
    signInWithTicket: (ticket) =>
      run(async (clerk) => {
        if (!clerk.client) throw new ApiError(503, 'auth_unavailable', 'Sign-in is not ready');
        if (clerk.session) await clerk.signOut(stayHere);
        const result = await clerk.client.signIn.create({ strategy: 'ticket', ticket });
        if (result.status !== 'complete' || !result.createdSessionId) throw badCode();
        await clerk.setActive({ session: result.createdSessionId });
      }),
    getToken: (options) =>
      run(async (clerk) => (await clerk.session?.getToken({ skipCache: options?.fresh })) ?? null),
    signOut: () => run((clerk) => clerk.signOut(stayHere)),
    sendPhoneChangeCode: (phone) =>
      run(async (clerk) => {
        if (!clerk.user) throw new ApiError(401, 'unauthorized', 'Sign in again');
        newPhone = await clerk.user.createPhoneNumber({ phoneNumber: phone });
        await newPhone.prepareVerification();
      }),
    confirmPhoneChange: (code) =>
      run(async (clerk) => {
        const user = clerk.user;
        if (!user || !newPhone) throw badCode();
        await newPhone.attemptVerification({ code });
        const keep = newPhone.id;
        await user.update({ primaryPhoneNumberId: keep });
        // One number per person: the old one stops working for sign-in. If removing it fails, the
        // new number is already the one in use, so the change still stands.
        await Promise.all(
          user.phoneNumbers
            .filter((p) => p.id !== keep)
            .map((p) => p.destroy().catch(() => undefined)),
        );
        newPhone = null;
      }),
  };
}
