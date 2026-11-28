import { useState, type KeyboardEvent } from 'react';
import { sortedSkills } from '../lib/profileFormatting';

// Client-side suggestion vocabulary. Custom skills are also accepted so the
// search does not exclude trades, community skills or newer technologies.
const POPULAR_SKILLS = [
  'Accounting', 'Adaptability', 'Administration', 'Agile', 'Android',
  'Angular', 'AutoCAD', 'AWS', 'Azure', 'Bookkeeping', 'Business Analysis',
  'C#', 'C++', 'Cash Handling', 'Cloud Computing', 'Communication',
  'Computer Literacy', 'Customer Service', 'Cybersecurity', 'Data Analysis',
  'Data Entry', 'Data Engineering', 'Databases', 'Docker', 'Driving',
  'Electrical Installation', 'Excel', 'Figma', 'Financial Reporting',
  'Git', 'Graphic Design', 'HTML', 'Java', 'JavaScript', 'Kotlin',
  'Leadership', 'Machine Learning', 'Marketing', 'Microsoft Office',
  'Networking', 'Node.js', 'Nursing', 'Operations', 'Power BI',
  'Problem Solving', 'Project Management', 'Python', 'React',
  'Sales', 'SQL', 'Spring Boot', 'Teamwork', 'Technical Support',
  'Time Management', 'TypeScript', 'UI/UX Design', 'Writing'
].sort((a, b) => a.localeCompare(b));

type Props = { value: string; onChange: (skills: string) => void };

export default function SkillPicker({ value, onChange }: Props) {
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const selected = sortedSkills(value);
  const keys = new Set(selected.map(skill => skill.toLowerCase()));
  const suggestions = search.trim()
    ? POPULAR_SKILLS.filter(skill => skill.toLowerCase().includes(search.trim().toLowerCase()) && !keys.has(skill.toLowerCase())).slice(0, 8)
    : [];

  function add(skill: string) {
    const trimmed = skill.trim().replace(/,+/g, ' ');
    if (!trimmed || trimmed.length > 60) {
      setError('Enter a skill with 1 to 60 characters.');
      return;
    }
    if (selected.length >= 40) {
      setError('You can add up to 40 skills.');
      return;
    }
    if ([...selected, trimmed].join(', ').length > 1000) {
      setError('Maximum 1,000 characters across all skills.');
      return;
    }
    if (keys.has(trimmed.toLowerCase())) {
      setError('This skill is already in your profile.');
      return;
    }
    onChange(sortedSkills([...selected, trimmed].join(', ')).join(', '));
    setSearch('');
    setError('');
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault();
      add(search);
    }
  }

  return (
    <div>
      <label htmlFor="skill-search">Search and add a skill</label>
      <div style={{display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 7}}>
        <input
          id="skill-search" type="search" value={search} onChange={event => setSearch(event.target.value)}
          onKeyDown={onKeyDown} placeholder="Search SQL, communication, React..."
          maxLength={60} autoComplete="off"
          style={{flex: 1, minWidth: 210, padding: 11, border: '1px solid #b7cbd1', borderRadius: 9}}
        />
        <button type="button" onClick={() => add(search)} disabled={!search.trim()}
          style={{background: '#0b806d', color:'#fff', padding: '10px 18px', border: 0, borderRadius: 9, fontWeight: 700}}>
          Add skill
        </button>
      </div>
      {!!suggestions.length && (
        <div aria-label="Matching skills" style={{display:'flex', flexWrap:'wrap', gap: 6, padding: '10px 0'}}>
          {suggestions.map(skill => (
            <button key={skill} type="button" onClick={() => add(skill)}
              style={{padding:'7px 10px', background: '#eef7f3', color: '#09614f', border: '1px solid #b8dfd2', borderRadius: 20}}>
              + {skill}
            </button>
          ))}
        </div>
      )}
      {error && <p role="alert" style={{color:'#b91c1c', fontSize: 13}}>{error}</p>}
      <p style={{fontSize:13, color:'#52647a', margin:'10px 0 7px'}}>
        {selected.length} selected. Choose a suggestion or add a custom skill. Click × to remove one.
      </p>
      <div aria-label="Your selected skills" style={{display:'flex', flexWrap:'wrap', gap: 7}}>
        {selected.map(skill => (
          <span key={skill.toLowerCase()} style={{display:'inline-flex', gap: 8, alignItems: 'center', padding:'6px 9px', borderRadius: 22, background:'#e8f7f1', color:'#07664e', fontSize:13, fontWeight:700}}>
            {skill}
            <button type="button" aria-label={`Remove ${skill}`} title={`Remove ${skill}`}
              onClick={() => onChange(selected.filter(entry => entry.toLowerCase() !== skill.toLowerCase()).join(', '))}
              style={{border:0, background:'transparent', color:'#07664e', fontSize:18, cursor:'pointer', lineHeight:1}}>×</button>
          </span>
        ))}
      </div>
    </div>
  );
}
