import { useEffect, useState } from 'react';
import Link from 'next/link';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4001';
type Contact = { email: string; phoneNumber: string; linkedInUrl: string };

export default function AccountContactSummary({ token }: { token: string }) {
  const [contact, setContact] = useState<Contact | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    fetch(API + '/api/account/contact', {headers:{Authorization:'Bearer ' + token}})
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Unable to load contact details');
        if (active) setContact(data);
      }).catch(err => { if (active) setError(err instanceof Error ? err.message : 'Unable to load details'); });
    return () => { active = false; };
  }, [token]);
  return (
    <section className="sb-profile-panel" aria-label="Private contact details" style={{marginTop:16}}>
      <h2>Contact details</h2>
      <p>Only you see your email and phone number here. Keep them updated so SkillBridge can contact you.</p>
      {error && <p role="alert">{error}</p>}
      {!error && !contact && <p>Loading contact details...</p>}
      {contact && <div style={{display:'grid',gap:12,minWidth:0}}>
        <div><strong>Account email:</strong> <span style={{overflowWrap:'anywhere'}}>{contact.email}</span></div>
        <div><strong>Phone number:</strong> {contact.phoneNumber || 'Add your required phone number'}</div>
        <div><strong>LinkedIn:</strong>{' '}
          {contact.linkedInUrl ? <a href={contact.linkedInUrl} rel="noopener noreferrer" target="_blank" style={{overflowWrap:'anywhere'}}>{contact.linkedInUrl}</a> : 'Not added yet'}
        </div>
      </div>}
      <p style={{margin:'16px 0 0'}}><Link href="/dashboard/contact">Edit Contact &amp; Alerts</Link></p>
    </section>
  );
}
