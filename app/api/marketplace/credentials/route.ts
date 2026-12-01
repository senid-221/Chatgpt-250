import { NextRequest, NextResponse } from 'next/server';
import { getMarketplaceIdentity } from '@/lib/marketplace-session';
import { submitMarketplaceCredential } from '@/lib/neon-marketplace-store';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const identity = await getMarketplaceIdentity(request);
  if (!identity) return NextResponse.json({ error: 'Banza winjire ukoresheje Google cyangwa User ID na Password.' }, { status: 401 });
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: 'JSON request ntiyemewe.' }, { status: 400 });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Amakuru yoherejwe ntiyemewe.' }, { status: 400 });
  }
  try {
    const result = await submitMarketplaceCredential({
      profileId: String(body.profileId || ''),
      type: String(body.type || ''),
      issuer: typeof body.issuer === 'string' ? body.issuer : undefined,
      number: typeof body.number === 'string' ? body.number : undefined,
      documentUrl: String(body.documentUrl || ''),
    }, identity.email);
    return NextResponse.json(result, result.ok ? { status: 201 } : { status: 400 });
  } catch (error) {
    console.error('Marketplace credential submission failed:', error);
    return NextResponse.json({ error: 'Icyangombwa nticyabashije koherezwa.' }, { status: 500 });
  }
}
