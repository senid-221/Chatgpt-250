import { NextRequest, NextResponse } from 'next/server';
import { searchMarketplace } from '@/lib/neon-marketplace-store';

export const runtime = 'nodejs';

function configuredIds(value: string | undefined): Set<string> {
  return new Set((value || '').split(',').map((id) => id.trim()).filter(Boolean));
}

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  try {
    const results = await searchMarketplace(params.get('q') || '', {
      district: params.get('district') || undefined,
      sector: params.get('sector') || undefined,
      cell: params.get('cell') || undefined,
      village: params.get('village') || undefined,
      categoryId: params.get('category') || undefined,
      kind: params.get('kind') || undefined,
      limit: Number(params.get('limit') || 20),
    });
    // Apply curated placement only after the existing published/approved filters.
    const featuredListings = configuredIds(process.env.HOZIANA_MARKETPLACE_FEATURED_LISTING_IDS);
    const featuredSellers = configuredIds(process.env.HOZIANA_MARKETPLACE_FEATURED_SELLER_IDS);
    const enriched = results.map((item) => ({
      ...item,
      featured: featuredListings.has(String(item.listingId)),
      sellerFeatured: featuredSellers.has(String(item.owner?.id)),
    })).sort((a, b) => Number(b.featured || b.sellerFeatured) - Number(a.featured || a.sellerFeatured));
    return NextResponse.json({ results: enriched, count: enriched.length }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Marketplace search failed', error);
    return NextResponse.json({ error: 'Ishakisha ntiryabashije kurangira.' }, { status: 503 });
  }
}