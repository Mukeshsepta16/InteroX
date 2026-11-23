import crypto from 'crypto';
import { config } from '../config';

/**
 * Verifies a Google Sign-In ID token (the "credential" from Google Identity Services)
 * without any extra dependency: RS256 signature against Google's published keys,
 * then issuer, audience (our client ID), expiry and verified e-mail.
 */
const JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
let keyCache: { keys: any[]; expires: number } | null = null;

async function getKeys(force = false): Promise<any[]> {
  if (!force && keyCache && keyCache.expires > Date.now()) return keyCache.keys;
  const res = await fetch(JWKS_URL);
  if (!res.ok) throw new Error('Could not fetch Google signing keys');
  const data: any = await res.json();
  const m = /max-age=(\d+)/.exec(res.headers.get('cache-control') || '');
  const ttlMs = Math.min((m ? Number(m[1]) : 3600) * 1000, 24 * 3600_000);
  keyCache = { keys: data.keys || [], expires: Date.now() + ttlMs };
  return keyCache.keys;
}

const decode = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));

export interface GoogleProfile {
  sub: string;
  email: string;
  name: string;
  picture?: string;
}

export class GoogleAuthError extends Error {}

export async function verifyGoogleIdToken(idToken: string): Promise<GoogleProfile> {
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3) throw new GoogleAuthError('Malformed Google token');

  let header: any;
  let payload: any;
  try {
    header = decode(parts[0]);
    payload = decode(parts[1]);
  } catch {
    throw new GoogleAuthError('Malformed Google token');
  }
  if (header.alg !== 'RS256' || !header.kid) throw new GoogleAuthError('Unsupported Google token');

  let jwk = (await getKeys()).find((k) => k.kid === header.kid);
  if (!jwk) jwk = (await getKeys(true)).find((k) => k.kid === header.kid); // keys rotate
  if (!jwk) throw new GoogleAuthError('Unknown Google signing key');

  const valid = crypto.verify(
    'RSA-SHA256',
    Buffer.from(`${parts[0]}.${parts[1]}`),
    crypto.createPublicKey({ key: jwk, format: 'jwk' } as any),
    Buffer.from(parts[2], 'base64url')
  );
  if (!valid) throw new GoogleAuthError('Invalid Google token signature');

  if (payload.iss !== 'accounts.google.com' && payload.iss !== 'https://accounts.google.com') {
    throw new GoogleAuthError('Invalid token issuer');
  }
  if (payload.aud !== config.googleClientId) throw new GoogleAuthError('Token was not issued for this app');
  if (!payload.exp || payload.exp * 1000 < Date.now()) throw new GoogleAuthError('Google token has expired');
  if (!payload.sub || !payload.email) throw new GoogleAuthError('Google token is missing account details');
  if (payload.email_verified !== true && payload.email_verified !== 'true') {
    throw new GoogleAuthError('Your Google email address is not verified');
  }

  return {
    sub: String(payload.sub),
    email: String(payload.email).toLowerCase().trim(),
    name: String(payload.name || '').trim() || String(payload.email).split('@')[0],
    picture: payload.picture,
  };
}
