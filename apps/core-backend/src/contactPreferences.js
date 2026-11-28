'use strict';

// Numbers are private, never used for authentication or exposed in employer profiles.
function normalisePhone(value) {
  if (value === undefined || value === null || value === '') return { value: '' };
  if (typeof value !== 'string') return { error: 'Enter a valid telephone number' };
  const phone = value.trim();
  if (!phone) return { value: '' };
  if (!/^\+?[0-9()\s-]+$/.test(phone) || phone.length > 30 ||
      (phone.match(/\+/g) || []).length > 1) {
    return { error: 'Use digits, spaces, brackets, hyphens or a leading +' };
  }
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) {
    return { error: 'Telephone numbers must contain 7 to 15 digits' };
  }
  return { value: phone.replace(/\s+/g, ' ') };
}

function requirePhoneNumber(value) {
  const parsed = normalisePhone(value);
  if (parsed.error) return parsed;
  if (!parsed.value) return { error: 'Contact phone number is required' };
  return parsed;
}

function normaliseLinkedInUrl(value) {
  if (value === undefined || value === null || value === '') return { value: '' };
  if (typeof value !== 'string') return { error: 'LinkedIn profile URL must be text' };
  const trimmed = value.trim();
  if (!trimmed) return { value: '' };
  if (trimmed.length > 255) return { error: 'LinkedIn profile URL is too long' };
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:' || !['linkedin.com', 'www.linkedin.com'].includes(url.hostname.toLowerCase()) ||
        url.port || url.username || url.password || !/^\/(in|pub)\/[^/]+\/?$/.test(url.pathname)) {
      return { error: 'Enter an HTTPS LinkedIn personal profile URL' };
    }
    url.search = '';
    url.hash = '';
    return { value: url.toString() };
  } catch {
    return { error: 'Enter a valid LinkedIn profile URL' };
  }
}

// Absence of an explicit true boolean always means no opt-in.
function parseJobAlertChoice(choice, role) {
  if (choice === undefined || choice === null) return { value: false };
  if (typeof choice !== 'boolean') return { error: 'Notification choice must be true or false' };
  if (choice && role !== 'SEEKER') return { error: 'Opportunity email alerts are for job seekers' };
  return { value: choice };
}

module.exports = { normalisePhone, requirePhoneNumber, normaliseLinkedInUrl, parseJobAlertChoice };
