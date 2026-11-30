import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
import { extractBearerToken, verifyAdminSessionToken } from '@/lib/auth-crypto';
import { neonDeleteSubscriber, neonUpdateSubscriber } from '@/lib/neon-admin-store';

function requireAdmin(req: NextRequest): boolean {
  return verifyAdminSessionToken(extractBearerToken(req.headers.get('authorization')));
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ userId: string }> }) {
  if (!requireAdmin(req)) return NextResponse.json({ error: 'Admin authorization required.' }, { status: 401 });
  const { userId } = await context.params;
  let body: { status?: 'active' | 'revoked'; extendOneYear?: boolean; resetPassword?: boolean; newPassword?: string };
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }
  try {
    const result = await neonUpdateSubscriber(decodeURIComponent(userId), {
      status: body.status,
      extendOneYear: Boolean(body.extendOneYear),
      resetPassword: Boolean(body.resetPassword),
      newPassword: typeof body.newPassword === 'string' ? body.newPassword : undefined,
    });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ subscriber: result.subscriber, ...(result.newPlainPassword ? { newPlainPassword: result.newPlainPassword } : {}) });
  } catch (error) {
    console.error('Admin subscriber update failed:', error);
    return NextResponse.json({ error: 'Unable to update subscriber in Neon database.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, context: { params: Promise<{ userId: string }> }) {
  if (!requireAdmin(req)) return NextResponse.json({ error: 'Admin authorization required.' }, { status: 401 });
  const { userId } = await context.params;
  try {
    const deleted = await neonDeleteSubscriber(decodeURIComponent(userId));
    if (!deleted) return NextResponse.json({ error: 'Subscriber not found.' }, { status: 404 });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error('Admin subscriber deletion failed:', error);
    return NextResponse.json({ error: 'Unable to delete subscriber from Neon database.' }, { status: 500 });
  }
}
