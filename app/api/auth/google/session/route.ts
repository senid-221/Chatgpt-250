import { NextResponse } from 'next/server';
import { getGoogleSession } from '@/lib/google-auth';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const user = await getGoogleSession();
    return NextResponse.json({ user: user ? { id: user.id, email: user.email, name: user.name, picture: user.picture } : null }, {
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    });
  } catch (error) {
    console.error('Google session lookup failed:', error);
    return NextResponse.json({ user: null }, { status: 500 });
  }
}
