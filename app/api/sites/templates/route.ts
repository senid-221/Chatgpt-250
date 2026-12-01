import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken } from '@/lib/auth-crypto';
import { neonGetSubscriberFromSession } from '@/lib/neon-admin-store';
import { getAllSiteTemplates, getSiteTemplate, listSiteTemplates } from '@/lib/site-templates';
import { neonCreateGeneratedSite, resolveRequestOrigin } from '@/lib/neon-sites-store';

export const runtime = 'nodejs';

export async function GET() {
  return NextResponse.json({ templates: getAllSiteTemplates() }, {
    headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600' },
  });
}

export async function POST(req: NextRequest) {
  const token = req.cookies.get('hoziana_subscriber_session')?.value || extractBearerToken(req.headers.get('authorization'));
  const subscriber = await neonGetSubscriberFromSession(token);
  if (!subscriber) {
    return NextResponse.json({ error: 'Injira muri konti ya Hoziana kugira ngo ukoreshe iyi template.' }, { status: 401 });
  }

  let body: { templateId?: string; title?: string };
  try { body = await req.json() as typeof body; } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }
  const template = getSiteTemplate(typeof body.templateId === 'string' ? body.templateId : '');
  if (!template) return NextResponse.json({ error: 'Template ntiyabonetse.' }, { status: 404 });

  try {
    const result = await neonCreateGeneratedSite({
      ownerUserId: subscriber.userId,
      title: typeof body.title === 'string' && body.title.trim() ? body.title.trim() : template.name,
      description: template.description,
      html: template.html,
      css: template.css,
      js: template.js,
      origin: resolveRequestOrigin(req.headers, req.nextUrl.origin),
    });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ site: result.site }, { status: 201 });
  } catch (error) {
    console.error('Template website creation failed:', error);
    return NextResponse.json({ error: 'Ntibyashobotse gukora website. Ongera ugerageze nyuma.' }, { status: 500 });
  }
}
