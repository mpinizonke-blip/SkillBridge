'use strict';

// A professional profile is required to apply, not an identity document,
// academic results, photograph or past employment.
function missingApplicationProfileFields(profile = {}) {
  const hasText = value => typeof value === 'string' && value.trim().length > 0;
  const missing = [];
  if (!hasText(profile.name)) missing.push('Full name');
  if (![profile.city, profile.suburb, profile.location].some(hasText)) missing.push('Location');
  if (!hasText(profile.educationLevel)) missing.push('Highest qualification');
  if (!hasText(profile.skills) || !profile.skills.split(',').some(s => s.trim())) missing.push('At least one skill');
  if (!hasText(profile.bio)) missing.push('About me');
  if (!hasText(profile.availability)) missing.push('Availability');
  return missing;
}

module.exports = { missingApplicationProfileFields };
