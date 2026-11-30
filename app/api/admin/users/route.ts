import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
import { extractBearerToken, verifyAdminSessionToken } from '@/lib/auth-store-server';
import { neonCreateSubscriber, neonListAdminData } from '@/lib/neon-admin-store';

function requireAdmin(req: NextRequest): boolean {
  return verifyAdminSessionToken(extractBearerToken(req.headers.get('authorization')));
}

export async function GET(req: NextRequest) {
  if (!requireAdmin(req)) {
    return NextResponse.json({ error: 'Admin authorization required.' }, { status: 401 });
  }
  try {
    return NextResponse.json(await neonListAdminData());
  } catch (error) {
    console.error('Admin dashboard Neon query failed:', error);
    return NextResponse.json({ error: 'Unable to load dashboard data. Check Neon DATABASE_URL and database schema.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!requireAdmin(req)) {
    return NextResponse.json({ error: 'Admin authorization required.' }, { status: 401 });
  }
  let body: { email?: string; fullName?: string; userId?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }
  try {
    const created = await neonCreateSubscriber({
      email: typeof body.email === 'string' ? body.email : '',
      fullName: typeof body.fullName === 'string' ? body.fullName : undefined,
      userId: typeof body.userId === 'string' ? body.userId : undefined,
      password: typeof body.password === 'string' ? body.password : undefined,
    });
    if (!created.ok) return NextResponse.json({ error: created.error }, { status: 400 });
    return NextResponse.json({ subscriber: created.subscriber, plainPassword: created.plainPassword }, { status: 201 });
  } catch (error) {
    console.error('Admin subscriber creation failed:', error);
    return NextResponse.json({ error: 'Unable to create subscriber in Neon database.' }, { status: 500 });
  }
}
