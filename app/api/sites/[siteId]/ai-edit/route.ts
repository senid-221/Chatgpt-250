import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken } from '@/lib/auth-crypto';
import { neonGetSubscriberFromSession } from '@/lib/neon-admin-store';
import { getGeminiClient } from '@/lib/gemini';
import {
  getAlibabaApiKey,
  getAlibabaEndpoint,
  getOpenAIApiKey,
  getOpenAIEndpoint,
  getProviderAvailability,
  selectPrimaryChatProvider,
} from '@/lib/external-ai-tools';
import {
  isValidSiteId,
  resolveRequestOrigin,
  neonGetGeneratedSite,
  neonUpdateGeneratedSite,
} from '@/lib/neon-sites-store';

interface AiEditPayload {
  title?: string;
  html?: string;
  css?: string;
  js?: string;
  summary?: string;
}

function parseJsonResponse(raw: string): AiEditPayload | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as AiEditPayload;
  } catch {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as AiEditPayload;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function POST(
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
      { error: 'Sign in with your User ID & Password to use AI editing.' },
      { status: 401 }
    );
  }

  const { siteId } = await context.params;
  if (!isValidSiteId(siteId)) {
    return NextResponse.json({ error: 'Invalid site ID.' }, { status: 400 });
  }

  const origin = resolveRequestOrigin(req.headers, req.nextUrl.origin);
  let existing: Awaited<ReturnType<typeof neonGetGeneratedSite>>;
  try {
    existing = await neonGetGeneratedSite(siteId, { origin });
  } catch (error) {
    console.error('AI editor Neon read failed:', error);
    return NextResponse.json({ error: 'Unable to load website from persistent storage.' }, { status: 500 });
  }
  if (!existing) {
    return NextResponse.json({ error: 'Website not found.' }, { status: 404 });
  }
  if (existing.ownerUserId !== subscriber.userId) {
    return NextResponse.json(
      { error: 'You do not have permission to edit this website.' },
      { status: 403 }
    );
  }

  let body: { instruction?: string; html?: string; css?: string; js?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 });
  }

  const instruction = typeof body.instruction === 'string' ? body.instruction.trim().slice(0, 2000) : '';
  if (!instruction) {
    return NextResponse.json({ error: 'Edit instruction is required.' }, { status: 400 });
  }

  const currentHtml = typeof body.html === 'string' ? body.html : existing.html;
  const currentCss = typeof body.css === 'string' ? body.css : existing.css;
  const currentJs = typeof body.js === 'string' ? body.js : existing.js;

  const systemPrompt =
    'You are an expert web developer editing an existing HTML/CSS/JS website. Return ONLY a valid JSON object with keys: "title" (string), "html" (string), "css" (string), "js" (string), and "summary" (short 1-sentence change note). Do not include markdown prose outside JSON.';

  const userPrompt = `Apply this change request: "${instruction}"

Current Title: ${existing.title}
Current HTML:
\`\`\`html
${currentHtml}
\`\`\`

Current CSS:
\`\`\`css
${currentCss}
\`\`\`

Current JS:
\`\`\`js
${currentJs}
\`\`\``;

  const availability = getProviderAvailability();
  const provider = selectPrimaryChatProvider({ availability, userText: instruction });
  if (provider === 'none') {
    return NextResponse.json(
      { error: 'No AI provider API key is configured on the server.' },
      { status: 500 }
    );
  }

  let rawModelText = '';
  try {
    if (provider === 'gemini') {
      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: userPrompt,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: 'application/json',
        },
      });
      rawModelText = response.text || '';
    } else {
      const endpoint =
        provider === 'openai'
          ? getOpenAIEndpoint()
          : getAlibabaEndpoint(availability.alibabaRegion);
      const apiKey = provider === 'openai' ? getOpenAIApiKey() : getAlibabaApiKey();
      const model = provider === 'openai' ? 'gpt-4o-mini' : 'qwen-plus';
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(45000),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        choices?: Array<{ message?: { content?: string } }>;
        error?: { message?: string };
      };
      if (!resp.ok) {
        return NextResponse.json(
          { error: data.error?.message || 'AI edit request failed.' },
          { status: 502 }
        );
      }
      rawModelText = data.choices?.[0]?.message?.content || '';
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'AI edit request failed.' },
      { status: 500 }
    );
  }

  const parsed = parseJsonResponse(rawModelText);
  if (!parsed || typeof parsed.html !== 'string' || !parsed.html.trim()) {
    return NextResponse.json(
      { error: 'AI did not return valid updated website files. Please rephrase your instruction.' },
      { status: 502 }
    );
  }

  let saved: Awaited<ReturnType<typeof neonUpdateGeneratedSite>>;
  try {
    saved = await neonUpdateGeneratedSite({
    siteId,
    ownerUserId: subscriber.userId,
    title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title : existing.title,
    html: parsed.html,
    css: typeof parsed.css === 'string' ? parsed.css : currentCss,
    js: typeof parsed.js === 'string' ? parsed.js : currentJs,
    origin,
    });
  } catch (error) {
    console.error('AI editor Neon save failed:', error);
    return NextResponse.json({ error: 'Unable to save website to persistent storage.' }, { status: 500 });
  }

  if (!saved.ok) {
    return NextResponse.json({ error: saved.error }, { status: saved.code });
  }

  return NextResponse.json({
    summary: parsed.summary || 'Website updated with AI.',
    site: {
      siteId: saved.site.siteId,
      title: saved.site.title,
      description: saved.site.description,
      html: saved.site.html,
      css: saved.site.css,
      js: saved.site.js,
      previewPath: saved.site.previewPath,
      editorPath: saved.site.editorPath,
      previewUrl: saved.site.previewUrl,
      editorUrl: saved.site.editorUrl,
      createdAt: saved.site.createdAt,
      updatedAt: saved.site.updatedAt,
    },
  });
}
