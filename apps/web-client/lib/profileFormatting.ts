export function sortedSkills(value: string): string[] {
  const seen = new Set<string>();
  return (value || '')
    .split(',')
    .map(skill => skill.trim())
    .filter(skill => {
      const key = skill.toLocaleLowerCase('en');
      if (!skill || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => a.localeCompare(b, 'en', {sensitivity: 'base'}));
}

export function publicProfileLocation(profile: {
  suburb?: string | null;
  city?: string | null;
  province?: string | null;
  location?: string | null;
}): string {
  const area = [profile.suburb, profile.city, profile.province].filter(Boolean).join(', ');
  return area || profile.location || '';
}

// Allow common initials, for example UWC for University of the Western Cape.
export function institutionMatches(institution: string, query: string): boolean {
  const sought = query.trim().toLowerCase();
  if (!sought) return true;
  const words = (institution || '').toLowerCase().match(/[a-z0-9]+/g) || [];
  const initials = words
    .filter(word => !['of', 'the', 'and', 'at', 'in'].includes(word))
    .map(word => word[0])
    .join('');
  return (institution || '').toLowerCase().includes(sought) || initials.includes(sought);
}
