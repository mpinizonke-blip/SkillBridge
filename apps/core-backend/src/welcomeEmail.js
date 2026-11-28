'use strict';

/**
 * SkillBridge transactional onboarding emails.
 * No marketing subscription is needed for welcome or account security emails.
 * Reuses the Resend SDK already used for password reset and status notifications.
 */

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function firstName(name) {
  const trimmed = String(name || '').trim();
  return trimmed ? trimmed.split(/\s+/)[0] : 'there';
}

function skillbridgeUrl(env = process.env) {
  const raw = String(env.FRONTEND_URL || (env.NODE_ENV === 'production' ? '' : 'http://localhost:3002')).trim();
  if (!raw) throw new Error('FRONTEND_URL must be set for transactional emails');
  let url;
  try { url = new URL(raw); } catch { throw new Error('FRONTEND_URL must be a complete URL'); }
  const isLocal = ['localhost', '127.0.0.1'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLocal)) {
    throw new Error('FRONTEND_URL must be HTTPS except for localhost development');
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new Error('FRONTEND_URL must not include credentials or query parameters');
  }
  return url.origin + (url.pathname === '/' ? '' : url.pathname.replace(/\/+$/, ''));
}

function buildMessage({ name, role, kind = 'welcome', url }) {
  if (kind !== 'welcome' && kind !== 'google-linked') throw new Error('Unknown email type');
  if (!url || typeof url !== 'string') throw new Error('A SkillBridge website URL is required');
  const personalName = firstName(name);
  const safeName = escapeHtml(personalName);
  const safeUrl = escapeHtml(url);
  const isEmployer = role === 'EMPLOYER';
  const isLinked = kind === 'google-linked';

  const subject = isLinked ? 'Google sign-in connected to SkillBridge SA' : 'Welcome to SkillBridge SA!';
  const headline = isLinked ? 'Your Google account is connected' : 'Welcome to SkillBridge SA!';
  const intro = isLinked
    ? 'Google sign-in has been connected to your existing SkillBridge SA account. You can now use Continue with Google to sign in.'
    : 'We’re excited to welcome you to SkillBridge SA, where skills open doors to opportunity.';
  const detail = isLinked
    ? 'If you did not connect a Google account, please change your SkillBridge password and contact our support team.'
    : isEmployer
      ? 'Set up your employer profile, publish your first opportunity and discover candidates whose skills match your needs.'
      : 'Complete your professional profile, showcase your skills and experience, and discover opportunities that fit your abilities.';
  const buttonText = isLinked ? 'Open SkillBridge SA' : isEmployer ? 'Go to Employer Dashboard' : 'Explore SkillBridge SA';
  const closing = isLinked ? 'Your account security matters to us.' : 'Your skills matter. Your future starts here.';

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:#f3f6fb;font-family:Arial,Helvetica,sans-serif;color:#1b2940;">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#f3f6fb;"><tr><td align="center" style="padding:32px 14px;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:580px;background:#ffffff;border:1px solid #e2e8f3;border-radius:14px;">
      <tr><td style="padding:26px 34px;border-bottom:1px solid #e8edf6;font-size:21px;font-weight:700;color:#1955be;">SkillBridge <span style="color:#26344d;">SA</span></td></tr>
      <tr><td style="padding:36px 34px 30px;">
        <h1 style="margin:0 0 22px;font-size:27px;line-height:1.25;color:#13284f;">${escapeHtml(headline)}</h1>
        <p style="font-size:16px;line-height:1.6;margin:0 0 17px;">Hi ${safeName},</p>
        <p style="font-size:16px;line-height:1.6;margin:0 0 16px;">${escapeHtml(intro)}</p>
        <p style="font-size:16px;line-height:1.6;margin:0 0 27px;">${escapeHtml(detail)}</p>
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto 22px;"><tr><td align="center" bgcolor="#1c63e6" style="border-radius:8px;">
          <a href="${safeUrl}" target="_blank" style="display:inline-block;padding:15px 26px;background:#1c63e6;border-radius:8px;font-weight:700;color:#ffffff;text-decoration:none;font-size:16px;">${escapeHtml(buttonText)}</a>
        </td></tr></table>
        <p style="margin:0 0 25px;font-size:13px;line-height:1.6;color:#5a6880;overflow-wrap:anywhere;">Button not working? Open this link:<br><a href="${safeUrl}" style="color:#1955be;text-decoration:underline;overflow-wrap:anywhere;">${safeUrl}</a></p>
        <p style="margin:0 0 25px;font-weight:700;font-size:15px;line-height:1.5;color:#133971;">${escapeHtml(closing)}</p>
        <p style="margin:0;font-size:14px;line-height:1.6;">Warm regards,<br><strong>The SkillBridge SA Team</strong></p>
      </td></tr>
      <tr><td align="center" style="padding:18px 22px;background:#f8faff;color:#64748b;font-size:12px;line-height:1.5;">SkillBridge SA | Connecting Talent with Opportunity</td></tr>
    </table>
  </td></tr></table>
</body></html>`;

  const text = [
    `Hi ${personalName},`, '', headline, '', intro, '', detail, '',
    `${buttonText}: ${url}`, '', closing, '', 'Warm regards,',
    'The SkillBridge SA Team'
  ].join('\n');
  return { subject, html, text };
}

async function sendEmail({ email, name, role, kind }, { env = process.env, deliver } = {}) {
  const apiKey = env.RESEND_API_KEY;
  const from = env.EMAIL_FROM;
  if (!apiKey || !from) {
    console.info('SkillBridge transactional email skipped: RESEND_API_KEY or EMAIL_FROM is missing.');
    return false;
  }
  if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.warn('SkillBridge transactional email skipped: invalid recipient address.');
    return false;
  }
  try {
    const url = skillbridgeUrl(env);
    const message = buildMessage({ name, role, kind, url });
    // Dependency is loaded only when sending; HTML preview and unit tests work offline.
    const send = deliver || (payload => new (require('resend').Resend)(apiKey).emails.send(payload));
    const result = await send({ from, to: email, ...message });
    // The Resend SDK may return { error } instead of throwing.
    if (result?.error) {
      console.error('SkillBridge transactional email rejected by provider:', result.error.message || 'Unknown provider error');
      return false;
    }
    console.info(`SkillBridge ${kind} email accepted by provider.`);
    return true;
  } catch (error) {
    console.error('SkillBridge transactional email failed:', error.message);
    return false;
  }
}

function sendWelcomeEmail({ email, name, role }, options) {
  return sendEmail({ email, name, role, kind: 'welcome' }, options);
}

function sendGoogleLinkEmail({ email, name }, options) {
  return sendEmail({ email, name, kind: 'google-linked' }, options);
}

module.exports = {
  buildMessage,
  skillbridgeUrl,
  sendWelcomeEmail,
  sendGoogleLinkEmail
};
