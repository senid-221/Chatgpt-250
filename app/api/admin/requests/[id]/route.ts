import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
import { extractBearerToken, verifyAdminSessionToken } from '@/lib/auth-crypto';
import { neonDeleteAccessRequest } from '@/lib/neon-admin-store';

export async function DELETE(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const token = extractBearerToken(req.headers.get('authorization'));
  if (!verifyAdminSessionToken(token)) {
    return NextResponse.json({ error: 'Admin authorization required.' }, { status: 401 });
  }
  const { id } = await context.params;
  try {
    const deleted = await neonDeleteAccessRequest(decodeURIComponent(id));
    if (!deleted) return NextResponse.json({ error: 'Request not found.' }, { status: 404 });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error('Admin access-request deletion failed:', error);
    return NextResponse.json({ error: 'Unable to delete access request from Neon database.' }, { status: 500 });
  }
}
