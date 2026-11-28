'use strict';

function parseDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  return date;
}

function validateExperience(value, today = new Date()) {
  const company = typeof value.company === 'string' ? value.company.trim() : '';
  const jobTitle = typeof value.jobTitle === 'string' ? value.jobTitle.trim() : '';
  const description = typeof value.description === 'string' ? value.description.trim() : '';
  const start = parseDay(value.startDate);
  const current = value.isCurrent === true;
  const end = current ? null : parseDay(value.endDate);
  if (!company || company.length > 150) return { error: 'Enter a company name (up to 150 characters)' };
  if (!jobTitle || jobTitle.length > 150) return { error: 'Enter a role or job title (up to 150 characters)' };
  if (!start || start > today) return { error: 'Enter a valid start date that is not in the future' };
  if (!current && (!end || end < start || end > today)) {
    return { error: 'Enter an end date after the start date, not in the future' };
  }
  if (description.length > 2000) return { error: 'Experience description is too long' };
  return {
    value: {
      company, jobTitle, description,
      startDate: value.startDate, endDate: current ? null : value.endDate,
      isCurrent: current
    }
  };
}

// Union of overlapping calendar months, so concurrent jobs aren't double counted.
function totalExperienceYears(rows = [], today = new Date()) {
  const months = new Set();
  for (const entry of rows) {
    const start = parseDay(String(entry.startDate || ''));
    const end = entry.isCurrent ? today : parseDay(String(entry.endDate || ''));
    if (!start || !end || end < start) continue;
    let month = start.getUTCFullYear() * 12 + start.getUTCMonth();
    const final = end.getUTCFullYear() * 12 + end.getUTCMonth();
    for (; month <= final && months.size < 800; month++) months.add(month);
  }
  return Math.min(60, Math.floor(months.size / 12));
}

module.exports = { parseDay, validateExperience, totalExperienceYears };
