import { NextRequest, NextResponse } from 'next/server';
import { createMarketplaceListing } from '@/lib/neon-marketplace-store';
import { getMarketplaceIdentity } from '@/lib/marketplace-session';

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
    const result = await createMarketplaceListing({
      profileId: String(body.profileId || ''),
      categoryId: String(body.categoryId || ''),
      kind: body.kind === 'service' ? 'service' : 'product',
      title: String(body.title || ''),
      description: typeof body.description === 'string' ? body.description : undefined,
      priceFrw: typeof body.priceFrw === 'number' ? body.priceFrw : null,
      priceUnit: typeof body.priceUnit === 'string' ? body.priceUnit : undefined,
      quantity: typeof body.quantity === 'number' ? body.quantity : null,
      stockStatus: typeof body.stockStatus === 'string' ? body.stockStatus : undefined,
      conditionLabel: typeof body.conditionLabel === 'string' ? body.conditionLabel : undefined,
      brand: typeof body.brand === 'string' ? body.brand : undefined,
      locationText: typeof body.locationText === 'string' ? body.locationText : undefined,
      images: Array.isArray(body.images) ? body.images.filter((value): value is string => typeof value === 'string') : [],
    }, identity.email);
    return NextResponse.json(result, result.ok ? { status: 201 } : { status: 400 });
  } catch (error) {
    console.error('Marketplace listing create failed:', error);
    return NextResponse.json({ error: 'Ntibyashobotse kubika igicuruzwa cyangwa serivisi.' }, { status: 500 });
  }
}
