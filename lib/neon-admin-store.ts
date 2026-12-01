import { neon } from '@neondatabase/serverless';
import { randomBytes } from 'node:crypto';
import {
  ANNUAL_PLAN_LABEL,
  ANNUAL_SUBSCRIPTION_FRW,
  generateStrongPassword,
  generateUserId,
  isValidEmail,
  hashPassword,
  verifyPasswordHash,
  createUserSessionToken,
  verifyUserSessionIdentity,
} from '@/lib/auth-crypto';
import type { AuthenticatedSubscriber } from '@/lib/types';

type Sql = ReturnType<typeof neon>;

declare global {
  // Cache schema setup only within the current serverless instance.
  // Data itself always lives in Neon, never in the function filesystem.
  var __hozianaNeonSchemaReady: Promise<void> | undefined;
}

function getSql(): Sql {
  const url = (process.env.DATABASE_URL || '').trim();
  if (!url) throw new Error('DATABASE_URL is not configured on the server.');
  return neon(url);
}

async function ensureSchema(sql: Sql): Promise<void> {
  if (!globalThis.__hozianaNeonSchemaReady) {
    globalThis.__hozianaNeonSchemaReady = (async () => {
      const statements = [
        `CREATE TABLE IF NOT EXISTS admin_credentials (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          password_hash TEXT NOT NULL,
          created_at BIGINT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS subscribers (
          user_id TEXT PRIMARY KEY, email TEXT NOT NULL, full_name TEXT NOT NULL DEFAULT '',
          password_hash TEXT NOT NULL, plan_label TEXT NOT NULL, amount_frw INTEGER NOT NULL,
          status TEXT NOT NULL DEFAULT 'active', created_at BIGINT NOT NULL,
          expires_at BIGINT NOT NULL, last_login_at BIGINT
        )`,
        'CREATE INDEX IF NOT EXISTS idx_subscribers_email ON subscribers (LOWER(email))',
        `CREATE TABLE IF NOT EXISTS access_requests (
          id TEXT PRIMARY KEY, email TEXT NOT NULL, task_summary TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'pending', created_at BIGINT NOT NULL
        )`,
        'CREATE INDEX IF NOT EXISTS idx_access_requests_created ON access_requests (created_at DESC)',
        `CREATE TABLE IF NOT EXISTS generated_sites (
          site_id TEXT PRIMARY KEY, owner_user_id TEXT NOT NULL, title TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '', html TEXT NOT NULL, css TEXT NOT NULL DEFAULT '',
          js TEXT NOT NULL DEFAULT '', created_at BIGINT NOT NULL, updated_at BIGINT NOT NULL
        )`,
        'CREATE INDEX IF NOT EXISTS idx_generated_sites_owner ON generated_sites (owner_user_id, updated_at DESC)',
        `CREATE TABLE IF NOT EXISTS schema_migrations (
          version TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )`,
        "INSERT INTO schema_migrations (version) VALUES ('001_initial_hoziana_schema') ON CONFLICT (version) DO NOTHING"
      ];
      for (const statement of statements) await sql.query(statement);
    })().catch((error) => {
      globalThis.__hozianaNeonSchemaReady = undefined;
      throw error;
    });
  }
  await globalThis.__hozianaNeonSchemaReady;
}

interface SubscriberRow {
  user_id: string; email: string; full_name: string; plan_label: string;
  amount_frw: number | string; status: string; created_at: number | string;
  expires_at: number | string; last_login_at: number | string | null;
}

function toSubscriber(row: SubscriberRow): AuthenticatedSubscriber {
  return {
    userId: row.user_id,
    email: row.email,
    fullName: row.full_name,
    planLabel: row.plan_label,
    amountFrw: Number(row.amount_frw),
    status: row.status === 'revoked' ? 'revoked' : 'active',
    createdAt: Number(row.created_at),
    expiresAt: Number(row.expires_at),
    lastLoginAt: row.last_login_at == null ? null : Number(row.last_login_at),
  };
}

export async function neonListAdminData() {
  const sql = getSql();
  await ensureSchema(sql);
  const [subscriberRows, requestRows] = await Promise.all([
    sql.query('SELECT user_id, email, full_name, plan_label, amount_frw, status, created_at, expires_at, last_login_at FROM subscribers ORDER BY created_at DESC'),
    sql.query('SELECT id, email, task_summary, status, created_at FROM access_requests ORDER BY created_at DESC LIMIT 100'),
  ]);
  return {
    subscribers: (subscriberRows as SubscriberRow[]).map(toSubscriber),
    accessRequests: (requestRows as Array<{id:string;email:string;task_summary:string;status:string;created_at:number|string}>).map((r) => ({
      id: r.id, email: r.email, taskSummary: r.task_summary,
      status: r.status === 'provisioned' ? 'provisioned' as const : 'pending' as const,
      createdAt: Number(r.created_at),
    })),
    plan: { label: ANNUAL_PLAN_LABEL, amountFrw: ANNUAL_SUBSCRIPTION_FRW },
  };
}

export async function neonCreateSubscriber(input: {
  email: string; fullName?: string; userId?: string; password?: string;
}): Promise<
  | { ok: true; subscriber: AuthenticatedSubscriber; plainPassword: string }
  | { ok: false; error: string }
> {
  const sql = getSql();
  await ensureSchema(sql);
  const email = (input.email || '').trim().toLowerCase();
  if (!isValidEmail(email)) return { ok: false, error: 'A valid user email address is required.' };
  const fullName = (input.fullName || '').trim().slice(0, 100);
  const userId = (input.userId || '').trim().toUpperCase() || generateUserId();
  if (!/^[A-Za-z0-9_-]{4,32}$/.test(userId)) {
    return { ok: false, error: 'User ID must be 4-32 characters (letters, numbers, - or _).' };
  }
  const customPassword = (input.password || '').trim();
  if (customPassword && (customPassword.length < 6 || customPassword.length > 128)) {
    return { ok: false, error: 'Password must be 6-128 characters.' };
  }
  const plainPassword = customPassword || generateStrongPassword(10);
  const now = Date.now();
  const expiresAt = now + 365 * 24 * 60 * 60 * 1000;
  try {
    const inserted = await sql.query(
      `INSERT INTO subscribers
       (user_id,email,full_name,password_hash,plan_label,amount_frw,status,created_at,expires_at,last_login_at)
       VALUES ($1,$2,$3,$4,$5,$6,'active',$7,$8,NULL)
       RETURNING user_id,email,full_name,plan_label,amount_frw,status,created_at,expires_at,last_login_at`,
      [userId,email,fullName,hashPassword(plainPassword),ANNUAL_PLAN_LABEL,ANNUAL_SUBSCRIPTION_FRW,now,expiresAt]
    ) as SubscriberRow[];
    await sql.query(
      "UPDATE access_requests SET status = 'provisioned' WHERE LOWER(email) = LOWER($1) AND status = 'pending'",
      [email]
    );
    return { ok: true, subscriber: toSubscriber(inserted[0]), plainPassword };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to create subscriber.';
    if (/duplicate key|unique constraint/i.test(message)) {
      return { ok: false, error: `User ID "${userId}" already exists.` };
    }
    throw error;
  }
}

export async function neonUpdateSubscriber(userId: string, patch: {
  status?: 'active' | 'revoked'; extendOneYear?: boolean; resetPassword?: boolean; newPassword?: string;
}): Promise<
  | { ok: true; subscriber: AuthenticatedSubscriber; newPlainPassword?: string }
  | { ok: false; error: string }
> {
  const sql = getSql();
  await ensureSchema(sql);
  const rows = await sql.query('SELECT * FROM subscribers WHERE user_id = $1', [userId]) as Array<SubscriberRow & {password_hash:string}>;
  const row = rows[0];
  if (!row) return { ok: false, error: 'Subscriber not found.' };
  const now = Date.now();
  const status = patch.status === 'active' || patch.status === 'revoked' ? patch.status : row.status;
  const expiresAt = patch.extendOneYear
    ? Math.max(now, Number(row.expires_at)) + 365 * 24 * 60 * 60 * 1000
    : Number(row.expires_at);
  let passwordHash = row.password_hash;
  let newPlainPassword: string | undefined;
  if (patch.resetPassword || patch.newPassword) {
    const candidate = (patch.newPassword || '').trim() || generateStrongPassword(10);
    if (candidate.length < 6 || candidate.length > 128) {
      return { ok: false, error: 'Password must be 6-128 characters.' };
    }
    passwordHash = hashPassword(candidate);
    newPlainPassword = candidate;
  }
  const updated = await sql.query(
    `UPDATE subscribers SET status=$1, expires_at=$2, password_hash=$3
     WHERE user_id=$4
     RETURNING user_id,email,full_name,plan_label,amount_frw,status,created_at,expires_at,last_login_at`,
    [status,expiresAt,passwordHash,userId]
  ) as SubscriberRow[];
  return { ok: true, subscriber: toSubscriber(updated[0]), ...(newPlainPassword ? {newPlainPassword} : {}) };
}

function hasReturnedRows(result: unknown): boolean {
  if (Array.isArray(result)) return result.length > 0;
  if (result && typeof result === 'object') {
    const queryResult = result as { rows?: unknown[]; rowCount?: number };
    if (Array.isArray(queryResult.rows)) return queryResult.rows.length > 0;
    return Number(queryResult.rowCount ?? 0) > 0;
  }
  return false;
}

export async function neonDeleteSubscriber(userId: string): Promise<boolean> {
  const sql = getSql();
  await ensureSchema(sql);
  const result = await sql.query('DELETE FROM subscribers WHERE user_id=$1 RETURNING user_id', [userId]);
  return hasReturnedRows(result);
}

export async function neonDeleteAccessRequest(id: string): Promise<boolean> {
  const sql = getSql();
  await ensureSchema(sql);
  const result = await sql.query('DELETE FROM access_requests WHERE id=$1 RETURNING id', [id]);
  return hasReturnedRows(result);
}

export async function neonRecordAccessRequest(input: {email:string;taskSummary?:string}) {
  const sql = getSql();
  await ensureSchema(sql);
  const email = (input.email || '').trim().toLowerCase();
  if (!isValidEmail(email)) return {ok:false as const,error:'Please enter a valid email address.'};
  const taskSummary = (input.taskSummary || '').trim().replace(/\s+/g,' ').slice(0,200);
  const id = `req_${randomBytes(6).toString('hex')}`;
  const createdAt = Date.now();
  const rows = await sql.query(
    "INSERT INTO access_requests (id,email,task_summary,status,created_at) VALUES ($1,$2,$3,'pending',$4) RETURNING id,email,task_summary,status,created_at",
    [id,email,taskSummary,createdAt]
  ) as Array<{id:string;email:string;task_summary:string;status:string;created_at:number|string}>;
  const r = rows[0];
  return {ok:true as const,request:{id:r.id,email:r.email,taskSummary:r.task_summary,status:'pending' as const,createdAt:Number(r.created_at)}};
}

export async function neonCheckSubscriberEmail(emailInput: string) {
  const sql = getSql();
  await ensureSchema(sql);
  const email = (emailInput || '').trim().toLowerCase();
  if (!email) return { eligible: false as const, reason: 'A verified Google email is required.' };
  const rows = await sql.query(
    'SELECT status, expires_at FROM subscribers WHERE LOWER(email)=$1 ORDER BY created_at DESC LIMIT 1',
    [email]
  ) as Array<{ status: string; expires_at: number | string }>;
  const row = rows[0];
  if (!row) return { eligible: false as const, reason: 'This Google email is not registered by the developer. Contact the developer after requesting access.' };
  if (row.status !== 'active') return { eligible: false as const, reason: 'The subscriber account is inactive. Contact the developer.' };
  if (Number(row.expires_at) <= Date.now()) return { eligible: false as const, reason: 'The annual subscription for this email has expired. Contact the developer to renew.' };
  return { eligible: true as const };
}

export async function neonAuthenticateSubscriber(input: { userId: string; password: string; googleEmail: string }) {
  const sql = getSql();
  await ensureSchema(sql);
  const userId = (input.userId || '').trim();
  const password = input.password || '';
  const googleEmail = (input.googleEmail || '').trim().toLowerCase();
  if (!googleEmail) return { ok: false as const, error: 'Sign in with Google before entering your User ID and password.' };
  if (!userId || !password) return { ok: false as const, error: 'User ID and password are required.' };
  const rows = await sql.query('SELECT * FROM subscribers WHERE LOWER(user_id)=LOWER($1)', [userId]) as Array<SubscriberRow & {password_hash:string}>;
  const row = rows[0];
  if (!row || String(row.email).trim().toLowerCase() !== googleEmail) {
    return { ok: false as const, error: 'The Google account email does not match the email registered for this User ID. Sign in with the correct Google account.' };
  }
  if (!verifyPasswordHash(password, row.password_hash)) {
    return { ok: false as const, error: 'Invalid User ID or password.' };
  }
  if (row.status !== 'active') {
    return { ok: false as const, error: 'This account has been deactivated. Contact the developer to reactivate.' };
  }
  const now = Date.now();
  if (Number(row.expires_at) <= now) {
    return { ok: false as const, error: 'Your annual subscription (50,000 FRW/year) has expired. Contact the developer to renew.' };
  }
  await sql.query('UPDATE subscribers SET last_login_at=$1 WHERE user_id=$2', [now,row.user_id]);
  const updated = { ...row, last_login_at: now };
  return { ok: true as const, subscriber: toSubscriber(updated), token: createUserSessionToken(row.user_id, now) };
}

export async function neonGetSubscriberFromSession(token: unknown): Promise<AuthenticatedSubscriber | null> {
  const userId = verifyUserSessionIdentity(token);
  if (!userId) return null;
  const sql = getSql();
  await ensureSchema(sql);
  const rows = await sql.query('SELECT user_id,email,full_name,plan_label,amount_frw,status,created_at,expires_at,last_login_at FROM subscribers WHERE user_id=$1', [userId]) as SubscriberRow[];
  const row = rows[0];
  if (!row || row.status !== 'active' || Number(row.expires_at) <= Date.now()) return null;
  return toSubscriber(row);
}
