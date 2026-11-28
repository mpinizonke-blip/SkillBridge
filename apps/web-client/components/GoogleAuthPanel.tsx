import { useState, type CSSProperties, type FormEvent } from 'react';
import GoogleIdentityButton from './GoogleIdentityButton';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4001';

export type GoogleAuthResult = {
  token: string;
  user: { id: number; name: string; email: string; role: string; skills: string };
};

type GoogleChallenge = { needsRegistration?: boolean; name?: string; email?: string; error?: string };

export default function GoogleAuthPanel({ onAuthenticated }: { onAuthenticated: (data: GoogleAuthResult) => void }) {
  const [pendingCredential, setPendingCredential] = useState<string | null>(null);
  const [googleName, setGoogleName] = useState('');
  const [googleEmail, setGoogleEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [role, setRole] = useState<'SEEKER' | 'EMPLOYER'>('SEEKER');
  const [jobAlertsEnabled, setJobAlertsEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function postGoogle(credential: string, registration?: object) {
    const response = await fetch(API + '/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential, ...(registration ? { registration } : {}) })
    });
    const data: GoogleChallenge & Partial<GoogleAuthResult> = await response.json();
    if (!response.ok) throw new Error(data.error || 'Google authentication failed');
    return data;
  }

  async function onGoogleCredential(credential: string) {
    setBusy(true);
    setError('');
    try {
      const data = await postGoogle(credential);
      if (data.needsRegistration) {
        setPendingCredential(credential);
        setGoogleName(data.name || '');
        setGoogleEmail(data.email || '');
      } else if (data.token && data.user) {
        onAuthenticated({ token: data.token, user: data.user });
      } else {
        throw new Error('Unexpected Google sign-in response');
      }
    } catch (err) {
      setPendingCredential(null);
      setError(err instanceof Error ? err.message : 'Google sign-in failed');
    } finally {
      setBusy(false);
    }
  }

  async function finishGoogleRegistration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pendingCredential) return;
    setBusy(true);
    setError('');
    try {
      const data = await postGoogle(pendingCredential, {
        role,
        phoneNumber,
        jobAlertsEnabled: role === 'SEEKER' && jobAlertsEnabled
      });
      if (!data.token || !data.user) throw new Error('Unexpected registration response');
      setPendingCredential(null);
      onAuthenticated({ token: data.token, user: data.user });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google registration failed');
    } finally {
      setBusy(false);
    }
  }

  const input: CSSProperties = {
    display: 'block', boxSizing: 'border-box', maxWidth: '100%', width: '100%', minWidth: 0,
    padding: 12, marginTop: 6, marginBottom: 12, border: '1px solid #cbd5e1', borderRadius: 8,
    fontSize: 16
  };

  return (
    <div style={{ maxWidth: '100%' }}>
      {!pendingCredential && (
        <>
          <GoogleIdentityButton onCredential={onGoogleCredential} />
          {busy && <p role="status" style={{ fontSize: 13 }}>Checking your Google account...</p>}
        </>
      )}
      {pendingCredential && (
        <form onSubmit={finishGoogleRegistration} style={{ padding: 14, border: '1px solid #dce5ef', borderRadius: 12, maxWidth: '100%' }}>
          <h3 style={{ marginTop: 0 }}>Complete your Google registration</h3>
          <p style={{ fontSize: 13, overflowWrap: 'anywhere' }}>{googleName} · {googleEmail}</p>
          <p style={{ fontSize: 13 }}>Google has confirmed your email. Choose an account type and add your required phone number.</p>
          <label htmlFor="google-role">Account type</label>
          <select id="google-role" style={input} value={role} onChange={e => setRole(e.target.value as 'SEEKER' | 'EMPLOYER')}>
            <option value="SEEKER">Job Seeker</option>
            <option value="EMPLOYER">Employer</option>
          </select>
          <label htmlFor="google-phone">Contact phone number (required, private)</label>
          <input id="google-phone" type="tel" autoComplete="tel" style={input} required maxLength={30}
            placeholder="e.g. 082 123 4567" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} />
          {role === 'SEEKER' && (
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 9, marginBottom: 14 }}>
              <input type="checkbox" checked={jobAlertsEnabled} onChange={e => setJobAlertsEnabled(e.target.checked)} />
              <span style={{ fontSize: 13 }}>Email me matching opportunities (optional; I can unsubscribe later).</span>
            </label>
          )}
          <button type="submit" disabled={busy} style={{ background: '#087f6d', color: '#fff', border: 0, borderRadius: 8, padding: 12, minHeight: 44, cursor: 'pointer', width: '100%' }}>
            {busy ? 'Creating your account...' : 'Create account with Google'}
          </button>
          <button type="button" onClick={() => { setPendingCredential(null); setError(''); }} style={{ background: 'transparent', border: 0, padding: 12, cursor: 'pointer' }}>Cancel</button>
        </form>
      )}
      {error && <p role="alert" style={{ fontSize: 13, color: '#b91c1c' }}>{error}</p>}
    </div>
  );
}
