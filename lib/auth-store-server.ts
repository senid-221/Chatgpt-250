import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { AuthenticatedSubscriber } from './types';

export const ANNUAL_SUBSCRIPTION_FRW = 50000;
export const ANNUAL_PLAN_LABEL = '50,000 FRW / annually';
const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;
const USER_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export interface AccessRequestRecord {
  id: string;
  email: string;
  taskSummary: string;
  status: 'pending' | 'provisioned';
  createdAt: number;
}

interface SubscriberRow {
  user_id: string;
  email: string;
  full_name: string;
  password_hash: string;
  plan_label: string;
  amount_frw: number;
  status: string;
  created_at: number;
  expires_at: number;
  last_login_at: number | null;
}

declare global {
  var __authSessionEphemeralSecret: string | undefined;
  var __authStoreDbCache: Map<string, DatabaseSync> | undefined;
}

function getSessionSecret(): string {
  const configured =
    (process.env.AUTH_SESSION_SECRET || '').trim() ||
    (process.env.PAYMENT_GATE_SECRET || '').trim();
  if (configured) return configured;

  // ADMIN_PASSCODE is already a deployment-managed secret. Derive a
  // domain-separated signing key from it so admin login still works when
  // AUTH_SESSION_SECRET has not yet been added to the hosting environment.
  const adminPasscode = getConfiguredEnvAdminPasscode();
  if (adminPasscode) {
    return createHash('sha256')
      .update('hoziana:admin-session:v1:')
      .update(adminPasscode)
      .digest('hex');
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'Configure AUTH_SESSION_SECRET in production, or set ADMIN_PASSCODE to enable admin sessions.'
    );
  }

  if (!globalThis.__authSessionEphemeralSecret) {
    globalThis.__authSessionEphemeralSecret = randomBytes(32).toString('hex');
  }
  return globalThis.__authSessionEphemeralSecret;
}

function getConfiguredEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function resolveDefaultDbPath(): string {
  const override = (process.env.AUTH_DB_PATH || '').trim();
  if (override) return override;
  return path.join(process.cwd(), '.data', 'app-subscribers.db');
}

function getDatabase(dbPathOverride?: string): DatabaseSync {
  const targetPath = dbPathOverride || resolveDefaultDbPath();
  if (!globalThis.__authStoreDbCache) {
    globalThis.__authStoreDbCache = new Map<string, DatabaseSync>();
  }

  if (targetPath !== ':memory:') {
    const existing = globalThis.__authStoreDbCache.get(targetPath);
    if (existing) return existing;
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new DatabaseSync(targetPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS admin_credentials (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS subscribers (
      user_id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      full_name TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      plan_label TEXT NOT NULL,
      amount_frw INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      last_login_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_subscribers_email ON subscribers (LOWER(email));
    CREATE TABLE IF NOT EXISTS access_requests (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      task_summary TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_access_requests_created ON access_requests (created_at DESC);
  `);

  if (targetPath !== ':memory:') {
    globalThis.__authStoreDbCache.set(targetPath, db);
  }
  return db;
}

export function createTestAuthDb(): DatabaseSync {
  return getDatabase(':memory:');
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
    if (derived.length !== expected.length) return false;
    return timingSafeEqual(derived, expected);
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

function verifySignedTokenPayload(
  token: unknown,
  now = Date.now()
): Record<string, unknown> | null {
  if (typeof token !== 'string') return null;
  const trimmed = token.trim();
  const dotIdx = trimmed.indexOf('.');
  if (dotIdx <= 0 || dotIdx === trimmed.length - 1) return null;

  const encoded = trimmed.slice(0, dotIdx);
  const sig = trimmed.slice(dotIdx + 1);
  const expectedSig = createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as Record<string, unknown>;
    if (typeof parsed.exp !== 'number' || now > parsed.exp) {
      return null;
    }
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

export function getAdminAuthStatus(dbOverride?: DatabaseSync): {
  configured: boolean;
  source: 'env' | 'claimed' | 'unclaimed';
} {
  if (getConfiguredEnvAdminPasscode()) {
    return { configured: true, source: 'env' };
  }
  const db = dbOverride || getDatabase();
  const row = db
    .prepare('SELECT id FROM admin_credentials WHERE id = 1')
    .get() as { id: number } | undefined;
  if (row) {
    return { configured: true, source: 'claimed' };
  }
  return { configured: false, source: 'unclaimed' };
}

export function bootstrapAdminPasscode(
  password: string,
  dbOverride?: DatabaseSync
): { ok: true } | { ok: false; error: string } {
  if (getConfiguredEnvAdminPasscode()) {
    return { ok: false, error: 'Admin passcode is already managed via server environment.' };
  }
  const trimmed = password.trim();
  if (trimmed.length < 6 || trimmed.length > 128) {
    return { ok: false, error: 'Admin password must be between 6 and 128 characters.' };
  }

  const db = dbOverride || getDatabase();
  const passwordHash = hashPassword(trimmed);
  const now = Date.now();

  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = db
      .prepare('SELECT id FROM admin_credentials WHERE id = 1')
      .get() as { id: number } | undefined;
    if (existing) {
      db.exec('ROLLBACK');
      return { ok: false, error: 'Admin password has already been claimed.' };
    }

    db.prepare(
      'INSERT INTO admin_credentials (id, password_hash, created_at) VALUES (1, ?, ?)'
    ).run(passwordHash, now);
    db.exec('COMMIT');
    return { ok: true };
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback error
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to save admin password.',
    };
  }
}

export function verifyAdminPasscode(
  passcode: string,
  dbOverride?: DatabaseSync
): boolean {
  const candidate = (passcode || '').trim();
  if (!candidate) return false;

  const envPasscode = getConfiguredEnvAdminPasscode();
  if (envPasscode) {
    return timingSafeCompareStrings(candidate, envPasscode);
  }

  const db = dbOverride || getDatabase();
  const row = db
    .prepare('SELECT password_hash FROM admin_credentials WHERE id = 1')
    .get() as { password_hash: string } | undefined;
  if (!row) return false;
  return verifyPasswordHash(candidate, row.password_hash);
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

function rowToSubscriber(row: SubscriberRow): AuthenticatedSubscriber {
  return {
    userId: row.user_id,
    email: row.email,
    fullName: row.full_name,
    planLabel: row.plan_label,
    amountFrw: row.amount_frw,
    status: row.status === 'revoked' ? 'revoked' : 'active',
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    lastLoginAt: row.last_login_at,
  };
}

export function isValidEmail(email: string): boolean {
  const trimmed = (email || '').trim();
  return trimmed.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function generateUserId(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `USR-${suffix}`;
}

export function generateStrongPassword(length = 10): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$';
  const bytes = randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function createSubscriber(
  input: {
    email: string;
    fullName?: string;
    userId?: string;
    password?: string;
    now?: number;
  },
  dbOverride?: DatabaseSync
):
  | { ok: true; subscriber: AuthenticatedSubscriber; plainPassword: string }
  | { ok: false; error: string } {
  const email = (input.email || '').trim().toLowerCase();
  if (!isValidEmail(email)) {
    return { ok: false, error: 'A valid user email address is required.' };
  }

  const fullName = (input.fullName || '').trim().slice(0, 100);
  const customUserId = (input.userId || '').trim().toUpperCase();
  const userId = customUserId || generateUserId();
  if (!/^[A-Za-z0-9_-]{4,32}$/.test(userId)) {
    return {
      ok: false,
      error: 'User ID must be 4-32 characters (letters, numbers, - or _).',
    };
  }

  const customPassword = (input.password || '').trim();
  if (customPassword && (customPassword.length < 6 || customPassword.length > 128)) {
    return { ok: false, error: 'Password must be 6-128 characters.' };
  }
  const plainPassword = customPassword || generateStrongPassword(10);
  const passwordHash = hashPassword(plainPassword);
  const now = input.now ?? Date.now();
  const expiresAt = now + ONE_YEAR_MS;

  const db = dbOverride || getDatabase();
  const existing = db
    .prepare('SELECT user_id FROM subscribers WHERE LOWER(user_id) = LOWER(?)')
    .get(userId) as { user_id: string } | undefined;
  if (existing) {
    return { ok: false, error: `User ID "${userId}" already exists.` };
  }

  db.prepare(
    `INSERT INTO subscribers (
      user_id, email, full_name, password_hash, plan_label, amount_frw, status, created_at, expires_at, last_login_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, NULL)`
  ).run(userId, email, fullName, passwordHash, ANNUAL_PLAN_LABEL, ANNUAL_SUBSCRIPTION_FRW, now, expiresAt);

  db.prepare(
    `UPDATE access_requests SET status = 'provisioned' WHERE LOWER(email) = LOWER(?) AND status = 'pending'`
  ).run(email);

  const created = db
    .prepare('SELECT * FROM subscribers WHERE user_id = ?')
    .get(userId) as unknown as SubscriberRow;

  return {
    ok: true,
    subscriber: rowToSubscriber(created),
    plainPassword,
  };
}

export function authenticateSubscriber(
  input: { userId: string; password: string; now?: number },
  dbOverride?: DatabaseSync
):
  | { ok: true; subscriber: AuthenticatedSubscriber; token: string }
  | { ok: false; error: string } {
  const userIdInput = (input.userId || '').trim();
  const passwordInput = input.password || '';
  if (!userIdInput || !passwordInput) {
    return { ok: false, error: 'User ID and password are required.' };
  }

  const db = dbOverride || getDatabase();
  const row = db
    .prepare('SELECT * FROM subscribers WHERE LOWER(user_id) = LOWER(?)')
    .get(userIdInput) as unknown as SubscriberRow | undefined;

  if (!row || !verifyPasswordHash(passwordInput, row.password_hash)) {
    return { ok: false, error: 'Invalid User ID or password.' };
  }

  if (row.status !== 'active') {
    return {
      ok: false,
      error: 'This account has been deactivated. Contact the developer to reactivate.',
    };
  }

  const now = input.now ?? Date.now();
  if (row.expires_at <= now) {
    return {
      ok: false,
      error: 'Your annual subscription (50,000 FRW/year) has expired. Contact the developer to renew.',
    };
  }

  db.prepare('UPDATE subscribers SET last_login_at = ? WHERE user_id = ?').run(now, row.user_id);

  const updatedRow: SubscriberRow = { ...row, last_login_at: now };
  const token = signSessionToken({
    role: 'user',
    sub: row.user_id,
    exp: now + USER_SESSION_TTL_MS,
  });

  return {
    ok: true,
    subscriber: rowToSubscriber(updatedRow),
    token,
  };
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

export function verifyUserSessionToken(
  token: unknown,
  dbOverride?: DatabaseSync,
  now = Date.now()
): AuthenticatedSubscriber | null {
  const payload = verifySignedTokenPayload(token, now);
  if (!payload || payload.role !== 'user' || typeof payload.sub !== 'string') {
    return null;
  }

  const db = dbOverride || getDatabase();
  const row = db
    .prepare('SELECT * FROM subscribers WHERE user_id = ?')
    .get(payload.sub) as unknown as SubscriberRow | undefined;

  if (!row) return null;
  if (row.status !== 'active') return null;
  if (row.expires_at <= now) return null;

  return rowToSubscriber(row);
}

export function listSubscribers(dbOverride?: DatabaseSync): AuthenticatedSubscriber[] {
  const db = dbOverride || getDatabase();
  const rows = db
    .prepare('SELECT * FROM subscribers ORDER BY created_at DESC')
    .all() as unknown as SubscriberRow[];
  return rows.map(rowToSubscriber);
}

export function updateSubscriber(
  userId: string,
  patch: {
    status?: 'active' | 'revoked';
    extendOneYear?: boolean;
    resetPassword?: boolean;
    newPassword?: string;
    now?: number;
  },
  dbOverride?: DatabaseSync
):
  | { ok: true; subscriber: AuthenticatedSubscriber; newPlainPassword?: string }
  | { ok: false; error: string } {
  const db = dbOverride || getDatabase();
  const row = db
    .prepare('SELECT * FROM subscribers WHERE user_id = ?')
    .get(userId) as unknown as SubscriberRow | undefined;
  if (!row) {
    return { ok: false, error: 'Subscriber not found.' };
  }

  const now = patch.now ?? Date.now();
  const nextStatus =
    patch.status === 'active' || patch.status === 'revoked' ? patch.status : row.status;
  let nextExpiresAt = row.expires_at;
  if (patch.extendOneYear) {
    const base = Math.max(now, row.expires_at);
    nextExpiresAt = base + ONE_YEAR_MS;
  }

  let nextPasswordHash = row.password_hash;
  let newPlainPassword: string | undefined;
  if (patch.resetPassword || patch.newPassword) {
    const candidate = (patch.newPassword || '').trim() || generateStrongPassword(10);
    if (candidate.length < 6 || candidate.length > 128) {
      return { ok: false, error: 'Password must be 6-128 characters.' };
    }
    nextPasswordHash = hashPassword(candidate);
    newPlainPassword = candidate;
  }

  db.prepare(
    'UPDATE subscribers SET status = ?, expires_at = ?, password_hash = ? WHERE user_id = ?'
  ).run(nextStatus, nextExpiresAt, nextPasswordHash, userId);

  const updated = db
    .prepare('SELECT * FROM subscribers WHERE user_id = ?')
    .get(userId) as unknown as SubscriberRow;

  return {
    ok: true,
    subscriber: rowToSubscriber(updated),
    ...(newPlainPassword ? { newPlainPassword } : {}),
  };
}

export function deleteSubscriber(
  userId: string,
  dbOverride?: DatabaseSync
): boolean {
  const db = dbOverride || getDatabase();
  const result = db.prepare('DELETE FROM subscribers WHERE user_id = ?').run(userId);
  return Number(result.changes) > 0;
}

export function recordAccessRequest(
  input: { email: string; taskSummary?: string; now?: number },
  dbOverride?: DatabaseSync
): { ok: true; request: AccessRequestRecord } | { ok: false; error: string } {
  const email = (input.email || '').trim().toLowerCase();
  if (!isValidEmail(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }

  const taskSummary = (input.taskSummary || '').trim().replace(/\s+/g, ' ').slice(0, 200);
  const now = input.now ?? Date.now();
  const id = `req_${randomBytes(6).toString('hex')}`;

  const db = dbOverride || getDatabase();
  db.prepare(
    `INSERT INTO access_requests (id, email, task_summary, status, created_at)
     VALUES (?, ?, ?, 'pending', ?)`
  ).run(id, email, taskSummary, now);

  return {
    ok: true,
    request: {
      id,
      email,
      taskSummary,
      status: 'pending',
      createdAt: now,
    },
  };
}

export function listAccessRequests(dbOverride?: DatabaseSync): AccessRequestRecord[] {
  const db = dbOverride || getDatabase();
  const rows = db
    .prepare('SELECT id, email, task_summary, status, created_at FROM access_requests ORDER BY created_at DESC LIMIT 100')
    .all() as Array<{
    id: string;
    email: string;
    task_summary: string;
    status: string;
    created_at: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    email: r.email,
    taskSummary: r.task_summary,
    status: r.status === 'provisioned' ? 'provisioned' : 'pending',
    createdAt: r.created_at,
  }));
}

export function deleteAccessRequest(id: string, dbOverride?: DatabaseSync): boolean {
  const db = dbOverride || getDatabase();
  const res = db.prepare('DELETE FROM access_requests WHERE id = ?').run(id);
  return Number(res.changes) > 0;
}
