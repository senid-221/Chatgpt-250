import { NextRequest, NextResponse } from 'next/server';
import { recordAccessRequest } from '@/lib/auth-store-server';
import { buildDeveloperPaymentPrompt } from '@/lib/developer-payment';

export async function POST(req: NextRequest) {
  let body: { email?: string; taskSummary?: string };
  try {
    body = (await req.json()) as { email?: string; taskSummary?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const taskSummary = typeof body.taskSummary === 'string' ? body.taskSummary.trim() : '';

  const saved = recordAccessRequest({ email, taskSummary });
  if (!saved.ok) {
    return NextResponse.json({ error: saved.error }, { status: 400 });
  }

  const payment = buildDeveloperPaymentPrompt({
    userText: taskSummary || 'Annual AI Access Request',
    userEmail: saved.request.email,
    stage: 'subscription_required',
  });

  return NextResponse.json({
    request: saved.request,
    whatsappUrl: payment.whatsappUrl,
  });
}
