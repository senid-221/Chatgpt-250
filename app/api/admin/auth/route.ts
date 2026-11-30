import { NextRequest, NextResponse } from 'next/server';
import {
  createAdminSessionToken,
  extractBearerToken,
  verifyAdminPasscode,
  verifyAdminSessionToken,
} from '@/lib/auth-store-server';

export const runtime = 'nodejs';

function isAdminConfigured(): boolean {
  return Boolean((process.env.ADMIN_PASSCODE || '').trim());
}

export async function GET(req: NextRequest) {
  const token = extractBearerToken(req.headers.get('authorization'));
  return NextResponse.json({
    configured: isAdminConfigured(),
    source: isAdminConfigured() ? 'env' : 'unconfigured',
    authenticated: verifyAdminSessionToken(token),
  });
}

export async function POST(req: NextRequest) {
  let body: { action?: 'bootstrap' | 'login'; password?: string };
  try {
    body = (await req.json()) as { action?: 'bootstrap' | 'login'; password?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (body.action === 'bootstrap') {
    return NextResponse.json(
      { error: 'Admin bootstrap is disabled. Configure ADMIN_PASSCODE in Vercel Environment Variables.' },
      { status: 503 }
    );
  }

  if (!isAdminConfigured()) {
    return NextResponse.json(
      { error: 'ADMIN_PASSCODE is not configured in the server environment.' },
      { status: 503 }
    );
  }

  const password = typeof body.password === 'string' ? body.password : '';
  if (!verifyAdminPasscode(password)) {
    return NextResponse.json({ error: 'Invalid admin password.' }, { status: 401 });
  }

  return NextResponse.json({ token: createAdminSessionToken(), configured: true });
}
