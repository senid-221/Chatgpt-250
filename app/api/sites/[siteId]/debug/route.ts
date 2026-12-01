import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken } from '@/lib/auth-crypto';
import { neonGetSubscriberFromSession } from '@/lib/neon-admin-store';
import { getGeminiClient } from '@/lib/gemini';
import { getAlibabaApiKey, getAlibabaEndpoint, getOpenAIApiKey, getOpenAIEndpoint, getProviderAvailability, selectPrimaryChatProvider } from '@/lib/external-ai-tools';
import { neonGetGeneratedSite } from '@/lib/neon-sites-store';
import type { WorkspaceFile } from '@/lib/types';

export const runtime = 'nodejs';
export const maxDuration = 60;

type DebugResult = { summary: string; severity: 'info' | 'warning' | 'error'; findings: Array<{ title: string; severity: 'info' | 'warning' | 'error'; file: string; line?: number; explanation: string; fix: string }>; fixedFiles?: WorkspaceFile[]; tests: string[] };

function parseResult(raw: string): DebugResult | null {
  const fence = String.fromCharCode(96).repeat(3);
  const match = raw.trim().match(new RegExp(fence + '(?:json)?\\s*([\\s\\S]*?)' + fence, 'i'));
  const candidate = match ? match[1].trim() : raw.trim();
  try { const value = JSON.parse(candidate) as DebugResult; return value && typeof value.summary === 'string' && Array.isArray(value.findings) && Array.isArray(value.tests) ? value : null; }
  catch { const a = candidate.indexOf('{'); const b = candidate.lastIndexOf('}'); if (a < 0 || b <= a) return null; try { const value = JSON.parse(candidate.slice(a,b+1)) as DebugResult; return value && typeof value.summary === 'string' && Array.isArray(value.findings) ? value : null; } catch { return null; } }
}

export async function POST(req: NextRequest, context: { params: Promise<{ siteId: string }> }) {
  const token = req.cookies.get('hoziana_subscriber_session')?.value || extractBearerToken(req.headers.get('authorization'));
  const subscriber = await neonGetSubscriberFromSession(token);
  if (!subscriber) return NextResponse.json({ error: 'Sign in to use the AI debugger.' }, { status: 401 });
  const { siteId } = await context.params;
  const site = await neonGetGeneratedSite(siteId);
  if (!site) return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
  if (site.ownerUserId !== subscriber.userId) return NextResponse.json({ error: 'You do not own this project.' }, { status: 403 });
  let body: { instruction?: string; files?: WorkspaceFile[] };
  try { body = await req.json() as typeof body; } catch { return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 }); }
  const instruction = typeof body.instruction === 'string' ? body.instruction.trim().slice(0, 1600) : 'Find bugs, broken interactions, security risks and responsive issues. Suggest safe fixes.';
  const files = Array.isArray(body.files) ? body.files.filter((file) => file && typeof file.path === 'string' && typeof file.content === 'string').slice(0, 30) : (site.files || []);
  if (!files.length || files.reduce((sum, file) => sum + file.content.length, 0) > 120000) return NextResponse.json({ error: 'Project files are empty or exceed the 120 KB AI debugging context limit.' }, { status: 400 });
  const availability = getProviderAvailability();
  const provider = selectPrimaryChatProvider({ availability, userText: instruction });
  if (provider === 'none') return NextResponse.json({ error: 'No AI provider API key is configured on the server.' }, { status: 503 });
  const system = 'You are Hoziana AI Debugger, a careful senior engineer. Inspect the supplied multi-file project together. Find concrete bugs, missing selectors, unsafe patterns, broken links, runtime errors, accessibility and responsive problems. Do not invent test execution. Return ONLY JSON: {summary:string,severity:info|warning|error,findings:[{title,severity,file,line?,explanation,fix}],fixedFiles?:[{path,content}],tests:[string]}. Provide complete fixedFiles for every file changed, preserving all unrelated behavior. Only return fixedFiles when you can confidently fix a real issue; otherwise omit them. Never add dependencies, external scripts, credentials or fake backend services. Keep each file below 100000 chars.';
  const prompt = 'User debugging request: ' + instruction + '\nProject files:\n' + files.map((file) => 'FILE: ' + file.path + '\n' + file.content).join('\n\n');
  let raw = '';
  try {
    if (provider === 'gemini') {
      const response = await getGeminiClient().models.generateContent({ model: 'gemini-3.5-flash', contents: prompt, config: { systemInstruction: system, responseMimeType: 'application/json' } });
      raw = response.text || '';
    } else {
      const endpoint = provider === 'openai' ? getOpenAIEndpoint() : getAlibabaEndpoint(availability.alibabaRegion);
      const apiKey = provider === 'openai' ? getOpenAIApiKey() : getAlibabaApiKey();
      const model = provider === 'openai' ? 'gpt-4o-mini' : 'qwen-plus';
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey }, body: JSON.stringify({ model, messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }], temperature: 0.2 }), signal: AbortSignal.timeout(55000) });
      const data = await response.json().catch(() => ({})) as { choices?: Array<{ message?: { content?: string } }>; error?: { message?: string } };
      if (!response.ok) return NextResponse.json({ error: data.error?.message || 'AI debugging request failed.' }, { status: 502 });
      raw = data.choices?.[0]?.message?.content || '';
    }
  } catch (error) { console.error('Hoziana AI debugger failed:', error); return NextResponse.json({ error: error instanceof Error ? error.message : 'AI debugging failed.' }, { status: 502 }); }
  const result = parseResult(raw);
  if (!result) return NextResponse.json({ error: 'AI debugger returned an invalid report. Please retry.' }, { status: 502 });
  const safeFixed = Array.isArray(result.fixedFiles) ? result.fixedFiles.filter((file) => file && typeof file.path === 'string' && typeof file.content === 'string' && file.content.length <= 100000 && files.some((original) => original.path === file.path)).slice(0, 30) : undefined;
  return NextResponse.json({ report: { summary: result.summary.slice(0, 1200), severity: ['info','warning','error'].includes(result.severity) ? result.severity : 'info', findings: result.findings.filter((item) => item && typeof item.title === 'string' && typeof item.explanation === 'string').slice(0, 20).map((item) => ({ title: item.title.slice(0, 180), severity: ['info','warning','error'].includes(item.severity) ? item.severity : 'warning', file: String(item.file || '').slice(0, 160), line: Number.isFinite(item.line) ? item.line : undefined, explanation: item.explanation.slice(0, 900), fix: String(item.fix || '').slice(0, 900) })), fixedFiles: safeFixed, tests: Array.isArray(result.tests) ? result.tests.filter((item) => typeof item === 'string').slice(0, 15) : [] } });
}