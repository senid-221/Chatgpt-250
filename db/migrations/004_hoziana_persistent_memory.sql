-- Hoziana persistent task, project, and conversation memory.
-- Applied to the production Neon branch as schema_migrations version 004_hoziana_persistent_memory.

CREATE TABLE IF NOT EXISTS hoziana_tasks (
  task_id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  project_id TEXT,
  conversation_id TEXT,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('planned','in_progress','blocked','paused','completed','cancelled')),
  progress SMALLINT NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  current_step TEXT NOT NULL DEFAULT '',
  next_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  context JSONB NOT NULL DEFAULT '{}'::jsonb,
  started_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  completed_at BIGINT
);
CREATE INDEX IF NOT EXISTS idx_hoziana_tasks_owner_updated
  ON hoziana_tasks (owner_user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_hoziana_tasks_project_updated
  ON hoziana_tasks (owner_user_id, project_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS hoziana_project_memory (
  memory_id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  project_name TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  architecture JSONB NOT NULL DEFAULT '{}'::jsonb,
  decisions JSONB NOT NULL DEFAULT '[]'::jsonb,
  files JSONB NOT NULL DEFAULT '[]'::jsonb,
  checkpoints JSONB NOT NULL DEFAULT '[]'::jsonb,
  active_task_id TEXT,
  updated_at BIGINT NOT NULL,
  UNIQUE (owner_user_id, project_id)
);
CREATE INDEX IF NOT EXISTS idx_hoziana_project_memory_owner_updated
  ON hoziana_project_memory (owner_user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS hoziana_conversation_memory (
  memory_id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  conversation_id TEXT NOT NULL,
  project_id TEXT,
  title TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  key_facts JSONB NOT NULL DEFAULT '[]'::jsonb,
  open_loops JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_message_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  UNIQUE (owner_user_id, conversation_id)
);
CREATE INDEX IF NOT EXISTS idx_hoziana_conversation_memory_owner_updated
  ON hoziana_conversation_memory (owner_user_id, updated_at DESC);

INSERT INTO schema_migrations (version)
VALUES ('004_hoziana_persistent_memory')
ON CONFLICT (version) DO NOTHING;
