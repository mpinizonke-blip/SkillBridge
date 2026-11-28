import { useEffect, useRef, useState } from 'react';
import Script from 'next/script';

type GoogleCredentialResponse = { credential?: string };
type GoogleAccounts = {
  id: {
    initialize(options: { client_id: string; callback: (response: GoogleCredentialResponse) => void; auto_select?: boolean }): void;
    renderButton(parent: HTMLElement, options: { theme: string; size: string; text: string; width: number }): void;
  };
};

declare global {
  interface Window { google?: { accounts: GoogleAccounts } }
}

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';

export default function GoogleIdentityButton({ onCredential }: { onCredential: (credential: string) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onCredentialRef = useRef(onCredential);
  const [scriptReady, setScriptReady] = useState(false);
  const [failed, setFailed] = useState(false);
  onCredentialRef.current = onCredential;

  useEffect(() => {
    if (!scriptReady || !GOOGLE_CLIENT_ID || !containerRef.current || !window.google?.accounts?.id) return;
    const container = containerRef.current;
    const google = window.google;
    container.replaceChildren();
    google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      auto_select: false,
      callback: response => {
        if (typeof response.credential === 'string') onCredentialRef.current(response.credential);
      }
    });
    google.accounts.id.renderButton(container, {
      theme: 'outline', size: 'large', text: 'continue_with',
      width: Math.max(180, Math.min(320, container.clientWidth || 280))
    });
    return () => container.replaceChildren();
  }, [scriptReady]);

  if (!GOOGLE_CLIENT_ID) {
    return <p style={{ fontSize: 13, color: '#52647a' }}>Google sign-in will appear after a Google Client ID is configured.</p>;
  }

  return (
    <div style={{ width: '100%', maxWidth: 340, minWidth: 0, margin: '8px 0 14px' }}>
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onReady={() => setScriptReady(true)}
        onError={() => setFailed(true)}
      />
      <div ref={containerRef} style={{ minHeight: 44, maxWidth: '100%' }} aria-label="Continue with Google" />
      {failed && <p role="alert" style={{ color: '#b91c1c', fontSize: 13 }}>Google sign-in could not load. Check your internet connection.</p>}
    </div>
  );
}
