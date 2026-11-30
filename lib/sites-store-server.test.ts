import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assemblePreviewDocument,
  createGeneratedSite,
  createTestSitesDb,
  deleteGeneratedSite,
  getGeneratedSite,
  resolveRequestOrigin,
  updateGeneratedSite,
} from './sites-store-server';

test('createGeneratedSite stores HTML/CSS/JS, generates domain-aware preview and editor links, and enforces owner updates', () => {
  const db = createTestSitesDb();
  const created = createGeneratedSite(
    {
      ownerUserId: 'USR-TEST01',
      title: 'Kigali Cyber Cafe',
      description: 'Modern landing page',
      html: '<main><h1>Welcome to Kigali Cyber Cafe</h1></main>',
      css: 'main { font-family: sans-serif; }',
      js: 'console.log("ready");',
      origin: 'https://my-deployed-ai.example.com',
      now: 1700000000000,
    },
    db
  );

  assert.equal(created.ok, true);
  if (!created.ok) return;

  const { site } = created;
  assert.ok(site.siteId.startsWith('kigali-cyber-cafe-'));
  assert.equal(site.previewPath, `/sites/${site.siteId}/preview`);
  assert.equal(site.editorPath, `/sites/${site.siteId}/editor`);
  assert.equal(
    site.previewUrl,
    `https://my-deployed-ai.example.com/sites/${site.siteId}/preview`
  );
  assert.equal(
    site.editorUrl,
    `https://my-deployed-ai.example.com/sites/${site.siteId}/editor`
  );

  const fetched = getGeneratedSite(site.siteId, {
    origin: 'https://custom-domain.rw',
    dbOverride: db,
  });
  assert.ok(fetched);
  assert.equal(fetched.previewUrl, `https://custom-domain.rw/sites/${site.siteId}/preview`);
  assert.equal(fetched.editorUrl, `https://custom-domain.rw/sites/${site.siteId}/editor`);

  // Non-owner cannot modify or delete
  const forbiddenEdit = updateGeneratedSite(
    {
      siteId: site.siteId,
      ownerUserId: 'USR-OTHER',
      html: '<main>Hacked</main>',
    },
    db
  );
  assert.equal(forbiddenEdit.ok, false);
  if (!forbiddenEdit.ok) {
    assert.equal(forbiddenEdit.code, 403);
  }

  // Owner can edit cleanly
  const ownerEdit = updateGeneratedSite(
    {
      siteId: site.siteId,
      ownerUserId: 'USR-TEST01',
      html: '<main><h1>Updated Site</h1></main>',
      css: 'main { color: #16A34A; }',
      origin: 'https://custom-domain.rw',
      now: 1700000050000,
    },
    db
  );
  assert.equal(ownerEdit.ok, true);
  if (ownerEdit.ok) {
    assert.ok(ownerEdit.site.html.includes('Updated Site'));
    assert.equal(ownerEdit.site.updatedAt, 1700000050000);
  }

  // Delete requires owner
  const forbiddenDelete = deleteGeneratedSite(site.siteId, 'USR-OTHER', db);
  assert.equal(forbiddenDelete.ok, false);
  const ownerDelete = deleteGeneratedSite(site.siteId, 'USR-TEST01', db);
  assert.equal(ownerDelete.ok, true);
  assert.equal(getGeneratedSite(site.siteId, { dbOverride: db }), null);
});

test('resolveRequestOrigin uses forwarded headers or valid APP_URL and ignores placeholders', () => {
  const headersWithProxy = new Headers({
    'x-forwarded-host': 'ai.kigali.rw',
    'x-forwarded-proto': 'https',
  });
  assert.equal(resolveRequestOrigin(headersWithProxy), 'https://ai.kigali.rw');

  const localHeaders = new Headers({ host: 'localhost:3000' });
  assert.equal(resolveRequestOrigin(localHeaders), 'http://localhost:3000');

  assert.equal(
    resolveRequestOrigin(null, undefined, { APP_URL: 'MY_APP_URL' } as unknown as NodeJS.ProcessEnv),
    ''
  );
  assert.equal(
    resolveRequestOrigin(null, undefined, {
      APP_URL: 'https://deployed.run.app/some/path',
    } as unknown as NodeJS.ProcessEnv),
    'https://deployed.run.app'
  );
});

test('assemblePreviewDocument wraps body fragments and injects CSS and JS cleanly', () => {
  const fullDoc = assemblePreviewDocument({
    title: 'Portfolio',
    html: '<section>Hello</section>',
    css: 'body { margin: 0; }',
    js: 'window.testOk = true;',
  });
  assert.ok(fullDoc.includes('<!DOCTYPE html>'));
  assert.ok(fullDoc.includes('<title>Portfolio</title>'));
  assert.ok(fullDoc.includes('<style>\nbody { margin: 0; }\n</style>'));
  assert.ok(fullDoc.includes('<script>\nwindow.testOk = true;\n</script>'));
});
