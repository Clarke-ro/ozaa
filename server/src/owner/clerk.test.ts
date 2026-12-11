import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSign, generateKeyPairSync } from 'node:crypto';
import { clerkVerifier, tokenFitsRequest } from './clerk.ts';

const SITES = ['https://cravins-app.vercel.app'];

test('a token that names a site must name one of ours', () => {
  assert.equal(tokenFitsRequest('https://cravins-app.vercel.app', 'https://cravins-app.vercel.app', SITES), true);
  assert.equal(tokenFitsRequest('https://evil.example', 'https://cravins-app.vercel.app', SITES), false);
  assert.equal(tokenFitsRequest('https://evil.example', null, SITES), false);
});

test('a token with no site is fine from the native app (no Origin), refused from a browser', () => {
  assert.equal(tokenFitsRequest(undefined, null, SITES), true);
  assert.equal(tokenFitsRequest(undefined, 'https://cravins-app.vercel.app', SITES), false);
  assert.equal(tokenFitsRequest(undefined, 'https://evil.example', SITES), false);
});

// The whole check with a real signed token, verified offline with Clerk's PEM key option.
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
function token(claims: Record<string, unknown>): string {
  const now = Math.floor(Date.now() / 1000);
  const head = `${b64({ alg: 'RS256', typ: 'JWT', kid: 'ins_test' })}.${b64({ sub: 'user_1', iat: now - 5, nbf: now - 5, exp: now + 60, ...claims })}`;
  return `${head}.${createSign('RSA-SHA256').update(head).sign(privateKey).toString('base64url')}`;
}
const verify = clerkVerifier({
  secretKey: 'sk_test_unused',
  authorizedParties: SITES,
  jwtKey: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
  lookupUser: async (id) => ({
    id,
    firstName: 'Ama',
    primaryEmailAddressId: 'e1',
    primaryPhoneNumberId: null,
    emailAddresses: [{ id: 'e1', emailAddress: 'ama@example.com', verification: { status: 'verified' } }],
    phoneNumbers: [],
  }),
});

test('the verifier applies the rule to real tokens', async () => {
  const web = token({ azp: SITES[0] });
  const native = token({});
  assert.equal((await verify(web, { origin: SITES[0]! }))?.clerkUserId, 'user_1');
  assert.equal((await verify(native, { origin: null }))?.email, 'ama@example.com');
  assert.equal(await verify(native, { origin: SITES[0]! }), null, 'a browser token must say which site it is for');
  assert.equal(await verify(token({ azp: 'https://evil.example' }), { origin: null }), null);
});
