import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken } from '@/lib/auth-crypto';
import { neonGetSubscriberFromSession } from '@/lib/neon-admin-store';
import { neonGetGeneratedSite } from '@/lib/neon-sites-store';
import { runWorkspaceCommand } from '@/lib/site-workspace-tools';

export const runtime = 'nodejs';

export async function POST(req: NextRequest, context: { params: Promise<{ siteId: string }> }) {
  const token = req.cookies.get('hoziana_subscriber_session')?.value || extractBearerToken(req.headers.get('authorization'));
  const subscriber = await neonGetSubscriberFromSession(token);
  if (!subscriber) return NextResponse.json({ error: 'Sign in to use the project command runner.' }, { status: 401 });

  const { siteId } = await context.params;
  const site = await neonGetGeneratedSite(siteId);
  if (!site) return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
  if (site.ownerUserId !== subscriber.userId) return NextResponse.json({ error: 'You do not own this project.' }, { status: 403 });

  let body: { command?: string; files?: Array<{ path: string; content: string }> };
  try { body = await req.json() as typeof body; }
  catch { return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 }); }
  if (typeof body.command !== 'string' || body.command.length > 300) return NextResponse.json({ error: 'Enter a command of up to 300 characters.' }, { status: 400 });

  const savedFiles = site.files?.length ? site.files : [
    { path: 'index.html', content: site.html },
    { path: 'styles.css', content: site.css },
    { path: 'script.js', content: site.js },
  ];
  const files = Array.isArray(body.files) ? body.files.filter((file) => file && typeof file.path === 'string' && typeof file.content === 'string').slice(0, 30) : savedFiles;
  if (!files.length || files.reduce((sum, file) => sum + file.content.length, 0) > 400000 || files.some((file) => file.path.length > 160 || file.content.length > 100000)) return NextResponse.json({ error: 'Workspace files exceed the supported file or size limits.' }, { status: 400 });
  const result = runWorkspaceCommand(body.command, files, site.previewPath);
  return NextResponse.json({ result });
}
