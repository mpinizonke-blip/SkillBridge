import { useState, type FormEvent } from 'react';

export type WorkExperienceEntry = {
  id: number;
  company: string;
  jobTitle: string;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  description: string;
};

export type ExperienceInput = Omit<WorkExperienceEntry, 'id'>;
const empty: ExperienceInput = {
  company: '', jobTitle: '', startDate: '', endDate: null, isCurrent: false, description: ''
};

export function experienceDuration(row: Pick<ExperienceInput, 'startDate' | 'endDate' | 'isCurrent'>) {
  if (!row.startDate) return '';
  const end = row.isCurrent ? new Date() : new Date(`${row.endDate}T00:00:00`);
  const start = new Date(`${row.startDate}T00:00:00`);
  if (Number.isNaN(end.getTime()) || Number.isNaN(start.getTime()) || end < start) return '';
  let months = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth();
  if (end.getDate() < start.getDate()) months -= 1;
  months = Math.max(0, months);
  const years = Math.floor(months / 12);
  const remaining = months % 12;
  return [years ? `${years} yr${years === 1 ? '' : 's'}` : '', remaining ? `${remaining} mo${remaining === 1 ? '' : 's'}` : ''].filter(Boolean).join(' ') || 'Less than a month';
}

type Props = {
  entries: WorkExperienceEntry[];
  onSave: (entry: ExperienceInput, editId?: number) => Promise<boolean>;
  onRemove: (id: number) => Promise<void>;
};

const fieldStyle = {
  width: '100%', minWidth: 0, maxWidth: '100%', boxSizing: 'border-box' as const,
  padding: 11, border: '1px solid #c6d4df', borderRadius: 9, marginTop: 7
};

export default function WorkExperienceEditor({entries, onSave, onRemove}: Props) {
  const [form, setForm] = useState<ExperienceInput>(empty);
  const [editing, setEditing] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      if (await onSave(form, editing ?? undefined)) {
        setForm(empty);
        setEditing(null);
      }
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="sb-profile-panel" aria-label="Work experience">
      <h2>Work Experience</h2>
      <p>Add your employment, internships, part-time work or volunteering. You can add more than one role. Duration is calculated from the dates.</p>
      {entries.length === 0 && <p>No experience added yet. New graduates can still apply once the rest of their profile is complete.</p>}
      <div style={{display:'grid', gap:10, marginBottom:20}}>
        {entries.map(entry => (
          <div key={entry.id} style={{background:'#f6f8fb', padding:15, borderRadius:12, border:'1px solid #e2e8ee'}}>
            <strong style={{color:'#122c45'}}>{entry.jobTitle}</strong> at {entry.company}
            <div style={{fontSize:13, color:'#52647a', marginTop:5}}>
              {entry.startDate} to {entry.isCurrent ? 'Present' : entry.endDate} {experienceDuration(entry) ? `(${experienceDuration(entry)})` : ''}
            </div>
            {entry.description && <p style={{whiteSpace:'pre-wrap', marginTop:8}}>{entry.description}</p>}
            <div style={{display:'flex', gap:9, marginTop:9}}>
              <button type="button" onClick={() => {
                setEditing(entry.id);
                setForm({company:entry.company, jobTitle:entry.jobTitle, startDate:entry.startDate,
                  endDate:entry.endDate, isCurrent:entry.isCurrent, description:entry.description});
              }}>Edit</button>
              <button type="button" onClick={() => { if (window.confirm('Remove this experience?')) void onRemove(entry.id); }}>Remove</button>
            </div>
          </div>
        ))}
      </div>
      <h3 style={{fontSize:17}}>{editing ? 'Edit experience' : 'Add experience'}</h3>
      <form onSubmit={submit} style={{display:'grid', gap:12}}>
        <div className="sb-profile-fields">
          <label>Company / organisation
            <input required maxLength={150} style={fieldStyle} value={form.company}
              onChange={event => setForm({...form, company:event.target.value})} placeholder="Company name" />
          </label>
          <label>Role / position
            <input required maxLength={150} style={fieldStyle} value={form.jobTitle}
              onChange={event => setForm({...form, jobTitle:event.target.value})} placeholder="e.g. Software Engineering Intern" />
          </label>
          <label>Start date
            <input type="date" required style={fieldStyle} value={form.startDate} max={new Date().toISOString().slice(0,10)}
              onChange={event => setForm({...form, startDate:event.target.value})} />
          </label>
          <label>End date
            <input type="date" required={!form.isCurrent} disabled={form.isCurrent} style={fieldStyle}
              value={form.endDate || ''} min={form.startDate || undefined} max={new Date().toISOString().slice(0,10)}
              onChange={event => setForm({...form, endDate:event.target.value || null})} />
          </label>
        </div>
        <label style={{display:'flex', alignItems:'center', gap:8, flexWrap:'wrap', minWidth:0}}>
          <input type="checkbox" checked={form.isCurrent}
            onChange={event => setForm({...form, isCurrent:event.target.checked, endDate:event.target.checked?null:form.endDate})}/>
          I currently work here
        </label>
        <label>What did you do? (optional)
          <textarea value={form.description} maxLength={2000} rows={3} style={fieldStyle}
            onChange={event => setForm({...form, description:event.target.value})}
            placeholder="Mention responsibilities or achievements" />
        </label>
        <div style={{display:'flex', gap:10, alignItems:'center', flexWrap:'wrap'}}>
          <button type="submit" disabled={saving} style={{padding:'11px 17px', color:'#fff', background:'#0b806d', border:0, borderRadius:9, fontWeight:700}}>
            {saving ? 'Saving...' : editing ? 'Update experience' : 'Add experience'}
          </button>
          {editing != null && <button type="button" onClick={() => {setEditing(null); setForm(empty);}}>Cancel edit</button>}
        </div>
      </form>
    </section>
  );
}
