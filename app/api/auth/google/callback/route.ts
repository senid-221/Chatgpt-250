import { NextRequest, NextResponse } from 'next/server';
import {
  createGoogleSession,
  GOOGLE_SESSION_COOKIE,
  GOOGLE_STATE_COOKIE,
  googleCookieOptions,
  type GoogleUser,
} from '@/lib/google-auth';

export const runtime = 'nodejs';

type GoogleTokenResponse = { access_token?: string; error?: string };
type GoogleProfile = { sub?: string; email?: string; email_verified?: boolean; name?: string; picture?: string };

export async function GET(request: NextRequest) {
  const baseUrl = process.env.NEXTAUTH_URL || request.nextUrl.origin;
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const sessionSecret = process.env.NEXTAUTH_SECRET;
  const state = request.nextUrl.searchParams.get('state');
  const code = request.nextUrl.searchParams.get('code');
  const storedState = request.cookies.get(GOOGLE_STATE_COOKIE)?.value;

  const fail = (reason: string) => NextResponse.redirect(new URL(`/?googleAuthError=${encodeURIComponent(reason)}`, baseUrl));
  const missing = [
    !clientId && 'GOOGLE_CLIENT_ID',
    !clientSecret && 'GOOGLE_CLIENT_SECRET',
    !sessionSecret && 'NEXTAUTH_SECRET',
  ].filter(Boolean);
  if (missing.length) return fail(`Google sign-in setup is incomplete. Missing Vercel environment variable(s): ${missing.join(', ')}.`);
  if (!state || !storedState || state !== storedState) return fail('Google sign-in could not verify the request. Please try again.');
  if (!code) return fail('Google sign-in was cancelled or did not return an authorization code.');

  try {
    const redirectUri = new URL('/api/auth/google/callback', baseUrl).toString();
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId!,
        client_secret: clientSecret!,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
      cache: 'no-store',
    });
    const tokens = (await tokenResponse.json()) as GoogleTokenResponse;
    if (!tokenResponse.ok || !tokens.access_token) return fail('Google could not complete sign-in. Check the OAuth client and authorized redirect URI.');

    const profileResponse = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      cache: 'no-store',
    });
    const profile = (await profileResponse.json()) as GoogleProfile;
    if (!profileResponse.ok || !profile.sub || !profile.email || profile.email_verified !== true) {
      return fail('Google account email could not be verified.');
    }

    const user: GoogleUser = {
      id: profile.sub,
      email: profile.email,
      name: profile.name || profile.email,
      picture: profile.picture || null,
    };
    const response = NextResponse.redirect(new URL('/?subscriberSignIn=1', baseUrl));
    response.cookies.set(GOOGLE_SESSION_COOKIE, createGoogleSession(user), googleCookieOptions(60 * 60 * 24 * 14));
    response.cookies.set(GOOGLE_STATE_COOKIE, '', googleCookieOptions(0));
    return response;
  } catch (error) {
    console.error('Google OAuth callback failed:', error);
    return fail('Unable to sign in with Google right now.');
  }
}
