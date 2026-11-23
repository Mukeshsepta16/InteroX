import React, { useEffect, useRef } from 'react';

declare global {
  interface Window { google?: any }
}

const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim();

/** True when a Google client ID is configured (otherwise Google sign-in is hidden). */
export const googleEnabled = !!CLIENT_ID;

/* ── Shared Google Identity Services setup ──────────────────────────────────────
   Google must be initialised only once per page, but the sign-in button and the
   One Tap prompt can both be on screen. They share one callback that always goes
   to the most recently mounted handler. */
interface Handler { onCredential: (credential: string) => void; onError?: (message: string) => void }
let activeHandler: Handler | null = null;
let scriptPromise: Promise<void> | null = null;
let initPromise: Promise<void> | null = null;

const loadGoogleScript = (): Promise<void> => {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.defer = true;
      s.onload = () => resolve();
      s.onerror = () => { scriptPromise = null; reject(new Error('Could not load Google sign-in. Check your connection.')); };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
};

const ensureInit = (): Promise<void> => {
  if (!initPromise) {
    initPromise = loadGoogleScript()
      .then(() => {
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: (resp: { credential?: string }) => {
            if (resp?.credential) activeHandler?.onCredential(resp.credential);
            else activeHandler?.onError?.('Google sign-in was cancelled.');
          },
          cancel_on_tap_outside: true,
          use_fedcm_for_prompt: true,
        });
      })
      .catch((e) => { initPromise = null; throw e; });
  }
  return initPromise;
};

function useRegisterHandler(onCredential: Handler['onCredential'], onError?: Handler['onError']) {
  const latest = useRef({ onCredential, onError });
  latest.current = { onCredential, onError };
  useEffect(() => {
    const h: Handler = {
      onCredential: (c) => latest.current.onCredential(c),
      onError: (m) => latest.current.onError?.(m),
    };
    activeHandler = h;
    return () => { if (activeHandler === h) activeHandler = null; };
  }, []);
}

interface Props {
  onCredential: (credential: string) => void;
  onError?: (message: string) => void;
}

/** The standard "Continue with Google" button. */
export const GoogleSignInButton: React.FC<Props & { text?: 'signin_with' | 'signup_with' | 'continue_with' }> = ({
  onCredential, onError, text = 'continue_with',
}) => {
  const box = useRef<HTMLDivElement>(null);
  useRegisterHandler(onCredential, onError);

  useEffect(() => {
    if (!CLIENT_ID) return;
    let cancelled = false;
    ensureInit()
      .then(() => {
        if (cancelled || !box.current) return;
        const width = Math.min(400, Math.max(200, Math.round(box.current.offsetWidth || 320)));
        window.google.accounts.id.renderButton(box.current, {
          type: 'standard', theme: 'outline', size: 'large', text, shape: 'rectangular', logo_alignment: 'left', width,
        });
      })
      .catch((e: Error) => activeHandler?.onError?.(e.message));
    return () => { cancelled = true; };
  }, [text]);

  if (!CLIENT_ID) return null;
  return <div ref={box} className="w-full flex justify-center min-h-[44px]" />;
};

/**
 * Google One Tap: a small "Continue as <name>" pop-up shown automatically to visitors who are
 * signed in to Google in their browser, so they can sign in with one click and no typing.
 * Renders nothing itself.
 */
export const GoogleOneTap: React.FC<Props> = ({ onCredential, onError }) => {
  useRegisterHandler(onCredential, onError);

  useEffect(() => {
    if (!CLIENT_ID) return;
    let cancelled = false;
    ensureInit()
      .then(() => { if (!cancelled) window.google.accounts.id.prompt(); })
      .catch(() => { /* the normal button / form still works */ });
    return () => {
      cancelled = true;
      window.google?.accounts?.id?.cancel?.();
    };
  }, []);

  return null;
};

export const OrDivider: React.FC = () => (
  <div className="flex items-center gap-3 my-5" aria-hidden>
    <span className="flex-1 h-px bg-black/10" />
    <span className="text-xs uppercase tracking-wider text-[#999]">or</span>
    <span className="flex-1 h-px bg-black/10" />
  </div>
);
