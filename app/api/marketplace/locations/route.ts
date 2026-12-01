import { NextRequest, NextResponse } from 'next/server';
import { neon } from '@neondatabase/serverless';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const level = request.nextUrl.searchParams.get('level') || 'province';
  const parentId = request.nextUrl.searchParams.get('parentId');
  const allowed = ['province', 'district', 'sector', 'cell', 'village'];
  if (!allowed.includes(level)) return NextResponse.json({ error: 'Invalid location level.' }, { status: 400 });
  if (level !== 'province' && !parentId) return NextResponse.json({ locations: [] });
  try {
    const url = (process.env.DATABASE_URL || '').trim();
    if (!url) throw new Error('DATABASE_URL is not configured.');
    const sql = neon(url);
    const rows = level === 'province'
      ? await sql.query('SELECT location_id AS id, name FROM marketplace_locations WHERE level=$1 AND parent_id IS NULL ORDER BY name', [level])
      : await sql.query('SELECT location_id AS id, name FROM marketplace_locations WHERE level=$1 AND parent_id=$2 ORDER BY name', [level, parentId]);
    return NextResponse.json({ locations: rows }, { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } });
  } catch (error) {
    console.error('Marketplace location directory unavailable:', error);
    return NextResponse.json({ error: 'Aho hantu ntihabashije kuboneka. Ongera ugerageze.' }, { status: 503 });
  }
}
