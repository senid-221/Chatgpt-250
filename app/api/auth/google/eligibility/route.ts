import { NextResponse } from 'next/server';
import { getGoogleSession } from '@/lib/google-auth';
import { neonCheckSubscriberEmail } from '@/lib/neon-admin-store';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const googleUser = await getGoogleSession();
    if (!googleUser) {
      return NextResponse.json({ eligible: false, error: 'Sign in with Google first.' }, { status: 401 });
    }
    const result = await neonCheckSubscriberEmail(googleUser.email);
    return NextResponse.json({
      eligible: result.eligible,
      email: googleUser.email,
      ...(result.eligible ? {} : { error: result.reason }),
    }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch (error) {
    console.error('Google subscriber eligibility check failed:', error);
    return NextResponse.json({ eligible: false, error: 'Unable to verify this Google account right now.' }, { status: 500 });
  }
}
