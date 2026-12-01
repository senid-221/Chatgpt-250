import { NextResponse } from 'next/server';
import { USER_SESSION_COOKIE_NAME } from '@/lib/auth-crypto';

export async function POST() {
  const response = NextResponse.json({ success: true });
  response.cookies.set(USER_SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
    expires: new Date(0),
  });
  return response;
}
