import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
import { extractBearerToken, USER_SESSION_COOKIE_NAME } from '@/lib/auth-crypto';
import { neonGetSubscriberFromSession } from '@/lib/neon-admin-store';

export async function GET(req: NextRequest) {
  const token = req.cookies.get(USER_SESSION_COOKIE_NAME)?.value
    || extractBearerToken(req.headers.get('authorization'));
  try {
    const user = await neonGetSubscriberFromSession(token);
    if (!user) return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
    return NextResponse.json({ authenticated: true, user, token });
  } catch (error) {
    console.error('Subscriber Neon session check failed:', error);
    return NextResponse.json({ authenticated: false, user: null, error: 'Unable to verify session.' }, { status: 500 });
  }
}
