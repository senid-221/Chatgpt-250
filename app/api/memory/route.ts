import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken } from '@/lib/auth-crypto';
import { neonGetSubscriberFromSession } from '@/lib/neon-admin-store';
import { getHozianaMemory, saveHozianaMemory } from '@/lib/hoziana-memory-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function currentSubscriber(req: NextRequest) {
  const token = req.cookies.get('hoziana_subscriber_session')?.value ||
    extractBearerToken(req.headers.get('authorization'));
  return neonGetSubscriberFromSession(token);
}

export async function GET(req: NextRequest) {
  try {
    const subscriber = await currentSubscriber(req);
    if (!subscriber) return NextResponse.json({ error: 'Subscriber authentication required.' }, { status: 401 });
    const projectId = req.nextUrl.searchParams.get('projectId') || undefined;
    const conversationId = req.nextUrl.searchParams.get('conversationId') || undefined;
    const memory = await getHozianaMemory(subscriber.userId, projectId, conversationId);
    return NextResponse.json({ memory }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Hoziana memory read failed:', error);
    return NextResponse.json({ error: 'Unable to load saved Hoziana memory.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const subscriber = await currentSubscriber(req);
    if (!subscriber) return NextResponse.json({ error: 'Subscriber authentication required.' }, { status: 401 });
    const input = await req.json() as Record<string, unknown>;
    const result = await saveHozianaMemory(subscriber.userId, input);
    return NextResponse.json(result, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to save memory.';
    const status = /required|unsupported/i.test(message) ? 400 : 500;
    console.error('Hoziana memory save failed:', error);
    return NextResponse.json({ error: status === 400 ? message : 'Unable to save Hoziana memory.' }, { status });
  }
}
