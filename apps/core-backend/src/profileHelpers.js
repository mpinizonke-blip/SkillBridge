'use strict';

function normaliseSkills(raw) {
  const seen = new Set();
  const results = [];
  for (const item of String(raw || '').split(',')) {
    const skill = item.trim();
    const key = skill.toLocaleLowerCase('en');
    if (skill && skill.length <= 60 && !seen.has(key)) {
      results.push(skill);
      seen.add(key);
    }
  }
  return results.sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })).join(', ');
}

function publicLocation(profile) {
  return [profile.suburb, profile.city, profile.province]
    .map(value => String(value || '').trim())
    .filter(Boolean)
    .join(', ');
}

module.exports = { normaliseSkills, publicLocation };
