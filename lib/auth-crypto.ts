import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const ANNUAL_SUBSCRIPTION_FRW = 50000;
export const ANNUAL_PLAN_LABEL = '50,000 FRW / annually';
export const USER_SESSION_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;
export const USER_SESSION_COOKIE_NAME = 'hoziana_subscriber_session';
const USER_SESSION_TTL_MS = USER_SESSION_MAX_AGE_SECONDS * 1000;
const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

declare global {
  var __authSessionEphemeralSecret: string | undefined;
}

function getSessionSecret(): string {
  const configured =
    (process.env.AUTH_SESSION_SECRET || '').trim() ||
    (process.env.PAYMENT_GATE_SECRET || '').trim();
  if (configured) return configured;

  const adminPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  if (adminPasscode) {
    return createHash('sha256')
      .update('hoziana:admin-session:v1:')
      .update(adminPasscode)
      .digest('hex');
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'Configure AUTH_SESSION_SECRET in production, or set ADMIN_PASSCODE to enable sessions.'
    );
  }

  if (!globalThis.__authSessionEphemeralSecret) {
    globalThis.__authSessionEphemeralSecret = randomBytes(32).toString('hex');
  }
  return globalThis.__authSessionEphemeralSecret;
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    return derived.length === expected.length && timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const digestA = createHash('sha256').update(a).digest();
  const digestB = createHash('sha256').update(b).digest();
  return timingSafeEqual(digestA, digestB);
}

function signSessionToken(payload: Record<string, unknown>): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySignedTokenPayload(token: unknown, now = Date.now()): Record<string, unknown> | null {
  if (typeof token !== 'string') return null;
  const trimmed = token.trim();
  const dotIdx = trimmed.indexOf('.');
  if (dotIdx <= 0 || dotIdx === trimmed.length - 1) return null;

  const encoded = trimmed.slice(0, dotIdx);
  const sig = trimmed.slice(dotIdx + 1);
  const expectedSig = createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as Record<string, unknown>;
    if (typeof parsed.exp !== 'number' || now > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function extractBearerToken(authHeader: string | null): string | null {
  if (!authHeader) return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

export function createAdminSessionToken(now = Date.now()): string {
  return signSessionToken({
    role: 'admin',
    exp: now + ADMIN_SESSION_TTL_MS,
    n: randomBytes(8).toString('hex'),
  });
}

export function verifyAdminSessionToken(token: unknown, now = Date.now()): boolean {
  const payload = verifySignedTokenPayload(token, now);
  return Boolean(payload && payload.role === 'admin');
}

export function createUserSessionToken(userId: string, now = Date.now()): string {
  return signSessionToken({ role: 'user', sub: userId, exp: now + USER_SESSION_TTL_MS });
}

export function verifyUserSessionIdentity(token: unknown, now = Date.now()): string | null {
  const payload = verifySignedTokenPayload(token, now);
  return payload && payload.role === 'user' && typeof payload.sub === 'string'
    ? payload.sub
    : null;
}

export function isValidEmail(email: string): boolean {
  const trimmed = (email || '').trim();
  return trimmed.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function generateUserId(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i++) suffix += alphabet[bytes[i] % alphabet.length];
  return `USR-${suffix}`;
}

export function generateStrongPassword(length = 10): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$';
  const bytes = randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

export function verifyAdminPasscode(passcode: string): boolean {
  const configured = (process.env.ADMIN_PASSCODE || '').trim();
  const candidate = (passcode || '').trim();
  if (!configured || !candidate) return false;
  return timingSafeCompareStrings(candidate, configured);
}
