import { NextRequest, NextResponse } from 'next/server';
import {
  ANNUAL_PLAN_LABEL,
  ANNUAL_SUBSCRIPTION_FRW,
  createSubscriber,
  extractBearerToken,
  listAccessRequests,
  listSubscribers,
  verifyAdminSessionToken,
} from '@/lib/auth-store-server';

function requireAdmin(req: NextRequest): boolean {
  const token = extractBearerToken(req.headers.get('authorization'));
  return verifyAdminSessionToken(token);
}

export async function GET(req: NextRequest) {
  if (!requireAdmin(req)) {
    return NextResponse.json({ error: 'Admin authorization required.' }, { status: 401 });
  }

  const subscribers = listSubscribers();
  const accessRequests = listAccessRequests();
  return NextResponse.json({
    subscribers,
    accessRequests,
    plan: {
      label: ANNUAL_PLAN_LABEL,
      amountFrw: ANNUAL_SUBSCRIPTION_FRW,
    },
  });
}

export async function POST(req: NextRequest) {
  if (!requireAdmin(req)) {
    return NextResponse.json({ error: 'Admin authorization required.' }, { status: 401 });
  }

  let body: {
    email?: string;
    fullName?: string;
    userId?: string;
    password?: string;
  };
  try {
    body = (await req.json()) as {
      email?: string;
      fullName?: string;
      userId?: string;
      password?: string;
    };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const created = createSubscriber({
    email: typeof body.email === 'string' ? body.email : '',
    fullName: typeof body.fullName === 'string' ? body.fullName : undefined,
    userId: typeof body.userId === 'string' ? body.userId : undefined,
    password: typeof body.password === 'string' ? body.password : undefined,
  });

  if (!created.ok) {
    return NextResponse.json({ error: created.error }, { status: 400 });
  }

  return NextResponse.json(
    {
      subscriber: created.subscriber,
      plainPassword: created.plainPassword,
    },
    { status: 201 }
  );
}
