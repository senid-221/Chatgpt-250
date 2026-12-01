import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
import { USER_SESSION_COOKIE_NAME, USER_SESSION_MAX_AGE_SECONDS } from '@/lib/auth-crypto';
import { neonAuthenticateSubscriber } from '@/lib/neon-admin-store';
import { getGoogleSession } from '@/lib/google-auth';

export async function POST(req: NextRequest) {
  let body: { userId?: string; password?: string };
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }
  try {
    const googleUser = await getGoogleSession();
    if (!googleUser) {
      return NextResponse.json({ error: 'Sign in with Google first, then enter your User ID and password.' }, { status: 401 });
    }
    const result = await neonAuthenticateSubscriber({
      userId: typeof body.userId === 'string' ? body.userId : '',
      password: typeof body.password === 'string' ? body.password : '',
      googleEmail: googleUser.email,
    });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 401 });

    const response = NextResponse.json({ token: result.token, user: result.subscriber });
    response.cookies.set(USER_SESSION_COOKIE_NAME, result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: USER_SESSION_MAX_AGE_SECONDS,
    });
    return response;
  } catch (error) {
    console.error('Subscriber Neon login failed:', error);
    return NextResponse.json({ error: 'Unable to sign in. Please try again later.' }, { status: 500 });
  }
}
