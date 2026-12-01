import { NextRequest } from 'next/server';
import { getGoogleSession } from '@/lib/google-auth';
import { extractBearerToken, USER_SESSION_COOKIE_NAME } from '@/lib/auth-crypto';
import { neonGetSubscriberFromSession } from '@/lib/neon-admin-store';\nimport type { AuthenticatedSubscriber } from '@/lib/types';

export type MarketplaceIdentity = {
  email: string;
  name: string;
  provider: 'google' | 'subscriber';
};

export async function getMarketplaceIdentity(request: NextRequest): Promise<MarketplaceIdentity | null> {
  let googleUser: Awaited<ReturnType<typeof getGoogleSession>> = null;
  try { googleUser = await getGoogleSession(); } catch { /* Subscriber sessions remain usable if Google OAuth is not configured. */ }
  if (googleUser?.email) {
    return { email: googleUser.email.trim().toLowerCase(), name: googleUser.name || '', provider: 'google' };
  }

  const token = request.cookies.get(USER_SESSION_COOKIE_NAME)?.value
    || extractBearerToken(request.headers.get('authorization'));
  let subscriber: AuthenticatedSubscriber | null = null;\n  try { subscriber = await neonGetSubscriberFromSession(token); } catch { return null; }\n  if (!subscriber?.email) return null;
  return {
    email: subscriber.email.trim().toLowerCase(),
    name: subscriber.fullName || '',
    provider: 'subscriber',
  };
}
