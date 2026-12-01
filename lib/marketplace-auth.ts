import type { NextRequest } from 'next/server';
import { extractBearerToken, USER_SESSION_COOKIE_NAME } from '@/lib/auth-crypto';
import { getGoogleSession } from '@/lib/google-auth';
import { neonGetSubscriberFromSession } from '@/lib/neon-admin-store';

/**
 * Resolves the Marketplace account from either the verified Google session
 * or the linked Hoziana subscriber session. If both exist, their emails
 * must match so a stale Google login cannot be combined with another account.
 */
export async function getMarketplaceSessionUser(req: NextRequest): Promise<{ email: string } | null> {
  const token = req.cookies.get(USER_SESSION_COOKIE_NAME)?.value
    || extractBearerToken(req.headers.get('authorization'));
  const [subscriber, googleUser] = await Promise.all([
    neonGetSubscriberFromSession(token),
    getGoogleSession(),
  ]);

  if (subscriber && googleUser
    && subscriber.email.trim().toLowerCase() !== googleUser.email.trim().toLowerCase()) {
    return null;
  }

  const email = subscriber?.email || googleUser?.email;
  return email ? { email: email.trim().toLowerCase() } : null;
}
