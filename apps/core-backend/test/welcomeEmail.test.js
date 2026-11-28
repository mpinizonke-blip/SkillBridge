'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  buildMessage,
  skillbridgeUrl,
  sendWelcomeEmail,
  sendGoogleLinkEmail
} = require('../src/welcomeEmail');

const env = {
  FRONTEND_URL: 'http://localhost:3002',
  RESEND_API_KEY: 'test-only',
  EMAIL_FROM: 'SkillBridge SA <hello@example.org>'
};

test('job seeker welcome contains a blue HTML button linking to the local site', () => {
  const output = buildMessage({ name: 'Zanele Dlamini', role: 'SEEKER', url: skillbridgeUrl(env) });
  assert.match(output.subject, /Welcome to SkillBridge SA/);
  assert.match(output.html, /href="http:\/\/localhost:3002"/);
  assert.match(output.html, /background:#1c63e6/);
  assert.match(output.html, /Explore SkillBridge SA/);
  assert.match(output.text, /http:\/\/localhost:3002/);
  assert.match(output.html, /Hi Zanele,/);
});

test('employer welcome has role-specific action', () => {
  const output = buildMessage({ name: 'Ayanda', role: 'EMPLOYER', url: 'https://skillbridge.example.org' });
  assert.match(output.html, /Go to Employer Dashboard/);
  assert.match(output.html, /publish your first opportunity/);
  assert.doesNotMatch(output.html, /Complete your professional profile/);
});

test('Google linking gets security confirmation rather than a welcome message', () => {
  const output = buildMessage({ name: 'Lebo', kind: 'google-linked', url: 'https://skillbridge.example.org' });
  assert.match(output.subject, /Google sign-in connected/);
  assert.match(output.text, /If you did not connect a Google account/);
  assert.doesNotMatch(output.subject, /Welcome/);
});

test('HTML names are escaped rather than inserted as HTML', () => {
  const output = buildMessage({ name: '<script>alert(1)</script>', role: 'SEEKER', url: 'https://example.org' });
  assert.doesNotMatch(output.html, /<script>/);
  assert.match(output.html, /&lt;script&gt;/);
});

test('production requires configured HTTPS URL', () => {
  assert.throws(() => skillbridgeUrl({ NODE_ENV: 'production' }), /FRONTEND_URL/);
  assert.throws(() => skillbridgeUrl({ FRONTEND_URL: 'http://example.org' }), /HTTPS/);
  assert.equal(skillbridgeUrl({ FRONTEND_URL: 'https://example.org/' }), 'https://example.org');
});

test('not configured: skip email without contacting a provider', async () => {
  let called = false;
  const sent = await sendWelcomeEmail({ email: 'a@b.co', name: 'A', role: 'SEEKER' }, {
    env: { FRONTEND_URL: 'http://localhost:3002' },
    deliver: async () => { called = true; return {}; }
  });
  assert.equal(sent, false);
  assert.equal(called, false);
});

test('send welcome email passes responsive HTML and plain text to provider', async () => {
  let payload;
  const sent = await sendWelcomeEmail({ email: 'demo@example.org', name: 'Bongani', role: 'SEEKER' }, {
    env,
    deliver: async p => { payload = p; return { data: { id: 'fake-email-id' }, error: null }; }
  });
  assert.equal(sent, true);
  assert.equal(payload.to, 'demo@example.org');
  assert.equal(payload.from, env.EMAIL_FROM);
  assert.match(payload.html, /<a href="http:\/\/localhost:3002"/);
  assert.match(payload.text, /SkillBridge SA/);
});

test('provider error is handled without breaking account creation', async () => {
  const sent = await sendGoogleLinkEmail({ email: 'demo@example.org', name: 'Bongani' }, {
    env,
    deliver: async () => ({ data: null, error: { message: 'Domain is not verified' } })
  });
  assert.equal(sent, false);
});
