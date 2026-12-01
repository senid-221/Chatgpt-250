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
  const cookieToken = req.cookies.get(USER_SESSION_COOKIE_NAME)?.value;
  const bearerToken = extractBearerToken(req.headers.get('authorization'));
  const [cookieSubscriber, googleUser] = await Promise.all([
    cookieToken ? neonGetSubscriberFromSession(cookieToken) : Promise.resolve(null),
    getGoogleSession(),
  ]);

  // A stale cookie must not mask a valid Bearer token used by API clients.
  const bearerSubscriber = !cookieSubscriber && bearerToken && bearerToken !== cookieToken
    ? await neonGetSubscriberFromSession(bearerToken)
    : null;
  const subscriber = cookieSubscriber ?? bearerSubscriber;

  if (subscriber && googleUser
    && subscriber.email.trim().toLowerCase() !== googleUser.email.trim().toLowerCase()) {
    return null;
  }

  const email = subscriber?.email || googleUser?.email;
  return email ? { email: email.trim().toLowerCase() } : null;
}
