import { useEffect, useState, type FormEvent, type CSSProperties } from 'react';
import GoogleIdentityButton from './GoogleIdentityButton';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4001';

type Contact = {
  email: string;
  phoneNumber: string;
  linkedInUrl: string;
  jobAlertsEnabled: boolean;
  googleLinked: boolean;
};

export default function ContactPreferences({ token, role }: { token: string; role: string }) {
  const [contact, setContact] = useState<Contact>({ email: '', phoneNumber: '', linkedInUrl: '', jobAlertsEnabled: false, googleLinked: false });
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [linkPassword, setLinkPassword] = useState('');
  const [linkBusy, setLinkBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(API + '/api/account/contact', {
      headers: { Authorization: 'Bearer ' + token }
    }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to load contact preferences');
      if (active) setContact(data);
    }).catch(err => {
      if (active) setError(err instanceof Error ? err.message : 'Unable to load contact preferences');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch(API + '/api/account/contact', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({
          phoneNumber: contact.phoneNumber,
          linkedInUrl: contact.linkedInUrl,
          ...(role === 'SEEKER' ? { jobAlertsEnabled: contact.jobAlertsEnabled } : {})
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to save');
      setContact(data);
      setMessage('Contact preferences saved successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save contact preferences');
    } finally {
      setBusy(false);
    }
  }

  async function linkGoogle(credential: string) {
    if (!linkPassword) {
      setError('Enter your SkillBridge password before connecting Google.');
      return;
    }
    setLinkBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch(API + '/api/account/google/link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ credential, password: linkPassword })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Google account linking failed');
      setContact(old => ({ ...old, googleLinked: true }));
      setLinkPassword('');
      setMessage('Google sign-in connected. You can now use it on the sign-in page.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not link Google account');
    } finally {
      setLinkBusy(false);
    }
  }

  const inputStyle: CSSProperties = {
    width: '100%', boxSizing: 'border-box', minWidth: 0, maxWidth: '100%',
    padding: '12px', fontSize: 16, border: '1px solid #cbd5e1', borderRadius: 9,
    marginTop: 8, marginBottom: 18
  };
  return (
    <section className="sb-profile-panel" style={{ padding: 20 }}>
      <h2>Contact details &amp; alerts</h2>
      <p>Manage your contact number, LinkedIn profile and optional job email notifications.</p>
      {loading ? <p>Loading contact details...</p> : (
        <form onSubmit={save} style={{ maxWidth: 560 }}>
          <label style={{ display: 'block' }}>
            Email address (account email)
            <input type="email" value={contact.email} style={{ ...inputStyle, background: '#f1f5f9' }} readOnly />
          </label>
          <p style={{ fontSize: 13, color: '#52647a', marginTop: -12 }}>Email changes require separate verification. Your email and phone are not shown in employer profile previews.</p>
          <label style={{ display: 'block' }}>
            Contact phone number (required, private)
            <input type="tel" autoComplete="tel" required maxLength={30} value={contact.phoneNumber} style={inputStyle}
              placeholder="082 123 4567 or +27 82 123 4567"
              onChange={e => setContact(value => ({ ...value, phoneNumber: e.target.value }))} />
          </label>
          {role === 'SEEKER' && (
            <label style={{display:'block'}}>
              LinkedIn profile (optional)
              <input type="url" value={contact.linkedInUrl} style={inputStyle}
                placeholder="https://www.linkedin.com/in/yourname"
                onChange={e => setContact(value => ({...value, linkedInUrl:e.target.value}))} />
            </label>
          )}
          {role === 'SEEKER' && (
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '12px 0', lineHeight: 1.5 }}>
              <input type="checkbox" checked={contact.jobAlertsEnabled} style={{ marginTop: 5, flexShrink: 0 }}
                onChange={e => setContact(value => ({ ...value, jobAlertsEnabled: e.target.checked }))} />
              <span><strong>Email me opportunities</strong><span style={{ display: 'block', color: '#52647a', fontSize: 13 }}>
                Optional. Receive relevant job opportunities when SkillBridge's alerts service launches. Turn this off anytime here.
              </span></span>
            </label>
          )}
          {error && <p role="alert" style={{ color: '#b91c1c' }}>{error}</p>}
          {message && <p role="status" style={{ color: '#087f6d' }}>{message}</p>}
          <button type="submit" disabled={busy} style={{
            background: '#087f6d', color: 'white', border: 0, padding: '13px 20px',
            borderRadius: 9, cursor: 'pointer', fontWeight: 700, minHeight: 44
          }}>{busy ? 'Saving...' : 'Save Contact Preferences'}</button>
        </form>
      )}
      {loading && error && <p role="alert" style={{ color: '#b91c1c' }}>{error}</p>}
      {!loading && (
        <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 18, marginTop: 24, maxWidth: 560 }}>
          <h3>Google sign-in</h3>
          {contact.googleLinked ? (
            <p role="status" style={{ color: '#087f6d' }}>Google is connected to this SkillBridge account.</p>
          ) : (
            <>
              <p style={{ fontSize: 14 }}>Connect your Google account without creating another SkillBridge profile. Confirm your SkillBridge password first. Your registered email will not change, even if your Google email is different.</p>
              <label htmlFor="google-current-password">Current SkillBridge password</label>
              <input id="google-current-password" type="password" autoComplete="current-password" value={linkPassword}
                onChange={e => setLinkPassword(e.target.value)} style={inputStyle} />
              {linkPassword && <GoogleIdentityButton onCredential={linkGoogle} />}
              {!linkPassword && <p style={{ fontSize: 13, color: '#52647a' }}>Enter your password to enable the Google linking button.</p>}
              {linkBusy && <p role="status">Connecting Google...</p>}
            </>
          )}
        </div>
      )}
    </section>
  );
}
