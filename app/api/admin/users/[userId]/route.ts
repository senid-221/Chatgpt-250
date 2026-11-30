import { NextRequest, NextResponse } from 'next/server';
import {
  deleteSubscriber,
  extractBearerToken,
  updateSubscriber,
  verifyAdminSessionToken,
} from '@/lib/auth-store-server';

function requireAdmin(req: NextRequest): boolean {
  const token = extractBearerToken(req.headers.get('authorization'));
  return verifyAdminSessionToken(token);
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  if (!requireAdmin(req)) {
    return NextResponse.json({ error: 'Admin authorization required.' }, { status: 401 });
  }

  const { userId } = await context.params;
  let body: {
    status?: 'active' | 'revoked';
    extendOneYear?: boolean;
    resetPassword?: boolean;
    newPassword?: string;
  };
  try {
    body = (await req.json()) as {
      status?: 'active' | 'revoked';
      extendOneYear?: boolean;
      resetPassword?: boolean;
      newPassword?: string;
    };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const res = updateSubscriber(decodeURIComponent(userId), {
    status: body.status,
    extendOneYear: Boolean(body.extendOneYear),
    resetPassword: Boolean(body.resetPassword),
    newPassword: typeof body.newPassword === 'string' ? body.newPassword : undefined,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: 400 });
  }

  return NextResponse.json({
    subscriber: res.subscriber,
    ...(res.newPlainPassword ? { newPlainPassword: res.newPlainPassword } : {}),
  });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  if (!requireAdmin(req)) {
    return NextResponse.json({ error: 'Admin authorization required.' }, { status: 401 });
  }

  const { userId } = await context.params;
  const deleted = deleteSubscriber(decodeURIComponent(userId));
  if (!deleted) {
    return NextResponse.json({ error: 'Subscriber not found.' }, { status: 404 });
  }
  return NextResponse.json({ deleted: true });
}
