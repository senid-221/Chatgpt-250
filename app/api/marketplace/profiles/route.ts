import { NextRequest, NextResponse } from 'next/server';
import { getMarketplaceSessionUser } from '@/lib/marketplace-auth';
import { createMarketplaceProfile } from '@/lib/neon-marketplace-store';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const user = await getMarketplaceSessionUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Banza winjire ukoresheje Google cyangwa User ID na Password.' }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'JSON request ntiyemewe.' }, { status: 400 });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Amakuru yoherejwe ntiyemewe.' }, { status: 400 });
  }

  try {
    const result = await createMarketplaceProfile(body as never, user.email);
    return NextResponse.json(result, result.ok ? { status: 201 } : { status: 400 });
  } catch (error) {
    console.error('Marketplace profile registration failed', error);
    return NextResponse.json({ error: 'Kwiyandikisha byanze. Ongera ugerageze nyuma.' }, { status: 500 });
  }
}
