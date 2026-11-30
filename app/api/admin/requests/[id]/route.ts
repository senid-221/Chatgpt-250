import { NextRequest, NextResponse } from 'next/server';
import {
  deleteAccessRequest,
  extractBearerToken,
  verifyAdminSessionToken,
} from '@/lib/auth-store-server';

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const token = extractBearerToken(req.headers.get('authorization'));
  if (!verifyAdminSessionToken(token)) {
    return NextResponse.json({ error: 'Admin authorization required.' }, { status: 401 });
  }

  const { id } = await context.params;
  const deleted = deleteAccessRequest(decodeURIComponent(id));
  if (!deleted) {
    return NextResponse.json({ error: 'Request not found.' }, { status: 404 });
  }
  return NextResponse.json({ deleted: true });
}
