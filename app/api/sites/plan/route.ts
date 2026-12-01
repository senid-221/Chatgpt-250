import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken } from '@/lib/auth-crypto';
import { neonGetSubscriberFromSession } from '@/lib/neon-admin-store';
import { getGeminiClient } from '@/lib/gemini';
import { getAlibabaApiKey, getAlibabaEndpoint, getOpenAIApiKey, getOpenAIEndpoint, getProviderAvailability, selectPrimaryChatProvider } from '@/lib/external-ai-tools';
import { neonCreateGeneratedSite, resolveRequestOrigin } from '@/lib/neon-sites-store';

export const runtime = 'nodejs';
export const maxDuration = 60;

type PlannerTask = { title: string; description: string; phase: string; priority: 'high' | 'medium' | 'low' };
type ProjectFile = { path: string; purpose: string; content: string };
type PlannerResult = { title: string; description: string; architecture: { overview: string; frontend: string[]; backend: string[]; data: string[]; security: string[] }; tasks: PlannerTask[]; files: ProjectFile[]; codeReview: { score: number; summary: string; findings: string[]; tests: string[] } };

function parsePlannerResponse(raw: string): PlannerResult | null {
  const fence = String.fromCharCode(96).repeat(3);
  const fenced = raw.trim().match(new RegExp(fence + '(?:json)?\\s*([\\s\\S]*?)' + fence, 'i'));
  const candidate = fenced ? fenced[1].trim() : raw.trim();
  try {
    const parsed = JSON.parse(candidate) as PlannerResult;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.title !== 'string' || typeof parsed.description !== 'string') return null;
    if (!parsed.architecture || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.files) || !parsed.codeReview) return null;
    return parsed;
  } catch {
    const start = candidate.indexOf('{'); const end = candidate.lastIndexOf('}');
    if (start < 0 || end <= start) return null;
    try { const parsed = JSON.parse(candidate.slice(start, end + 1)) as PlannerResult; return parsed && typeof parsed.title === 'string' && Array.isArray(parsed.tasks) && Array.isArray(parsed.files) ? parsed : null; } catch { return null; }
  }
}

export async function POST(req: NextRequest) {
  const token = req.cookies.get('hoziana_subscriber_session')?.value || extractBearerToken(req.headers.get('authorization'));
  const subscriber = await neonGetSubscriberFromSession(token);
  if (!subscriber) return NextResponse.json({ error: 'Injira muri konti ya Hoziana kugira ngo ukoreshe Project Planner.' }, { status: 401 });
  let body: { brief?: string; projectType?: string; preferredStack?: string };
  try { body = await req.json() as typeof body; } catch { return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 }); }
  const brief = typeof body.brief === 'string' ? body.brief.trim().slice(0, 6000) : '';
  if (brief.length < 12) return NextResponse.json({ error: 'Sobanura umushinga mu magambo nibura 12 kugira ngo agent iwutegure neza.' }, { status: 400 });
  const projectType = typeof body.projectType === 'string' ? body.projectType.trim().slice(0, 80) : 'Website / web application';
  const preferredStack = typeof body.preferredStack === 'string' ? body.preferredStack.trim().slice(0, 120) : 'HTML, CSS and vanilla JavaScript';
  const availability = getProviderAvailability();
  const provider = selectPrimaryChatProvider({ availability, userText: brief });
  if (provider === 'none') return NextResponse.json({ error: 'Nta AI provider API key iri configured kuri server.' }, { status: 503 });

  const systemPrompt = [
    'You are Hoziana Autonomous Project Planner, a senior product architect, full-stack engineer and pragmatic code reviewer.',
    'Turn the brief into a buildable, secure and maintainable project. Ask no questions; make reasonable assumptions and list them in architecture.overview.',
    'Return ONLY valid JSON with keys title, description, architecture {overview,frontend[],backend[],data[],security[]}, tasks[], files[], codeReview {score,summary,findings[],tests[]}.',
    'Each task has title, description, phase and priority (high|medium|low). Provide 5-10 actionable tasks in execution order.',
    'Each file has path, purpose and complete content. Create index.html, styles.css and script.js as complete working starter files, each under 50000 characters.',
    'HTML must reference styles.css and script.js. Make the starter site visibly reflect the requested product and audience.',
    'Use semantic accessible markup, responsive CSS, keyboard-friendly interactions and reduced-motion support.',
    'Do not use external dependencies, remote scripts, trackers, eval, fake backend integrations or secrets. Demo forms must clearly state they do not submit data.',
    'Architecture must distinguish implemented starter functionality from future backend work. Do not claim tests were executed; list concrete tests to run.',
    'Avoid unsupported framework-specific code because the editor runs static HTML/CSS/JS.'
  ].join(' ');
  const userPrompt = 'Project type: ' + projectType + '\nPreferred stack: ' + preferredStack + '\nUser requirements:\n' + brief + '\n\nProduce architecture, ordered implementation plan, complete starter files and static code review.';
  let raw = '';
  try {
    if (provider === 'gemini') {
      const response = await getGeminiClient().models.generateContent({ model: 'gemini-3.5-flash', contents: userPrompt, config: { systemInstruction: systemPrompt, responseMimeType: 'application/json' } });
      raw = response.text || '';
    } else {
      const endpoint = provider === 'openai' ? getOpenAIEndpoint() : getAlibabaEndpoint(availability.alibabaRegion);
      const apiKey = provider === 'openai' ? getOpenAIApiKey() : getAlibabaApiKey();
      const model = provider === 'openai' ? 'gpt-4o-mini' : 'qwen-plus';
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey }, body: JSON.stringify({ model, messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }], temperature: 0.35 }), signal: AbortSignal.timeout(55000) });
      const data = await response.json().catch(() => ({})) as { choices?: Array<{ message?: { content?: string } }>; error?: { message?: string } };
      if (!response.ok) return NextResponse.json({ error: data.error?.message || 'AI Project Planner request failed.' }, { status: 502 });
      raw = data.choices?.[0]?.message?.content || '';
    }
  } catch (error) {
    console.error('Hoziana project planner provider error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Project planning failed.' }, { status: 502 });
  }
  const plan = parsePlannerResponse(raw);
  if (!plan || !Array.isArray(plan.files) || !plan.files.length) return NextResponse.json({ error: 'AI ntiyagaruye project plan na files byujuje ibisabwa. Ongera ugerageze.' }, { status: 502 });
  const normalizedFiles = plan.files.filter((file) => file && typeof file.path === 'string' && typeof file.content === 'string').slice(0, 12).map((file) => ({ path: file.path.split('/').filter((part) => part && part !== '.' && part !== '..').join('/').replace(/[^a-zA-Z0-9._/-]/g, '-'), purpose: typeof file.purpose === 'string' ? file.purpose.slice(0, 240) : '', content: file.content.slice(0, 50000) }));
  const htmlFile = normalizedFiles.find((file) => /(^|\/)index\.html$/i.test(file.path)) || normalizedFiles.find((file) => /\.html?$/i.test(file.path));
  const cssFile = normalizedFiles.find((file) => /\.css$/i.test(file.path));
  const jsFile = normalizedFiles.find((file) => /\.js$/i.test(file.path));
  if (!htmlFile?.content.trim()) return NextResponse.json({ error: 'Project planner ntiyatanze HTML starter file.' }, { status: 502 });
  if (normalizedFiles.some((file) => !file.path || file.path.length > 120)) return NextResponse.json({ error: 'AI yatanze file path itemewe.' }, { status: 502 });
  try {
    const saved = await neonCreateGeneratedSite({ ownerUserId: subscriber.userId, title: plan.title.trim().slice(0, 120) || 'Hoziana Project', description: plan.description.slice(0, 400), html: htmlFile.content, css: cssFile?.content || '', js: jsFile?.content || '', files: normalizedFiles.map(({ path, content }) => ({ path, content })), origin: resolveRequestOrigin(req.headers, req.nextUrl.origin) });
    if (!saved.ok) return NextResponse.json({ error: saved.error }, { status: 400 });
    return NextResponse.json({ plan: { title: plan.title, description: plan.description, architecture: { overview: String(plan.architecture?.overview || ''), frontend: Array.isArray(plan.architecture?.frontend) ? plan.architecture.frontend.slice(0, 12) : [], backend: Array.isArray(plan.architecture?.backend) ? plan.architecture.backend.slice(0, 12) : [], data: Array.isArray(plan.architecture?.data) ? plan.architecture.data.slice(0, 12) : [], security: Array.isArray(plan.architecture?.security) ? plan.architecture.security.slice(0, 12) : [] }, tasks: Array.isArray(plan.tasks) ? plan.tasks.filter((task) => task && typeof task.title === 'string' && typeof task.description === 'string').slice(0, 15).map((task) => ({ title: task.title.slice(0, 160), description: task.description.slice(0, 600), phase: String(task.phase || 'Implementation').slice(0, 80), priority: task.priority === 'high' || task.priority === 'low' ? task.priority : 'medium' })) : [], files: normalizedFiles.map(({ path, purpose, content }) => ({ path, purpose, content })), codeReview: { score: Math.max(0, Math.min(100, Number(plan.codeReview?.score) || 0)), summary: String(plan.codeReview?.summary || 'Static review generated.'), findings: Array.isArray(plan.codeReview?.findings) ? plan.codeReview.findings.filter((item) => typeof item === 'string').slice(0, 12) : [], tests: Array.isArray(plan.codeReview?.tests) ? plan.codeReview.tests.filter((item) => typeof item === 'string').slice(0, 12) : [] } }, site: saved.site, message: 'Project plan yakozwe kandi starter website yabitswe muri Hoziana Studio.' }, { status: 201 });
  } catch (error) {
    console.error('Hoziana project planner save failed:', error);
    return NextResponse.json({ error: 'Project plan yakozwe ariko starter files ntizabitswe. Ongera ugerageze.' }, { status: 500 });
  }
}