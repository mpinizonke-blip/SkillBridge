
import { useState, type FormEvent, type CSSProperties } from 'react';
import Link from 'next/link';
import GoogleAuthPanel, { type GoogleAuthResult } from '../components/GoogleAuthPanel';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4001';

export default function Register() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'SEEKER',
    skills: '',
    phoneNumber: '',
    linkedInUrl: '',
    jobAlertsEnabled: false
  });

  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const input: CSSProperties = {
    width: '100%',
    padding: '12px',
    marginTop: 6,
    marginBottom: 16,
    border: '1px solid #cbd5e1',
    borderRadius: 8,
    boxSizing: 'border-box'
  };

  const update = (key: keyof typeof form, value: string | boolean) => {
    setForm(previous => ({ ...previous, [key]: value }));
  };

  function acceptGoogleSession(data: GoogleAuthResult) {
    sessionStorage.setItem('skillbridge_token', data.token);
    sessionStorage.setItem('skillbridge_user', JSON.stringify(data.user));
    window.location.assign('/dashboard/overview');
  }

  async function register(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage('');
    setSuccess(false);

    if (form.password !== form.confirmPassword) {
      setMessage('Passwords do not match.');
      return;
    }

    if (form.password.length < 12) {
      setMessage('Password must contain at least 12 characters.');
      return;
    }

    if (form.phoneNumber.replace(/\D/g, '').length < 7) {
      setMessage('Enter a valid contact phone number.');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(API + '/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          password: form.password,
          role: form.role,
          phoneNumber: form.phoneNumber,
          linkedInUrl: form.role === 'SEEKER' ? form.linkedInUrl : '',
          jobAlertsEnabled: form.role === 'SEEKER' && form.jobAlertsEnabled,
          skills: form.role === 'SEEKER' ? form.skills : ''
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Registration failed.');
      }

      setSuccess(true);
      window.location.assign('/?registered=1');
      setMessage('Account created successfully! You can now sign in.');
      setForm(previous => ({
        ...previous,
        password: '',
        confirmPassword: ''
      }));
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Something went wrong.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{
      minHeight: '100vh',
      background: '#f5f7fb',
      fontFamily: 'Arial, sans-serif',
      color: '#142338',
      paddingBottom: 40
    }}>
      <style jsx global>{`
        @media (max-width: 640px) {
          .sb-register-main { margin: 16px 12px !important; padding: 20px 16px !important; }
          .sb-register-main h1 { font-size: 26px; line-height: 1.2; margin-top: 0; }
          .sb-register-main input, .sb-register-main select { font-size: 16px; }
          .sb-register-header { padding: 16px !important; }
          .sb-register-main button { min-height: 44px; }
        }
      `}</style>
      <header className="sb-register-header" style={{
        background: '#122c45',
        padding: '22px 6%',
        color: 'white'
      }}>
        <Link href="/" style={{
          color: 'white',
          textDecoration: 'none',
          fontSize: 24,
          fontWeight: 'bold'
        }}>
          SkillBridge <span style={{ color: '#66e2b9' }}>SA</span>
        </Link>
      </header>

      <main className="sb-register-main" style={{
        maxWidth: 480,
        margin: '45px auto',
        padding: 25,
        background: 'white',
        borderRadius: 16,
        boxShadow: '0 6px 25px #14233815'
      }}>
        <h1>Create your account</h1>
        <p>Join SkillBridge SA and connect your skills to opportunity.</p>

        <GoogleAuthPanel onAuthenticated={acceptGoogleSession} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '18px 0' }}>
          <div style={{ height: 1, background: '#dbe3ed', flex: 1 }} />
          <span style={{ color: '#52647a', fontSize: 13 }}>or register with email</span>
          <div style={{ height: 1, background: '#dbe3ed', flex: 1 }} />
        </div>

        <form onSubmit={register}>
          <label htmlFor="name">Full name</label>
          <input
            id="name"
            style={input}
            required
            maxLength={100}
            value={form.name}
            onChange={e => update('name', e.target.value)}
          />

          <label htmlFor="email">Email address</label>
          <input
            id="email"
            type="email"
            style={input}
            required
            value={form.email}
            onChange={e => update('email', e.target.value)}
          />

          <label htmlFor="phone">Contact phone number (required)</label>
          <input id="phone" type="tel" autoComplete="tel" style={input}
            required maxLength={30} placeholder="e.g. 082 123 4567" value={form.phoneNumber}
            onChange={e => update('phoneNumber', e.target.value)} />
          <p style={{fontSize:13,color:'#52647a',marginTop:-10,marginBottom:16}}>
            Kept private in your account. Employers do not automatically see your number.
          </p>

          <label htmlFor="role">I am a</label>
          <select
            id="role"
            style={input}
            value={form.role}
            onChange={e => update('role', e.target.value)}
          >
            <option value="SEEKER">Job Seeker</option>
            <option value="EMPLOYER">Employer</option>
          </select>

          {form.role === 'SEEKER' && (
            <>
              <label htmlFor="skills">Your skills (separated by commas)</label>
              <input
                id="skills"
                style={input}
                placeholder="Excel, Communication, Python"
                value={form.skills}
                onChange={e => update('skills', e.target.value)}
              />
            </>
          )}

          {form.role === 'SEEKER' && (
            <>
              <label htmlFor="linkedin-url">LinkedIn profile URL (optional)</label>
              <input id="linkedin-url" type="url" style={input} value={form.linkedInUrl}
                placeholder="https://www.linkedin.com/in/yourname"
                onChange={e => update('linkedInUrl', e.target.value)} />
              <label style={{display:'flex',alignItems:'flex-start',gap:10,lineHeight:1.5,marginBottom:16}}>
                <input type="checkbox" style={{marginTop:5,flexShrink:0}}
                  checked={form.jobAlertsEnabled}
                  onChange={e => update('jobAlertsEnabled', e.target.checked)} />
                <span>Email me opportunities matching my skills. Optional. I can turn this off in Contact &amp; Alerts.</span>
              </label>
            </>
          )}

          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            style={input}
            required
            minLength={12}
            maxLength={72}
            autoComplete="new-password"
            value={form.password}
            onChange={e => update('password', e.target.value)}
          />

          <label htmlFor="confirmPassword">Confirm password</label>
          <input
            id="confirmPassword"
            type="password"
            style={input}
            required
            autoComplete="new-password"
            value={form.confirmPassword}
            onChange={e => update('confirmPassword', e.target.value)}
          />

          <button
            type="submit"
            disabled={loading}
            style={{
              background: '#0c806c',
              color: 'white',
              padding: 14,
              border: 0,
              borderRadius: 8,
              cursor: loading ? 'wait' : 'pointer',
              width: '100%',
              fontWeight: 'bold',
              opacity: loading ? 0.7 : 1
            }}
          >
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        {message && (
          <p role="status" style={{
            color: success ? '#07664e' : '#b42318',
            marginTop: 18
          }}>
            {message}
          </p>
        )}

        <p style={{ textAlign: 'center', marginTop: 22 }}>
          Already have an account? <Link href="/">Sign in</Link>
        </p>
      </main>
    </div>
  );
}
