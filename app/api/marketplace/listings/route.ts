import { NextRequest, NextResponse } from 'next/server';
import { getMarketplaceSessionUser } from '@/lib/marketplace-auth';
import { createMarketplaceListing } from '@/lib/neon-marketplace-store';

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
    const result = await createMarketplaceListing({
      profileId: typeof body.profileId === 'string' ? body.profileId : '',
      categoryId: typeof body.categoryId === 'string' ? body.categoryId : '',
      kind: body.kind === 'service' ? 'service' : 'product',
      title: typeof body.title === 'string' ? body.title : '',
      description: typeof body.description === 'string' ? body.description : undefined,
      priceFrw: typeof body.priceFrw === 'number' ? body.priceFrw : null,
      priceUnit: typeof body.priceUnit === 'string' ? body.priceUnit : undefined,
      quantity: typeof body.quantity === 'number' ? body.quantity : null,
      stockStatus: typeof body.stockStatus === 'string' ? body.stockStatus : undefined,
      conditionLabel: typeof body.conditionLabel === 'string' ? body.conditionLabel : undefined,
      brand: typeof body.brand === 'string' ? body.brand : undefined,
      locationText: typeof body.locationText === 'string' ? body.locationText : undefined,
      images: Array.isArray(body.images) ? body.images.filter((value): value is string => typeof value === 'string') : [],
    }, user.email);
    return NextResponse.json(result, result.ok ? { status: 201 } : { status: 400 });
  } catch (error) {
    console.error('Marketplace listing create failed', error);
    return NextResponse.json({ error: 'Ntibyashobotse kubika igicuruzwa cyangwa serivisi.' }, { status: 500 });
  }
}
