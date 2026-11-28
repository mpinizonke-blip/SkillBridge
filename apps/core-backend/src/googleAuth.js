'use strict';

const crypto = require('crypto');

const GOOGLE_ID_TOKEN_LIMIT = 8192;

/**
 * Never accept profile details supplied by the browser as proof of identity.
 * verifyIdToken validates the signature, audience, issuer and expiry.
 */
async function verifyGoogleCredential(credential, clientId, makeClient) {
  if (!clientId || typeof clientId !== 'string') {
    const error = new Error('Google sign-in is not configured');
    error.code = 'NOT_CONFIGURED';
    throw error;
  }
  if (typeof credential !== 'string' || !credential || credential.length > GOOGLE_ID_TOKEN_LIMIT) {
    const error = new Error('Invalid Google sign-in response');
    error.code = 'INVALID_CREDENTIAL';
    throw error;
  }

  const newClient = makeClient || (id => {
    // Use the official Google library. This only executes when OAuth is configured.
    const { OAuth2Client } = require('google-auth-library');
    return new OAuth2Client(id);
  });
  const client = newClient(clientId);
  let ticket;
  try {
    ticket = await client.verifyIdToken({ idToken: credential, audience: clientId });
  } catch {
    const error = new Error('Google sign-in could not be verified. Please try again.');
    error.code = 'INVALID_CREDENTIAL';
    throw error;
  }
  const payload = ticket.getPayload();
  if (!payload || !payload.sub || typeof payload.sub !== 'string' ||
      payload.email_verified !== true || typeof payload.email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
    const error = new Error('A verified Google email address is required');
    error.code = 'UNVERIFIED_EMAIL';
    throw error;
  }
  return {
    sub: payload.sub,
    email: payload.email.trim().toLowerCase(),
    name: String(payload.name || payload.given_name || 'SkillBridge member').trim().slice(0, 100)
  };
}

function googleAccountStatus(linkedAccount, emailAccount) {
  if (linkedAccount) return 'SIGN_IN';
  if (emailAccount) return 'LINK_REQUIRED';
  return 'REGISTRATION_REQUIRED';
}

function sessionForUser(user, jwtSecret, signer) {
  const sign = signer || require('jsonwebtoken').sign;
  return {
    token: sign({
      id: user.id,
      role: user.role,
      passwordVersion: crypto.createHash('sha256').update(user.passwordHash).digest('hex')
    }, jwtSecret, { expiresIn: '8h' }),
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      skills: user.skills
    }
  };
}

module.exports = { verifyGoogleCredential, googleAccountStatus, sessionForUser };
