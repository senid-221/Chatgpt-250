import { NextRequest, NextResponse } from 'next/server';
import { getMarketplaceSessionUser } from '@/lib/marketplace-auth';
import { submitMarketplaceCredential } from '@/lib/neon-marketplace-store';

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
    const result = await submitMarketplaceCredential({
      profileId: typeof body.profileId === 'string' ? body.profileId : '',
      type: typeof body.type === 'string' ? body.type : '',
      issuer: typeof body.issuer === 'string' ? body.issuer : undefined,
      number: typeof body.number === 'string' ? body.number : undefined,
      documentUrl: typeof body.documentUrl === 'string' ? body.documentUrl : '',
    }, user.email);
    return NextResponse.json(result, result.ok ? { status: 201 } : { status: 400 });
  } catch (error) {
    console.error('Marketplace credential submission failed', error);
    return NextResponse.json({ error: 'Icyangombwa nticyabashije koherezwa.' }, { status: 500 });
  }
}
