import type { CSSProperties } from 'react';
import {sortedSkills, publicProfileLocation} from '../lib/profileFormatting';
import {experienceDuration, type WorkExperienceEntry} from './WorkExperienceEditor';

export type CandidateProfile = {
  name: string;
  profilePictureUrl: string;
  location: string;
  suburb?: string;
  city?: string;
  province?: string;
  university?: string;
  linkedInUrl?: string;
  studyStatus?: string;
  graduationYear?: number | null;
  skills: string;
  educationLevel: string;
  academicAverage: number | null;
  experienceYears: number;
  availability: string;
  bio: string;
};

export type CandidateCertificate = {
  id: number;
  title: string;
  issuer: string;
  originalFilename: string;
};

type Props = {
  profile: CandidateProfile;
  certificates: CandidateCertificate[];
  experience?: WorkExperienceEntry[];
  onViewCertificate: (id: number) => void;
};

const skillStyle: CSSProperties = {
  display: 'inline-block', padding: '7px 12px', borderRadius: 24,
  background: '#e8f7f1', color: '#07664e', fontWeight: 600, fontSize: 13
};
const labelStyle: CSSProperties = {
  color: '#52647a', fontSize: 12, fontWeight: 700, textTransform: 'uppercase',
  letterSpacing: '.04em'
};
const detailStyle: CSSProperties = {
  padding: 14, borderRadius: 12, background: '#f6f8fb'
};

export default function CandidateProfileView({profile, certificates, experience = [], onViewCertificate}: Props) {
  const skills = sortedSkills(profile.skills);
  return (
    <div style={{display: 'grid', gap: 22}}>
      <div style={{display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 18}}>
        {profile.profilePictureUrl ? (
          <img src={profile.profilePictureUrl} alt="Candidate profile picture"
            style={{height: 96, width: 96, borderRadius: '50%', objectFit: 'cover'}} />
        ) : (
          <div aria-label="No profile picture" style={{height: 96, width: 96, borderRadius: '50%', background: '#e6eef3', color: '#52647a', display:'grid', placeItems:'center', fontSize: 13}}>
            No photo
          </div>
        )}
        <div>
          <h2 style={{margin: '0 0 4px', color: '#122c45'}}>{profile.name || 'Unnamed candidate'}</h2>
          <p style={{margin: 0, color: '#52647a'}}>{publicProfileLocation(profile) || 'Location not provided'}</p>
          {profile.linkedInUrl && <p style={{margin:'8px 0 0'}}><a href={profile.linkedInUrl} target="_blank" rel="noopener noreferrer">LinkedIn profile</a></p>}
        </div>
      </div>
      <section aria-label="About me">
        <h3>About Me</h3>
        <p style={{whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'}}>{profile.bio || 'No introduction added yet.'}</p>
      </section>
      <section aria-label="Skills">
        <h3>Skills</h3>
        {skills.length ? (
          <div style={{display:'flex', flexWrap:'wrap', gap: 8}}>{skills.map((skill, i) => (
            <span key={`${skill}-${i}`} style={skillStyle}>{skill}</span>
          ))}</div>
        ) : <p>No skills added yet.</p>}
      </section>
      <section>
        <h3>Education and Qualifications</h3>
        <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(170px,1fr))', gap: 10}}>
          {[
            ['University / institution', profile.university || 'Not provided'],
            ['Highest qualification', profile.educationLevel || 'Not provided'],
            ['Study status', profile.studyStatus === 'IN_PROGRESS' ? 'Currently studying' : profile.studyStatus === 'COMPLETED' ? 'Completed' : profile.studyStatus === 'OTHER' ? 'Other' : 'Not provided'],
            ['Graduation year', profile.graduationYear == null ? 'Not provided' : String(profile.graduationYear)],
            ['Availability', profile.availability || 'Not provided'],
            ['Academic average', profile.academicAverage == null ? 'Not provided' : `${profile.academicAverage}%`]
          ].map(([label, value]) => (
            <div key={label} style={detailStyle}><div style={labelStyle}>{label}</div><div style={{marginTop: 6, overflowWrap: 'anywhere'}}>{value}</div></div>
          ))}
        </div>
      </section>
      <section aria-label="Work experience">
        <h3>Work Experience</h3>
        {!experience.length && <p>No employment history added yet. Skills, projects and education may demonstrate relevant experience.</p>}
        <div style={{display:'grid', gap:10}}>
          {experience.map(entry => (
            <div key={entry.id} style={detailStyle}>
              <strong>{entry.jobTitle}</strong> at {entry.company}
              <p style={{margin:'6px 0', color:'#52647a', fontSize:13}}>
                {entry.startDate} to {entry.isCurrent ? 'Present' : entry.endDate}
                {experienceDuration(entry) ? ` · ${experienceDuration(entry)}` : ''}
              </p>
              {entry.description && <p style={{whiteSpace:'pre-wrap', overflowWrap:'anywhere', margin:0}}>{entry.description}</p>}
            </div>
          ))}
        </div>
      </section>
      <section>
        <h3>Certificates and Supporting Documents</h3>
        {!certificates.length && <p>No certificates uploaded yet.</p>}
        {certificates.map(cert => (
          <div key={cert.id} style={{...detailStyle, display:'flex', gap: 12, justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', marginBottom: 9}}>
            <div style={{minWidth:0}}>
              <strong>{cert.title}</strong>
              <div style={{fontSize:13, color:'#52647a'}}>
                {cert.issuer || 'Issuer not provided'} · {cert.originalFilename}
              </div>
            </div>
            <button type="button" onClick={() => onViewCertificate(cert.id)}
              style={{padding:'10px 13px', border:'1px solid #0c806c', borderRadius:9, color:'#07664e', background:'#fff', cursor:'pointer', fontWeight:700}}>
              View document
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
