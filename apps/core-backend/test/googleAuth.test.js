const test = require('node:test');
const assert = require('node:assert/strict');
const { verifyGoogleCredential, googleAccountStatus, sessionForUser } = require('../src/googleAuth');

const fakeClient = payload => () => ({
  verifyIdToken: async options => {
    assert.equal(options.audience, 'client-id.apps.googleusercontent.com');
    assert.equal(options.idToken, 'test-credential');
    return { getPayload: () => payload };
  }
});
const verify = (payload) => verifyGoogleCredential('test-credential', 'client-id.apps.googleusercontent.com', fakeClient(payload));

test('verified Google claims return Google subject and email', async () => {
  assert.deepEqual(await verify({ sub: 'subject-123', email: 'TEST@GMAIL.COM', email_verified: true, name: 'Alex' }), {
    sub: 'subject-123', email: 'test@gmail.com', name: 'Alex'
  });
});
test('unverified email is rejected', async () => {
  await assert.rejects(verify({ sub: 'sub', email: 'me@example.com', email_verified: false }), /verified Google email/);
});
test('missing subject is rejected', async () => {
  await assert.rejects(verify({ email: 'me@example.com', email_verified: true }), /verified Google email/);
});
test('missing client configuration is rejected', async () => {
  await assert.rejects(verifyGoogleCredential('test-credential', ''), /not configured/);
});
test('empty or oversized ID tokens are rejected', async () => {
  await assert.rejects(verifyGoogleCredential('', 'client-id'), /Invalid Google/);
  await assert.rejects(verifyGoogleCredential('x'.repeat(8200), 'client-id'), /Invalid Google/);
});
test('invalid token signature or audience rejects without trusting Google email', async () => {
  await assert.rejects(verifyGoogleCredential('token', 'client-id', () => ({ verifyIdToken: async () => { throw new Error('invalid signature'); } })), /could not be verified/);
});
test('existing email requires explicit account linking, not automatic merging', () => {
  assert.equal(googleAccountStatus(null, { id: 9 }), 'LINK_REQUIRED');
  assert.equal(googleAccountStatus({ id: 9 }, { id: 9 }), 'SIGN_IN');
  assert.equal(googleAccountStatus(null, null), 'REGISTRATION_REQUIRED');
});
test('session token maintains password-version invalidation', () => {
  const user = { id: 12, role: 'SEEKER', name: 'Alex', email: 'alex@example.com', skills: 'SQL', passwordHash: 'hashed-password' };
  const secret = 'a-secret-key-longer-than-thirty-two-characters';
  let claims;
  const result = sessionForUser(user, secret, (payload, jwtSecret, opts) => {
    assert.equal(jwtSecret, secret);
    assert.equal(opts.expiresIn, '8h');
    claims = payload;
    return 'signed-token';
  });
  assert.equal(claims.id, 12);
  assert.equal(claims.role, 'SEEKER');
  assert.equal(typeof claims.passwordVersion, 'string');
  assert.equal(result.token, 'signed-token');
  assert.equal(result.user.email, user.email);
  assert.equal(result.user.passwordHash, undefined);
});
