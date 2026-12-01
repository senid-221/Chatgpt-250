import { NextResponse } from 'next/server';
import { GOOGLE_SESSION_COOKIE, googleCookieOptions } from '@/lib/google-auth';

export const runtime = 'nodejs';

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(GOOGLE_SESSION_COOKIE, '', googleCookieOptions(0));
  return response;
}
