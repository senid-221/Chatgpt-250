import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken } from '@/lib/auth-crypto';
import { neonGetSubscriberFromSession } from '@/lib/neon-admin-store';
import {
  isValidSiteId,
  resolveRequestOrigin,
  neonDeleteGeneratedSite,
  neonGetGeneratedSite,
  neonUpdateGeneratedSite,
} from '@/lib/neon-sites-store';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ siteId: string }> }
) {
  const { siteId } = await context.params;
  if (!isValidSiteId(siteId)) {
    return NextResponse.json({ error: 'Invalid site ID.' }, { status: 400 });
  }

  const origin = resolveRequestOrigin(req.headers, req.nextUrl.origin);
  let site: Awaited<ReturnType<typeof neonGetGeneratedSite>>;
  try { site = await neonGetGeneratedSite(siteId, { origin }); } catch (error) {
    console.error('Generated site Neon read failed:', error);
    return NextResponse.json({ error: 'Unable to load website. Check Neon DATABASE_URL and database schema.' }, { status: 500 });
  }
  if (!site) {
    return NextResponse.json({ error: 'Website not found.' }, { status: 404 });
  }

feature/advanced-ai-image-backend
  const token = req.cookies.get('hoziana_subscriber_session')?.value || extractBearerToken(req.headers.get('authorization'));
  const subscriber = verifyUserSessionToken(token);
=======
  const token = extractBearerToken(req.headers.get('authorization'));
  const subscriber = await neonGetSubscriberFromSession(token);
 main
  const isOwner = Boolean(subscriber && subscriber.userId === site.ownerUserId);

  return NextResponse.json({
    site: {
      siteId: site.siteId,
      title: site.title,
      description: site.description,
      html: site.html,
      css: site.css,
      js: site.js,
      previewPath: site.previewPath,
      editorPath: site.editorPath,
      previewUrl: site.previewUrl,
      editorUrl: site.editorUrl,
      createdAt: site.createdAt,
      updatedAt: site.updatedAt,
    },
    isOwner,
  });
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ siteId: string }> }
) {
 feature/advanced-ai-image-backend
  const token = req.cookies.get('hoziana_subscriber_session')?.value || extractBearerToken(req.headers.get('authorization'));
  const subscriber = verifyUserSessionToken(token);
=======
  const token = extractBearerToken(req.headers.get('authorization'));
  const subscriber = await neonGetSubscriberFromSession(token); main
  if (!subscriber) {
    return NextResponse.json(
      { error: 'Sign in with your User ID & Password to save changes.' },
      { status: 401 }
    );
  }

  const { siteId } = await context.params;
  let body: {
    title?: string;
    description?: string;
    html?: string;
    css?: string;
    js?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const origin = resolveRequestOrigin(req.headers, req.nextUrl.origin);
  let result: Awaited<ReturnType<typeof neonUpdateGeneratedSite>>;
  try { result = await neonUpdateGeneratedSite({
    siteId,
    ownerUserId: subscriber.userId,
    title: typeof body.title === 'string' ? body.title : undefined,
    description: typeof body.description === 'string' ? body.description : undefined,
    html: typeof body.html === 'string' ? body.html : undefined,
    css: typeof body.css === 'string' ? body.css : undefined,
    js: typeof body.js === 'string' ? body.js : undefined,
    origin,
  }); } catch (error) {
    console.error('Generated site Neon update failed:', error);
    return NextResponse.json({ error: 'Unable to save website. Check Neon DATABASE_URL and database schema.' }, { status: 500 });
  }

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.code });
  }

  return NextResponse.json({
    site: {
      siteId: result.site.siteId,
      title: result.site.title,
      description: result.site.description,
      html: result.site.html,
      css: result.site.css,
      js: result.site.js,
      previewPath: result.site.previewPath,
      editorPath: result.site.editorPath,
      previewUrl: result.site.previewUrl,
      editorUrl: result.site.editorUrl,
      createdAt: result.site.createdAt,
      updatedAt: result.site.updatedAt,
    },
  });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ siteId: string }> }
) {
feature/advanced-ai-image-backend
  const token = req.cookies.get('hoziana_subscriber_session')?.value || extractBearerToken(req.headers.get('authorization'));
  const subscriber = verifyUserSessionToken(token);
=======
  const token = extractBearerToken(req.headers.get('authorization'));
  const subscriber = await neonGetSubscriberFromSession(token); main
  if (!subscriber) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { siteId } = await context.params;
  let result: Awaited<ReturnType<typeof neonDeleteGeneratedSite>>;
  try { result = await neonDeleteGeneratedSite(siteId, subscriber.userId); } catch (error) {
    console.error('Generated site Neon deletion failed:', error);
    return NextResponse.json({ error: 'Unable to delete website. Check Neon DATABASE_URL and database schema.' }, { status: 500 });
  }
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.code });
  }

  return NextResponse.json({ deleted: true });
}
