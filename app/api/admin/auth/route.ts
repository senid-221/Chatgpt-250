import { NextRequest, NextResponse } from 'next/server';
import {
  bootstrapAdminPasscode,
  createAdminSessionToken,
  extractBearerToken,
  getAdminAuthStatus,
  verifyAdminPasscode,
  verifyAdminSessionToken,
} from '@/lib/auth-store-server';

export async function GET(req: NextRequest) {
  const status = getAdminAuthStatus();
  const token = extractBearerToken(req.headers.get('authorization'));
  const authenticated = verifyAdminSessionToken(token);
  return NextResponse.json({
    configured: status.configured,
    source: status.source,
    authenticated,
  });
}

export async function POST(req: NextRequest) {
  let body: { action?: 'bootstrap' | 'login'; password?: string };
  try {
    body = (await req.json()) as { action?: 'bootstrap' | 'login'; password?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const password = typeof body.password === 'string' ? body.password : '';

  if (body.action === 'bootstrap') {
    if (process.env.NODE_ENV === 'production') {
      return NextResponse.json(
        { error: 'Admin bootstrap is disabled in production. Configure ADMIN_PASSCODE on the server.' },
        { status: 503 }
      );
    }
    const res = bootstrapAdminPasscode(password);
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return NextResponse.json({ token: createAdminSessionToken(), configured: true });
  }

  const status = getAdminAuthStatus();
  if (!status.configured) {
    return NextResponse.json(
      { error: 'Admin password has not been configured yet.' },
      { status: 400 }
    );
  }

  if (!verifyAdminPasscode(password)) {
    return NextResponse.json({ error: 'Invalid admin password.' }, { status: 401 });
  }

  return NextResponse.json({ token: createAdminSessionToken(), configured: true });
}
