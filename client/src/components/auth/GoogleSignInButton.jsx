import { useEffect, useRef, useState } from 'react';
import { Spinner } from '../ui';
import styles from './GoogleSignInButton.module.css';

const GIS_SRC = 'https://accounts.google.com/gsi/client';
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

let gisPromise;
function loadGoogleIdentity() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gisPromise) {
    gisPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = GIS_SRC;
      script.async = true;
      script.defer = true;
      script.onload = resolve;
      script.onerror = () => {
        gisPromise = null;
        reject(new Error('Could not load Google sign-in. Check your connection.'));
      };
      document.head.appendChild(script);
    });
  }
  return gisPromise;
}

/**
 * Official "Continue with Google" button (Google Identity Services).
 * Calls onCredential(idToken) when the user picks an account.
 */
export default function GoogleSignInButton({ onCredential, onError, busy = false }) {
  const containerRef = useRef(null);
  const callbackRef = useRef(onCredential);
  callbackRef.current = onCredential;
  const [status, setStatus] = useState(CLIENT_ID ? 'loading' : 'missing-config');

  useEffect(() => {
    if (!CLIENT_ID) return undefined;
    let cancelled = false;
    loadGoogleIdentity()
      .then(() => {
        if (cancelled || !containerRef.current) return;
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: (response) => callbackRef.current?.(response.credential),
          ux_mode: 'popup',
          cancel_on_tap_outside: true,
        });
        const width = Math.min(containerRef.current.offsetWidth || 320, 400);
        window.google.accounts.id.renderButton(containerRef.current, {
          type: 'standard',
          theme: 'filled_blue',
          size: 'large',
          text: 'continue_with',
          shape: 'pill',
          logo_alignment: 'left',
          width,
        });
        setStatus('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        setStatus('error');
        onError?.(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [onError]);

  if (status === 'missing-config') {
    return (
      <p className={styles.note} role="alert">
        Google sign-in is not configured. Set <code>VITE_GOOGLE_CLIENT_ID</code> in{' '}
        <code>.env</code>.
      </p>
    );
  }

  return (
    <div className={styles.wrap} aria-busy={busy}>
      <div ref={containerRef} className={`${styles.button} ${busy ? styles.hidden : ''}`} />
      {(status === 'loading' || busy) && (
        <div className={styles.overlay}>
          <Spinner size="sm" inline label={busy ? 'Signing you in…' : 'Loading Google sign-in…'} />
        </div>
      )}
      {status === 'error' && (
        <p className={styles.note} role="alert">
          Google sign-in could not load. Refresh the page to try again.
        </p>
      )}
    </div>
  );
}
