import { randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { GOOGLE_STATE_COOKIE, googleCookieOptions } from '@/lib/google-auth';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  // NEXTAUTH_URL is preferred, but the active deployment origin is a safe
  // fallback for deployments where that optional URL variable is not scoped.
  const baseUrl = process.env.NEXTAUTH_URL || request.nextUrl.origin;

  if (!clientId) {
    return NextResponse.json(
      { error: 'Google sign-in setup is incomplete: GOOGLE_CLIENT_ID is missing from the active Vercel environment.' },
      { status: 503 },
    );
  }

  const state = randomBytes(32).toString('base64url');
  const callbackUrl = new URL('/api/auth/google/callback', baseUrl).toString();
  const authorizeUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authorizeUrl.searchParams.set('client_id', clientId);
  authorizeUrl.searchParams.set('redirect_uri', callbackUrl);
  authorizeUrl.searchParams.set('response_type', 'code');
  authorizeUrl.searchParams.set('scope', 'openid email profile');
  authorizeUrl.searchParams.set('state', state);
  authorizeUrl.searchParams.set('prompt', 'select_account');

  const response = NextResponse.redirect(authorizeUrl);
  response.cookies.set(GOOGLE_STATE_COOKIE, state, googleCookieOptions(10 * 60));
  return response;
}
