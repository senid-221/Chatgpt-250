import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getMarketplaceIdentity } from '@/lib/marketplace-session';

export const runtime = 'nodejs';
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

export async function POST(request: NextRequest) {
  const identity = await getMarketplaceIdentity(request);
  if (!identity) return NextResponse.json({ error: 'Banza winjire kugira ngo wohereze icyangombwa.' }, { status: 401 });
  const cloud = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const key = (process.env.CLOUDINARY_API_KEY || '').trim();
  const secret = (process.env.CLOUDINARY_API_SECRET || '').trim();
  if (!cloud || !key || !secret) return NextResponse.json({ error: 'Ihererekanya ry’inyandiko ntirirashyirwaho kuri server.' }, { status: 503 });

  let form: FormData;
  try { form = await request.formData(); } catch {
    return NextResponse.json({ error: 'Form-data ntiyemewe.' }, { status: 400 });
  }
  const file = form.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: 'Hitamo inyandiko.' }, { status: 400 });
  if (file.size <= 0 || file.size > MAX_BYTES) return NextResponse.json({ error: 'Inyandiko igomba kuba munsi ya 10MB.' }, { status: 413 });
  if (!ALLOWED_TYPES.includes(file.type)) return NextResponse.json({ error: 'Tanga PDF, JPG, PNG cyangwa WEBP gusa.' }, { status: 415 });

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'hoziana-marketplace';
  const signature = createHash('sha1').update('folder=' + folder + '&timestamp=' + timestamp + secret).digest('hex');
  const upload = new FormData();
  upload.set('file', file);
  upload.set('api_key', key);
  upload.set('timestamp', String(timestamp));
  upload.set('folder', folder);
  upload.set('signature', signature);

  try {
    const response = await fetch('https://api.cloudinary.com/v1_1/' + encodeURIComponent(cloud) + '/auto/upload', {
      method: 'POST', body: upload, signal: AbortSignal.timeout(25000),
    });
    const result = await response.json() as { secure_url?: string; public_id?: string };
    if (!response.ok || !result.secure_url) return NextResponse.json({ error: 'Inyandiko ntiyabitswe. Ongera ugerageze.' }, { status: 502 });
    return NextResponse.json({ url: result.secure_url, publicId: result.public_id }, { status: 201 });
  } catch (error) {
    console.error('Marketplace credential upload failed:', error);
    return NextResponse.json({ error: 'Ihererekanya ry’inyandiko ntiryakunze.' }, { status: 502 });
  }
}
