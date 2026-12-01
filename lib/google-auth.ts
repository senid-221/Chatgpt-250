import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

export const GOOGLE_SESSION_COOKIE = 'hoziana_google_session';
export const GOOGLE_STATE_COOKIE = 'hoziana_google_oauth_state';

export type GoogleUser = {
  id: string;
  email: string;
  name: string;
  picture: string | null;
};

type GoogleSession = GoogleUser & { exp: number };

function secret() {
  const value = process.env.NEXTAUTH_SECRET;
  if (!value) throw new Error('NEXTAUTH_SECRET is not configured.');
  return value;
}

function signature(value: string) {
  return createHmac('sha256', secret()).update(value).digest('base64url');
}

export function createGoogleSession(user: GoogleUser) {
  const payload = Buffer.from(JSON.stringify({ ...user, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 14 })).toString('base64url');
  return `${payload}.${signature(payload)}`;
}

export function verifyGoogleSession(token: string): GoogleSession | null {
  const [payload, suppliedSignature] = token.split('.');
  if (!payload || !suppliedSignature) return null;
  const expected = Buffer.from(signature(payload));
  const supplied = Buffer.from(suppliedSignature);
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;
  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as GoogleSession;
    if (!session.id || !session.email || !session.exp || session.exp <= Math.floor(Date.now() / 1000)) return null;
    return session;
  } catch {
    return null;
  }
}

export async function getGoogleSession() {
  const store = await cookies();
  const token = store.get(GOOGLE_SESSION_COOKIE)?.value;
  return token ? verifyGoogleSession(token) : null;
}

export function googleCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge,
  };
}
