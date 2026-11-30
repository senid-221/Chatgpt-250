import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { GeneratedSite, GeneratedSiteSummary } from './types';

const MAX_HTML_CHARS = 250_000;
const MAX_CSS_CHARS = 100_000;
const MAX_JS_CHARS = 100_000;

interface GeneratedSiteRow {
  site_id: string;
  owner_user_id: string;
  title: string;
  description: string;
  html: string;
  css: string;
  js: string;
  created_at: number;
  updated_at: number;
}

declare global {
  var __sitesStoreDbCache: Map<string, DatabaseSync> | undefined;
}

function resolveDefaultDbPath(): string {
  const override = (process.env.AUTH_DB_PATH || '').trim();
  if (override) return override;
  return path.join(process.cwd(), '.data', 'app-subscribers.db');
}

function getSitesDatabase(dbPathOverride?: string): DatabaseSync {
  const targetPath = dbPathOverride || resolveDefaultDbPath();
  if (!globalThis.__sitesStoreDbCache) {
    globalThis.__sitesStoreDbCache = new Map<string, DatabaseSync>();
  }

  if (targetPath !== ':memory:') {
    const existing = globalThis.__sitesStoreDbCache.get(targetPath);
    if (existing) return existing;
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new DatabaseSync(targetPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS generated_sites (
      site_id TEXT PRIMARY KEY,
      owner_user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      html TEXT NOT NULL,
      css TEXT NOT NULL DEFAULT '',
      js TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_generated_sites_owner ON generated_sites (owner_user_id, updated_at DESC);
  `);

  if (targetPath !== ':memory:') {
    globalThis.__sitesStoreDbCache.set(targetPath, db);
  }
  return db;
}

export function createTestSitesDb(): DatabaseSync {
  return getSitesDatabase(':memory:');
}

export function isValidSiteId(siteId: unknown): siteId is string {
  return typeof siteId === 'string' && /^[a-z0-9][a-z0-9-]{3,47}$/.test(siteId);
}

export function generateSiteId(title?: string): string {
  const slug = (title || 'site')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 18);
  const suffix = randomBytes(3).toString('hex');
  return `${slug || 'site'}-${suffix}`;
}

export function buildSitePaths(siteId: string): { previewPath: string; editorPath: string } {
  const safeId = encodeURIComponent(siteId);
  return {
    previewPath: `/sites/${safeId}/preview`,
    editorPath: `/sites/${safeId}/editor`,
  };
}

export function resolveRequestOrigin(
  headers?: Pick<Headers, 'get'> | null,
  fallbackUrl?: string,
  env: NodeJS.ProcessEnv = process.env
): string {
  const forwardedHost = headers?.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || headers?.get('host')?.split(',')[0]?.trim();
  if (host && /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(host)) {
    const protoHeader = headers?.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
    const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');
    const proto = protoHeader === 'http' || protoHeader === 'https' ? protoHeader : isLocal ? 'http' : 'https';
    return `${proto}://${host}`;
  }

  const envAppUrl = (env.APP_URL || '').trim();
  if (envAppUrl && envAppUrl !== 'MY_APP_URL') {
    try {
      const parsed = new URL(envAppUrl);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // ignore invalid APP_URL
    }
  }

  if (fallbackUrl) {
    try {
      const parsed = new URL(fallbackUrl);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // ignore invalid fallback URL
    }
  }

  return '';
}

function rowToGeneratedSite(row: GeneratedSiteRow, origin = ''): GeneratedSite {
  const { previewPath, editorPath } = buildSitePaths(row.site_id);
  const normalizedOrigin = origin.replace(/\/+$/, '');
  return {
    siteId: row.site_id,
    ownerUserId: row.owner_user_id,
    title: row.title,
    description: row.description,
    html: row.html,
    css: row.css,
    js: row.js,
    previewPath,
    editorPath,
    ...(normalizedOrigin
      ? {
          previewUrl: `${normalizedOrigin}${previewPath}`,
          editorUrl: `${normalizedOrigin}${editorPath}`,
        }
      : {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toSiteSummary(site: GeneratedSite): GeneratedSiteSummary {
  return {
    siteId: site.siteId,
    title: site.title,
    description: site.description,
    previewPath: site.previewPath,
    editorPath: site.editorPath,
    ...(site.previewUrl ? { previewUrl: site.previewUrl } : {}),
    ...(site.editorUrl ? { editorUrl: site.editorUrl } : {}),
    updatedAt: site.updatedAt,
  };
}

export function createGeneratedSite(
  input: {
    ownerUserId: string;
    title: string;
    description?: string;
    html: string;
    css?: string;
    js?: string;
    origin?: string;
    now?: number;
  },
  dbOverride?: DatabaseSync
): { ok: true; site: GeneratedSite } | { ok: false; error: string } {
  const ownerUserId = (input.ownerUserId || '').trim();
  if (!ownerUserId) {
    return { ok: false, error: 'Authenticated subscriber User ID is required.' };
  }

  const title = (input.title || '').trim().slice(0, 120) || 'Untitled Website';
  const description = (input.description || '').trim().slice(0, 400);
  const html = typeof input.html === 'string' ? input.html : '';
  const css = typeof input.css === 'string' ? input.css : '';
  const js = typeof input.js === 'string' ? input.js : '';

  if (!html.trim()) {
    return { ok: false, error: 'Website HTML content cannot be empty.' };
  }
  if (html.length > MAX_HTML_CHARS || css.length > MAX_CSS_CHARS || js.length > MAX_JS_CHARS) {
    return { ok: false, error: 'Generated website files exceed maximum allowed size.' };
  }

  const now = input.now ?? Date.now();
  const db = dbOverride || getSitesDatabase();

  let siteId = generateSiteId(title);
  for (let i = 0; i < 5; i++) {
    const existing = db
      .prepare('SELECT site_id FROM generated_sites WHERE site_id = ?')
      .get(siteId) as { site_id: string } | undefined;
    if (!existing) break;
    siteId = generateSiteId(title);
  }

  db.prepare(
    `INSERT INTO generated_sites (
      site_id, owner_user_id, title, description, html, css, js, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(siteId, ownerUserId, title, description, html, css, js, now, now);

  const row = db
    .prepare('SELECT * FROM generated_sites WHERE site_id = ?')
    .get(siteId) as unknown as GeneratedSiteRow;

  return { ok: true, site: rowToGeneratedSite(row, input.origin || '') };
}

export function getGeneratedSite(
  siteId: string,
  options?: { origin?: string; dbOverride?: DatabaseSync }
): GeneratedSite | null {
  if (!isValidSiteId(siteId)) return null;
  const db = options?.dbOverride || getSitesDatabase();
  const row = db
    .prepare('SELECT * FROM generated_sites WHERE site_id = ?')
    .get(siteId) as unknown as GeneratedSiteRow | undefined;
  return row ? rowToGeneratedSite(row, options?.origin || '') : null;
}

export function listGeneratedSitesByOwner(
  ownerUserId: string,
  options?: { origin?: string; dbOverride?: DatabaseSync }
): GeneratedSite[] {
  const db = options?.dbOverride || getSitesDatabase();
  const rows = db
    .prepare('SELECT * FROM generated_sites WHERE owner_user_id = ? ORDER BY updated_at DESC LIMIT 50')
    .all(ownerUserId) as unknown as GeneratedSiteRow[];
  return rows.map((row) => rowToGeneratedSite(row, options?.origin || ''));
}

export function updateGeneratedSite(
  input: {
    siteId: string;
    ownerUserId: string;
    title?: string;
    description?: string;
    html?: string;
    css?: string;
    js?: string;
    origin?: string;
    now?: number;
  },
  dbOverride?: DatabaseSync
): { ok: true; site: GeneratedSite } | { ok: false; code: 400 | 403 | 404; error: string } {
  if (!isValidSiteId(input.siteId)) {
    return { ok: false, code: 400, error: 'Invalid site ID.' };
  }

  const db = dbOverride || getSitesDatabase();
  const existing = db
    .prepare('SELECT * FROM generated_sites WHERE site_id = ?')
    .get(input.siteId) as unknown as GeneratedSiteRow | undefined;

  if (!existing) {
    return { ok: false, code: 404, error: 'Website not found.' };
  }
  if (existing.owner_user_id !== input.ownerUserId) {
    return { ok: false, code: 403, error: 'You do not have permission to edit this website.' };
  }

  const nextTitle =
    input.title !== undefined ? input.title.trim().slice(0, 120) || existing.title : existing.title;
  const nextDescription =
    input.description !== undefined ? input.description.trim().slice(0, 400) : existing.description;
  const nextHtml = input.html !== undefined ? input.html : existing.html;
  const nextCss = input.css !== undefined ? input.css : existing.css;
  const nextJs = input.js !== undefined ? input.js : existing.js;

  if (!nextHtml.trim()) {
    return { ok: false, code: 400, error: 'HTML content cannot be empty.' };
  }
  if (
    nextHtml.length > MAX_HTML_CHARS ||
    nextCss.length > MAX_CSS_CHARS ||
    nextJs.length > MAX_JS_CHARS
  ) {
    return { ok: false, code: 400, error: 'Website files exceed maximum allowed size.' };
  }

  const now = input.now ?? Date.now();
  db.prepare(
    `UPDATE generated_sites
     SET title = ?, description = ?, html = ?, css = ?, js = ?, updated_at = ?
     WHERE site_id = ?`
  ).run(nextTitle, nextDescription, nextHtml, nextCss, nextJs, now, input.siteId);

  const updated = db
    .prepare('SELECT * FROM generated_sites WHERE site_id = ?')
    .get(input.siteId) as unknown as GeneratedSiteRow;

  return { ok: true, site: rowToGeneratedSite(updated, input.origin || '') };
}

export function deleteGeneratedSite(
  siteId: string,
  ownerUserId: string,
  dbOverride?: DatabaseSync
): { ok: true } | { ok: false; code: 400 | 403 | 404; error: string } {
  if (!isValidSiteId(siteId)) {
    return { ok: false, code: 400, error: 'Invalid site ID.' };
  }
  const db = dbOverride || getSitesDatabase();
  const existing = db
    .prepare('SELECT owner_user_id FROM generated_sites WHERE site_id = ?')
    .get(siteId) as { owner_user_id: string } | undefined;

  if (!existing) {
    return { ok: false, code: 404, error: 'Website not found.' };
  }
  if (existing.owner_user_id !== ownerUserId) {
    return { ok: false, code: 403, error: 'You do not have permission to delete this website.' };
  }

  db.prepare('DELETE FROM generated_sites WHERE site_id = ?').run(siteId);
  return { ok: true };
}

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function assemblePreviewDocument(site: {
  title: string;
  html: string;
  css?: string;
  js?: string;
}): string {
  const rawHtml = (site.html || '').trim();
  const css = (site.css || '').trim();
  const js = (site.js || '').trim();

  const styleBlock = css ? `<style>\n${css}\n</style>` : '';
  const scriptBlock = js ? `<script>\n${js}\n</script>` : '';

  if (/<html[\s>]/i.test(rawHtml)) {
    let doc = rawHtml;
    if (styleBlock) {
      doc = /<\/head>/i.test(doc)
        ? doc.replace(/<\/head>/i, `${styleBlock}\n</head>`)
        : `${styleBlock}\n${doc}`;
    }
    if (scriptBlock) {
      doc = /<\/body>/i.test(doc)
        ? doc.replace(/<\/body>/i, `${scriptBlock}\n</body>`)
        : `${doc}\n${scriptBlock}`;
    }
    return doc;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtmlText(site.title || 'Preview')}</title>
  ${styleBlock}
</head>
<body>
${rawHtml}
${scriptBlock}
</body>
</html>`;
}
