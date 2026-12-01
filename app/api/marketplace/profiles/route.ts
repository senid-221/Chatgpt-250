import { NextRequest, NextResponse } from 'next/server';
import { createMarketplaceProfile, getMarketplaceSellerDashboard } from '@/lib/neon-marketplace-store';
import { getMarketplaceIdentity } from '@/lib/marketplace-session';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const identity = await getMarketplaceIdentity(request);
  if (!identity) return NextResponse.json({ error: 'Banza winjire ukoresheje Google cyangwa User ID na Password.' }, { status: 401 });
  try {
    const dashboard = await getMarketplaceSellerDashboard(identity.email);
    return NextResponse.json({ authenticated: true, identity: { email: identity.email, name: identity.name, provider: identity.provider }, ...dashboard }, {
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    });
  } catch (error) {
    console.error('Marketplace seller dashboard load failed:', error);
    return NextResponse.json({ error: 'Ntibyashobotse kubona amakuru y’ubucuruzi.' }, { status: 503 });
  }
}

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
    const result = await createMarketplaceProfile({
      categoryId: String(body.categoryId || ''),
      displayName: String(body.displayName || ''),
      businessName: typeof body.businessName === 'string' ? body.businessName : '',
      description: typeof body.description === 'string' ? body.description : '',
      phone: String(body.phone || ''),
      whatsapp: String(body.whatsapp || ''),
      province: typeof body.province === 'string' ? body.province : '',
      district: typeof body.district === 'string' ? body.district : '',
      sector: typeof body.sector === 'string' ? body.sector : '',
      cell: typeof body.cell === 'string' ? body.cell : '',
      village: typeof body.village === 'string' ? body.village : '',
      provinceLocationId: typeof body.provinceLocationId === 'string' ? body.provinceLocationId : '',
      districtLocationId: typeof body.districtLocationId === 'string' ? body.districtLocationId : '',
      sectorLocationId: typeof body.sectorLocationId === 'string' ? body.sectorLocationId : '',
      cellLocationId: typeof body.cellLocationId === 'string' ? body.cellLocationId : '',
      villageLocationId: typeof body.villageLocationId === 'string' ? body.villageLocationId : '',
      profilePhotoUrl: typeof body.profilePhotoUrl === 'string' ? body.profilePhotoUrl : '',
    }, identity.email);
    return NextResponse.json(result, result.ok ? { status: result.existing ? 200 : 201 } : { status: 400 });
  } catch (error) {
    console.error('Marketplace profile registration failed:', error);
    return NextResponse.json({ error: 'Kwiyandikisha byanze. Ongera ugerageze nyuma.' }, { status: 500 });
  }
}
