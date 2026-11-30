import { NextRequest, NextResponse } from 'next/server';
import { authenticateSubscriber } from '@/lib/auth-store-server';

export async function POST(req: NextRequest) {
  let body: { userId?: string; password?: string };
  try {
    body = (await req.json()) as { userId?: string; password?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const result = authenticateSubscriber({
    userId: typeof body.userId === 'string' ? body.userId : '',
    password: typeof body.password === 'string' ? body.password : '',
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 401 });
  }

  return NextResponse.json({
    token: result.token,
    user: result.subscriber,
  });
}
