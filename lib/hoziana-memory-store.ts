import { neon } from '@neondatabase/serverless';

type JsonValue = Record<string, unknown> | unknown[];

function db() {
  const url = (process.env.DATABASE_URL || '').trim();
  if (!url) throw new Error('DATABASE_URL is not configured.');
  return neon(url);
}

function cleanText(value: unknown, max = 4000): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
function cleanJson(value: unknown, fallback: JsonValue): JsonValue {
  if (value === undefined || value === null) return fallback;
  const encoded = JSON.stringify(value);
  if (!encoded || encoded.length > 50000) return fallback;
  try { return JSON.parse(encoded) as JsonValue; } catch { return fallback; }
}

export async function getHozianaMemory(ownerUserId: string, projectId?: string, conversationId?: string) {
  const sql = db();
  const [tasks, projects, conversations] = await Promise.all([
    sql`SELECT task_id, project_id, conversation_id, title, summary, status, progress, current_step, next_steps, context, started_at, updated_at, completed_at
         FROM hoziana_tasks WHERE owner_user_id = ${ownerUserId}
         AND (${projectId || null}::text IS NULL OR project_id = ${projectId || null})
         ORDER BY updated_at DESC LIMIT 30`,
    sql`SELECT project_id, project_name, summary, architecture, decisions, files, checkpoints, active_task_id, updated_at
         FROM hoziana_project_memory WHERE owner_user_id = ${ownerUserId}
         AND (${projectId || null}::text IS NULL OR project_id = ${projectId || null})
         ORDER BY updated_at DESC LIMIT 20`,
    sql`SELECT conversation_id, project_id, title, summary, key_facts, open_loops, last_message_at, updated_at
         FROM hoziana_conversation_memory WHERE owner_user_id = ${ownerUserId}
         AND (${conversationId || null}::text IS NULL OR conversation_id = ${conversationId || null})
         ORDER BY updated_at DESC LIMIT 10`,
  ]);
  return { tasks, projects, conversations };
}

export async function saveHozianaMemory(ownerUserId: string, input: Record<string, unknown>) {
  const sql = db();
  const now = Date.now();
  const kind = cleanText(input.kind, 20);
  if (kind === 'task') {
    const taskId = cleanText(input.taskId, 120);
    const title = cleanText(input.title, 240);
    if (!taskId || !title) throw new Error('taskId and title are required.');
    const status = ['planned','in_progress','blocked','paused','completed','cancelled'].includes(String(input.status))
      ? String(input.status) : 'in_progress';
    const progress = Math.max(0, Math.min(100, Number(input.progress) || 0));
    const nextSteps = cleanJson(input.nextSteps, []);
    const context = cleanJson(input.context, {});
    await sql`INSERT INTO hoziana_tasks
      (task_id, owner_user_id, project_id, conversation_id, title, summary, status, progress, current_step, next_steps, context, started_at, updated_at, completed_at)
      VALUES (${taskId}, ${ownerUserId}, ${cleanText(input.projectId,120) || null}, ${cleanText(input.conversationId,120) || null},
      ${title}, ${cleanText(input.summary,4000)}, ${status}, ${progress}, ${cleanText(input.currentStep,1000)},
      ${JSON.stringify(nextSteps)}::jsonb, ${JSON.stringify(context)}::jsonb, ${Number(input.startedAt) || now}, ${now},
      ${status === 'completed' ? now : null})
      ON CONFLICT (task_id) DO UPDATE SET
      title=EXCLUDED.title, summary=EXCLUDED.summary, status=EXCLUDED.status, progress=EXCLUDED.progress,
      current_step=EXCLUDED.current_step, next_steps=EXCLUDED.next_steps, context=EXCLUDED.context,
      project_id=EXCLUDED.project_id, conversation_id=EXCLUDED.conversation_id, updated_at=EXCLUDED.updated_at,
      completed_at=EXCLUDED.completed_at
      WHERE hoziana_tasks.owner_user_id = EXCLUDED.owner_user_id`;
    return { ok: true, kind };
  }
  if (kind === 'project') {
    const projectId = cleanText(input.projectId,120);
    const projectName = cleanText(input.projectName,240);
    if (!projectId || !projectName) throw new Error('projectId and projectName are required.');
    await sql`INSERT INTO hoziana_project_memory
      (memory_id, owner_user_id, project_id, project_name, summary, architecture, decisions, files, checkpoints, active_task_id, updated_at)
      VALUES (${'pm_'+projectId+'_'+ownerUserId}, ${ownerUserId}, ${projectId}, ${projectName}, ${cleanText(input.summary,8000)},
      ${JSON.stringify(cleanJson(input.architecture, {}))}::jsonb, ${JSON.stringify(cleanJson(input.decisions, []))}::jsonb,
      ${JSON.stringify(cleanJson(input.files, []))}::jsonb, ${JSON.stringify(cleanJson(input.checkpoints, []))}::jsonb,
      ${cleanText(input.activeTaskId,120) || null}, ${now})
      ON CONFLICT (owner_user_id, project_id) DO UPDATE SET project_name=EXCLUDED.project_name,
      summary=COALESCE(NULLIF(EXCLUDED.summary, ''), hoziana_project_memory.summary),
      architecture=CASE WHEN EXCLUDED.architecture = '{}'::jsonb THEN hoziana_project_memory.architecture ELSE EXCLUDED.architecture END,
      decisions=CASE WHEN EXCLUDED.decisions = '[]'::jsonb THEN hoziana_project_memory.decisions ELSE EXCLUDED.decisions END,
      files=CASE WHEN EXCLUDED.files = '[]'::jsonb THEN hoziana_project_memory.files ELSE EXCLUDED.files END,
      checkpoints=CASE WHEN EXCLUDED.checkpoints = '[]'::jsonb THEN hoziana_project_memory.checkpoints ELSE EXCLUDED.checkpoints END,
      active_task_id=COALESCE(EXCLUDED.active_task_id, hoziana_project_memory.active_task_id), updated_at=EXCLUDED.updated_at`;
    return { ok: true, kind };
  }
  if (kind === 'conversation') {
    const conversationId = cleanText(input.conversationId,120);
    if (!conversationId) throw new Error('conversationId is required.');
    await sql`INSERT INTO hoziana_conversation_memory
      (memory_id, owner_user_id, conversation_id, project_id, title, summary, key_facts, open_loops, last_message_at, updated_at)
      VALUES (${'cm_'+conversationId+'_'+ownerUserId}, ${ownerUserId}, ${conversationId}, ${cleanText(input.projectId,120) || null},
      ${cleanText(input.title,240)}, ${cleanText(input.summary,8000)}, ${JSON.stringify(cleanJson(input.keyFacts, []))}::jsonb,
      ${JSON.stringify(cleanJson(input.openLoops, []))}::jsonb, ${Number(input.lastMessageAt) || now}, ${now})
      ON CONFLICT (owner_user_id, conversation_id) DO UPDATE SET project_id=EXCLUDED.project_id,
      title=EXCLUDED.title, summary=EXCLUDED.summary, key_facts=EXCLUDED.key_facts, open_loops=EXCLUDED.open_loops,
      last_message_at=EXCLUDED.last_message_at, updated_at=EXCLUDED.updated_at`;
    return { ok: true, kind };
  }
  throw new Error('Unsupported memory kind.');
}

export async function buildHozianaMemoryContext(ownerUserId: string, projectId?: string, conversationId?: string) {
  const memory = await getHozianaMemory(ownerUserId, projectId, conversationId);
  const compact = {
    active_and_recent_tasks: memory.tasks.slice(0, 12),
    project_context: memory.projects.slice(0, 5),
    conversation_context: memory.conversations.slice(0, 3),
  };
  return JSON.stringify(compact).slice(0, 24000);
}
