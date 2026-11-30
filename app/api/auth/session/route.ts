import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyUserSessionToken } from '@/lib/auth-store-server';

export async function GET(req: NextRequest) {
  const token = extractBearerToken(req.headers.get('authorization'));
  const user = verifyUserSessionToken(token);
  if (!user) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
  }
  return NextResponse.json({ authenticated: true, user });
}
