import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANNUAL_PLAN_LABEL,
  ANNUAL_SUBSCRIPTION_FRW,
  authenticateSubscriber,
  bootstrapAdminPasscode,
  createAdminSessionToken,
  createSubscriber,
  createTestAuthDb,
  deleteSubscriber,
  getAdminAuthStatus,
  listAccessRequests,
  listSubscribers,
  recordAccessRequest,
  updateSubscriber,
  verifyAdminPasscode,
  verifyAdminSessionToken,
  verifyUserSessionToken,
} from './auth-store-server';

test('admin bootstrap claims once and locks against repeat claims', () => {
  const db = createTestAuthDb();
  const prevEnv = process.env.ADMIN_PASSCODE;
  delete process.env.ADMIN_PASSCODE;

  try {
    assert.deepEqual(getAdminAuthStatus(db), { configured: false, source: 'unclaimed' });

    const first = bootstrapAdminPasscode('AdminSecret#2026', db);
    assert.equal(first.ok, true);
    assert.deepEqual(getAdminAuthStatus(db), { configured: true, source: 'claimed' });

    const second = bootstrapAdminPasscode('AnotherSecret#999', db);
    assert.equal(second.ok, false);

    assert.equal(verifyAdminPasscode('AdminSecret#2026', db), true);
    assert.equal(verifyAdminPasscode('WrongPass', db), false);

    const adminTok = createAdminSessionToken();
    assert.equal(verifyAdminSessionToken(adminTok), true);
    assert.equal(verifyAdminSessionToken(adminTok + 'tamper'), false);
  } finally {
    if (prevEnv !== undefined) process.env.ADMIN_PASSCODE = prevEnv;
  }
});

test('subscriber creation hashes password, provisions 50,000 FRW annual plan, and enforces login + revocation', () => {
  const db = createTestAuthDb();
  const now = 1_700_000_000_000;

  const reqRes = recordAccessRequest(
    { email: 'Client@Example.com', taskSummary: 'RRA VAT Declaration', now },
    db
  );
  assert.equal(reqRes.ok, true);
  assert.equal(listAccessRequests(db)[0]?.status, 'pending');

  const created = createSubscriber(
    {
      email: 'Client@Example.com',
      fullName: 'Jean Paul',
      now,
    },
    db
  );
  assert.equal(created.ok, true);
  if (!created.ok) return;

  assert.equal(created.subscriber.email, 'client@example.com');
  assert.equal(created.subscriber.amountFrw, ANNUAL_SUBSCRIPTION_FRW);
  assert.equal(created.subscriber.planLabel, ANNUAL_PLAN_LABEL);
  assert.equal(created.subscriber.status, 'active');
  assert.ok(created.subscriber.expiresAt > now);
  assert.ok(created.plainPassword.length >= 10);

  // Pending request automatically marked provisioned
  assert.equal(listAccessRequests(db)[0]?.status, 'provisioned');

  // Stored row does NOT keep plaintext password
  const row = db
    .prepare('SELECT password_hash FROM subscribers WHERE user_id = ?')
    .get(created.subscriber.userId) as { password_hash: string };
  assert.ok(row.password_hash.startsWith('scrypt:'));
  assert.ok(!row.password_hash.includes(created.plainPassword));

  // Wrong password fails
  const badAuth = authenticateSubscriber(
    { userId: created.subscriber.userId, password: 'wrong-password', now },
    db
  );
  assert.equal(badAuth.ok, false);

  // Valid login succeeds and issues verifiable Bearer token
  const goodAuth = authenticateSubscriber(
    { userId: created.subscriber.userId.toLowerCase(), password: created.plainPassword, now },
    db
  );
  assert.equal(goodAuth.ok, true);
  if (!goodAuth.ok) return;

  const verifiedUser = verifyUserSessionToken(goodAuth.token, db, now + 1000);
  assert.equal(verifiedUser?.userId, created.subscriber.userId);

  // Expired subscription fails verification
  const expiredCheck = verifyUserSessionToken(
    goodAuth.token,
    db,
    created.subscriber.expiresAt + 1000
  );
  assert.equal(expiredCheck, null);

  // Revoking subscriber immediately invalidates active session token
  const revoked = updateSubscriber(created.subscriber.userId, { status: 'revoked', now }, db);
  assert.equal(revoked.ok, true);
  assert.equal(verifyUserSessionToken(goodAuth.token, db, now + 1000), null);

  // Reactivating and resetting password works
  const reset = updateSubscriber(
    created.subscriber.userId,
    { status: 'active', resetPassword: true, now },
    db
  );
  assert.equal(reset.ok, true);
  if (!reset.ok || !reset.newPlainPassword) return;

  const reLogin = authenticateSubscriber(
    { userId: created.subscriber.userId, password: reset.newPlainPassword, now },
    db
  );
  assert.equal(reLogin.ok, true);

  assert.equal(listSubscribers(db).length, 1);
  assert.equal(deleteSubscriber(created.subscriber.userId, db), true);
  assert.equal(listSubscribers(db).length, 0);
});
