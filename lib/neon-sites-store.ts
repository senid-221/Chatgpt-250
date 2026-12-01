import { neon } from '@neondatabase/serverless';
import { randomBytes } from 'node:crypto';
import type { GeneratedSite, GeneratedSiteSummary, WorkspaceFile, WorkspaceHistoryEntry } from '@/lib/types';

const MAX_HTML_CHARS = 250_000;
const MAX_CSS_CHARS = 100_000;
const MAX_JS_CHARS = 100_000;

type Sql = ReturnType<typeof neon>;

interface GeneratedSiteRow {
  site_id: string;
  owner_user_id: string;
  title: string;
  description: string;
  html: string;
  css: string;
  js: string;
  created_at: number | string;
  updated_at: number | string;
}

declare global {
  var __hozianaNeonSitesSchemaReady: Promise<void> | undefined;
}

function getSql(): Sql {
  const url = (process.env.DATABASE_URL || '').trim();
  if (!url) throw new Error('DATABASE_URL is not configured on the server.');
  return neon(url);
}

async function ensureSchema(sql: Sql): Promise<void> {
  if (!globalThis.__hozianaNeonSitesSchemaReady) {
    globalThis.__hozianaNeonSitesSchemaReady = (async () => {
      await sql.query(`CREATE TABLE IF NOT EXISTS generated_sites (
        site_id TEXT PRIMARY KEY,
        owner_user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        html TEXT NOT NULL,
        css TEXT NOT NULL DEFAULT '',
        js TEXT NOT NULL DEFAULT '',
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL
      )`);
      await sql.query('CREATE INDEX IF NOT EXISTS idx_generated_sites_owner ON generated_sites (owner_user_id, updated_at DESC)');
    })().catch((error) => {
      globalThis.__hozianaNeonSitesSchemaReady = undefined;
      throw error;
    });
  }
  await globalThis.__hozianaNeonSitesSchemaReady;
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
  return `${slug || 'site'}-${randomBytes(3).toString('hex')}`;
}

export function buildSitePaths(siteId: string): { previewPath: string; editorPath: string } {
  const safeId = encodeURIComponent(siteId);
  return { previewPath: `/sites/${safeId}/preview`, editorPath: `/sites/${safeId}/editor` };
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
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.origin;
    } catch {
      // Ignore an invalid APP_URL.
    }
  }
  if (fallbackUrl) {
    try {
      const parsed = new URL(fallbackUrl);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.origin;
    } catch {
      // Ignore an invalid fallback URL.
    }
  }
  return '';
}

const WORKSPACE_MANIFEST_PREFIX = '__HOZIANA_WORKSPACE_V1__';

function defaultWorkspaceFiles(html: string, css: string, js: string): WorkspaceFile[] {
  return [{ path: 'index.html', content: html }, { path: 'styles.css', content: css }, { path: 'script.js', content: js }];
}

function decodeWorkspaceScript(value: string, html: string, css: string): { js: string; files: WorkspaceFile[]; history: WorkspaceHistoryEntry[] } {
  if (!value.startsWith(WORKSPACE_MANIFEST_PREFIX)) return { js: value, files: defaultWorkspaceFiles(html, css, value), history: [] };
  try {
    const parsed = JSON.parse(value.slice(WORKSPACE_MANIFEST_PREFIX.length)) as { js?: string; files?: WorkspaceFile[]; history?: WorkspaceHistoryEntry[] };
    const files = Array.isArray(parsed.files) ? parsed.files.filter((file) => file && typeof file.path === 'string' && typeof file.content === 'string').slice(0, 30) : defaultWorkspaceFiles(html, css, typeof parsed.js === 'string' ? parsed.js : '');
    return { js: typeof parsed.js === 'string' ? parsed.js : '', files: files.length ? files : defaultWorkspaceFiles(html, css, typeof parsed.js === 'string' ? parsed.js : ''), history: Array.isArray(parsed.history) ? parsed.history.slice(0, 20) : [] };
  } catch { return { js: value, files: defaultWorkspaceFiles(html, css, value), history: [] }; }
}

function normalizeWorkspaceHistory(history: unknown): WorkspaceHistoryEntry[] {
  if (!Array.isArray(history)) return [];
  return history.slice(0, 20).flatMap((entry) => {
    if (!entry || typeof entry.id !== 'string' || typeof entry.label !== 'string' || typeof entry.title !== 'string' || !Array.isArray(entry.files)) return [];
    try {
      return [{ id: entry.id.slice(0, 64), label: entry.label.slice(0, 80), createdAt: Number.isFinite(Number(entry.createdAt)) ? Number(entry.createdAt) : Date.now(), title: entry.title.slice(0, 120), files: normalizeWorkspaceFiles(entry.files) }];
    } catch { return []; }
  });
}

function encodeWorkspaceScript(js: string, files: WorkspaceFile[], history: WorkspaceHistoryEntry[]): string {
  let safeHistory = history.slice(0, 20);
  let encoded = WORKSPACE_MANIFEST_PREFIX + JSON.stringify({ js, files, history: safeHistory });
  while (encoded.length > 500000 && safeHistory.length) {
    safeHistory = safeHistory.slice(0, -1);
    encoded = WORKSPACE_MANIFEST_PREFIX + JSON.stringify({ js, files, history: safeHistory });
  }
  return encoded;
}

function normalizeWorkspaceFiles(files: WorkspaceFile[]): WorkspaceFile[] {
  if (!Array.isArray(files) || files.length < 1 || files.length > 30) throw new Error('Workspace must contain between 1 and 30 files.');
  const seen = new Set<string>(); let total = 0;
  const normalized = files.map((file) => {
    if (!file || typeof file.path !== 'string' || typeof file.content !== 'string') throw new Error('Invalid workspace file.');
    const path = file.path.replace(/\\/g, '/').split('/').filter((part) => part && part !== '.' && part !== '..').join('/');
    if (!path || path.length > 160 || !/^[a-zA-Z0-9._/-]+$/.test(path)) throw new Error('Invalid workspace file path.');
    if (seen.has(path.toLowerCase())) throw new Error('Workspace file paths must be unique.');
    seen.add(path.toLowerCase()); total += file.content.length;
    if (file.content.length > 100000) throw new Error('A workspace file exceeds the 100 KB limit.');
    return { path, content: file.content };
  });
  if (!normalized.some((file) => /(^|\/)index\.html?$/i.test(file.path)) && !normalized.some((file) => /\.html?$/i.test(file.path))) throw new Error('Workspace must contain at least one HTML file.');
  if (total > 400000) throw new Error('Workspace exceeds the 400 KB total file limit.');
  return normalized;
}

function rowToGeneratedSite(row: GeneratedSiteRow, origin = ''): GeneratedSite {
  const { previewPath, editorPath } = buildSitePaths(row.site_id);
  const normalizedOrigin = origin.replace(/\/+$/, '');
  const workspace = decodeWorkspaceScript(row.js, row.html, row.css);
  return {
    siteId: row.site_id,
    ownerUserId: row.owner_user_id,
    title: row.title,
    description: row.description,
    html: row.html,
    css: row.css,
    js: workspace.js,
    files: workspace.files,
    history: workspace.history,
    previewPath,
    editorPath,
    ...(normalizedOrigin ? {
      previewUrl: `${normalizedOrigin}${previewPath}`,
      editorUrl: `${normalizedOrigin}${editorPath}`,
    } : {}),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

export function toNeonSiteSummary(site: GeneratedSite): GeneratedSiteSummary {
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

export async function neonCreateGeneratedSite(input: {
  ownerUserId: string;
  title: string;
  description?: string;
  html: string;
  css?: string;
  js?: string;
  files?: WorkspaceFile[];
  origin?: string;
}): Promise<{ ok: true; site: GeneratedSite } | { ok: false; error: string }> {
  const ownerUserId = (input.ownerUserId || '').trim();
  if (!ownerUserId) return { ok: false, error: 'Authenticated subscriber User ID is required.' };

  const title = (input.title || '').trim().slice(0, 120) || 'Untitled Website';
  const description = (input.description || '').trim().slice(0, 400);
  let files: WorkspaceFile[];
  try { files = input.files ? normalizeWorkspaceFiles(input.files) : defaultWorkspaceFiles(input.html || '', input.css || '', input.js || ''); }
  catch (error) { return { ok: false, error: error instanceof Error ? error.message : 'Invalid workspace files.' }; }
  const htmlFile = files.find((file) => /(^|\/)index\.html?$/i.test(file.path)) || files.find((file) => /\.html?$/i.test(file.path));
  const cssFile = files.find((file) => /(^|\/)styles?\.css$/i.test(file.path)) || files.find((file) => /\.css$/i.test(file.path));
  const jsFile = files.find((file) => /(^|\/)script\.js$/i.test(file.path)) || files.find((file) => /\.js$/i.test(file.path));
  const html = input.files ? (htmlFile?.content || '') : (typeof input.html === 'string' ? input.html : '');
  const css = input.files ? (cssFile?.content || '') : (typeof input.css === 'string' ? input.css : '');
  const js = input.files ? (jsFile?.content || '') : (typeof input.js === 'string' ? input.js : '');
  if (!html.trim()) return { ok: false, error: 'Website HTML content cannot be empty.' };
  if (html.length > MAX_HTML_CHARS || css.length > MAX_CSS_CHARS || js.length > MAX_JS_CHARS) return { ok: false, error: 'Generated website files exceed maximum allowed size.' };
  const storedJs = encodeWorkspaceScript(js, files, []);
  if (storedJs.length > 500000) return { ok: false, error: 'Generated workspace manifest exceeds maximum allowed size.' };

  const sql = getSql();
  await ensureSchema(sql);
  const now = Date.now();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const siteId = generateSiteId(title);
    const rows = await sql.query(
      `INSERT INTO generated_sites
       (site_id, owner_user_id, title, description, html, css, js, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$8)
       ON CONFLICT (site_id) DO NOTHING
       RETURNING site_id,owner_user_id,title,description,html,css,js,created_at,updated_at`,
      [siteId, ownerUserId, title, description, html, css, storedJs, now]
    ) as GeneratedSiteRow[];
    if (rows[0]) return { ok: true, site: rowToGeneratedSite(rows[0], input.origin || '') };
  }
  throw new Error('Unable to allocate a unique website ID. Please try again.');
}

export async function neonGetGeneratedSite(
  siteId: string,
  options?: { origin?: string }
): Promise<GeneratedSite | null> {
  if (!isValidSiteId(siteId)) return null;
  const sql = getSql();
  await ensureSchema(sql);
  const rows = await sql.query(
    'SELECT site_id,owner_user_id,title,description,html,css,js,created_at,updated_at FROM generated_sites WHERE site_id=$1',
    [siteId]
  ) as GeneratedSiteRow[];
  return rows[0] ? rowToGeneratedSite(rows[0], options?.origin || '') : null;
}

export async function neonListGeneratedSitesByOwner(
  ownerUserId: string,
  options?: { origin?: string }
): Promise<GeneratedSite[]> {
  const sql = getSql();
  await ensureSchema(sql);
  const rows = await sql.query(
    'SELECT site_id,owner_user_id,title,description,html,css,js,created_at,updated_at FROM generated_sites WHERE owner_user_id=$1 ORDER BY updated_at DESC LIMIT 50',
    [ownerUserId]
  ) as GeneratedSiteRow[];
  return rows.map((row) => rowToGeneratedSite(row, options?.origin || ''));
}

export async function neonUpdateGeneratedSite(input: {
  siteId: string;
  ownerUserId: string;
  title?: string;
  description?: string;
  html?: string;
  css?: string;
  js?: string;
  files?: WorkspaceFile[];
  history?: WorkspaceHistoryEntry[];
  origin?: string;
}): Promise<{ ok: true; site: GeneratedSite } | { ok: false; code: 400 | 403 | 404; error: string }> {
  if (!isValidSiteId(input.siteId)) return { ok: false, code: 400, error: 'Invalid site ID.' };
  const sql = getSql();
  await ensureSchema(sql);
  const rows = await sql.query(
    'SELECT site_id,owner_user_id,title,description,html,css,js,created_at,updated_at FROM generated_sites WHERE site_id=$1',
    [input.siteId]
  ) as GeneratedSiteRow[];
  const existing = rows[0];
  if (!existing) return { ok: false, code: 404, error: 'Website not found.' };
  if (existing.owner_user_id !== input.ownerUserId) {
    return { ok: false, code: 403, error: 'You do not have permission to edit this website.' };
  }

  const title = input.title !== undefined ? input.title.trim().slice(0, 120) || existing.title : existing.title;
  const description = input.description !== undefined ? input.description.trim().slice(0, 400) : existing.description;
  const existingSite = rowToGeneratedSite(existing, input.origin || '');
  let files: WorkspaceFile[];
  try { files = input.files ? normalizeWorkspaceFiles(input.files) : (existingSite.files || defaultWorkspaceFiles(existing.html, existing.css, existingSite.js)); }
  catch (error) { return { ok: false, code: 400, error: error instanceof Error ? error.message : 'Invalid workspace files.' }; }
  const htmlFile = files.find((file) => /(^|\/)index\.html?$/i.test(file.path)) || files.find((file) => /\.html?$/i.test(file.path));
  const cssFile = files.find((file) => /(^|\/)styles?\.css$/i.test(file.path)) || files.find((file) => /\.css$/i.test(file.path));
  const jsFile = files.find((file) => /(^|\/)script\.js$/i.test(file.path)) || files.find((file) => /\.js$/i.test(file.path));
  const html = input.files ? (htmlFile?.content || '') : (input.html !== undefined ? input.html : existing.html);
  const css = input.files ? (cssFile?.content || '') : (input.css !== undefined ? input.css : existing.css);
  const js = input.files ? (jsFile?.content || '') : (input.js !== undefined ? input.js : existingSite.js);
  if (!input.files) {
    if (input.html !== undefined) {
      const index = files.findIndex((file) => /\.html?$/i.test(file.path));
      if (index >= 0) files[index] = { ...files[index], content: html }; else files.push({ path: 'index.html', content: html });
    }
    if (input.css !== undefined) {
      const index = files.findIndex((file) => /\.css$/i.test(file.path));
      if (index >= 0) files[index] = { ...files[index], content: css }; else files.push({ path: 'styles.css', content: css });
    }
    if (input.js !== undefined) {
      const index = files.findIndex((file) => /\.js$/i.test(file.path));
      if (index >= 0) files[index] = { ...files[index], content: js }; else files.push({ path: 'script.js', content: js });
    }
  }
  const history = input.history !== undefined ? normalizeWorkspaceHistory(input.history) : (existingSite.history || []);
  if (!html.trim()) return { ok: false, code: 400, error: 'HTML content cannot be empty.' };
  if (html.length > MAX_HTML_CHARS || css.length > MAX_CSS_CHARS || js.length > MAX_JS_CHARS) return { ok: false, code: 400, error: 'Website files exceed maximum allowed size.' };
  const storedJs = encodeWorkspaceScript(js, files, history);
  if (storedJs.length > 500000) return { ok: false, code: 400, error: 'Workspace manifest exceeds the storage limit.' };

  const updated = await sql.query(
    `UPDATE generated_sites
     SET title=$1, description=$2, html=$3, css=$4, js=$5, updated_at=$6
     WHERE site_id=$7 AND owner_user_id=$8
     RETURNING site_id,owner_user_id,title,description,html,css,js,created_at,updated_at`,
    [title, description, html, css, storedJs, Date.now(), input.siteId, input.ownerUserId]
  ) as GeneratedSiteRow[];
  if (!updated[0]) return { ok: false, code: 403, error: 'You do not have permission to edit this website.' };
  return { ok: true, site: rowToGeneratedSite(updated[0], input.origin || '') };
}

export async function neonDeleteGeneratedSite(
  siteId: string,
  ownerUserId: string
): Promise<{ ok: true } | { ok: false; code: 400 | 403 | 404; error: string }> {
  if (!isValidSiteId(siteId)) return { ok: false, code: 400, error: 'Invalid site ID.' };
  const sql = getSql();
  await ensureSchema(sql);
  const deleted = await sql.query(
    'DELETE FROM generated_sites WHERE site_id=$1 AND owner_user_id=$2 RETURNING site_id',
    [siteId, ownerUserId]
  ) as Array<{ site_id: string }>;
  if (deleted[0]) return { ok: true };
  const rows = await sql.query('SELECT owner_user_id FROM generated_sites WHERE site_id=$1', [siteId]) as Array<{ owner_user_id: string }>;
  if (!rows[0]) return { ok: false, code: 404, error: 'Website not found.' };
  return { ok: false, code: 403, error: 'You do not have permission to delete this website.' };
}

function escapeHtmlText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function assemblePreviewDocument(site: {
  title: string;
  html: string;
  css?: string;
  js?: string;
  files?: WorkspaceFile[];
}): string {
  const rawHtml = (site.html || '').trim();
  const extraCss = (site.files || []).filter((file) => /\.css$/i.test(file.path) && file.content !== site.css).map((file) => file.content).join('\n');
  const extraJs = (site.files || []).filter((file) => /\.js$/i.test(file.path) && file.content !== site.js).map((file) => file.content).join('\n');
  const css = [site.css || '', extraCss].filter(Boolean).join('\n').trim();
  const js = [extraJs, site.js || ''].filter(Boolean).join('\n').trim();
  const styleBlock = css ? `<style>\n${css}\n</style>` : '';
  const scriptBlock = js ? `<script>\n${js}\n</script>` : '';
  if (/<html[\s>]/i.test(rawHtml)) {
    let doc = rawHtml;
    if (styleBlock) {
      doc = /<\/head>/i.test(doc) ? doc.replace(/<\/head>/i, `${styleBlock}\n</head>`) : `${styleBlock}\n${doc}`;
    }
    if (scriptBlock) {
      doc = /<\/body>/i.test(doc) ? doc.replace(/<\/body>/i, `${scriptBlock}\n</body>`) : `${doc}\n${scriptBlock}`;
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
