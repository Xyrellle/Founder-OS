-- Phase 2: decisions, notes, project_links, checkpoints, tasks

CREATE TABLE decisions (
  id TEXT PRIMARY KEY NOT NULL,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  decision TEXT NOT NULL,
  rationale TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('CURRENT', 'SUPERSEDED')),
  decided_at TEXT NOT NULL,
  supersedes_decision_id TEXT REFERENCES decisions(id),
  created_at TEXT NOT NULL
);

CREATE INDEX idx_decisions_project ON decisions(project_id);
CREATE INDEX idx_decisions_project_status ON decisions(project_id, status);

CREATE TABLE notes (
  id TEXT PRIMARY KEY NOT NULL,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT,
  body TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('NOTE', 'RESEARCH')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_notes_project ON notes(project_id);

CREATE TABLE project_links (
  id TEXT PRIMARY KEY NOT NULL,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN (
    'CHATGPT_PROJECT',
    'CHATGPT_CONVERSATION',
    'GITHUB_REPOSITORY',
    'GITHUB_PULL_REQUEST',
    'FIGMA',
    'RAILWAY',
    'SUPABASE',
    'DEPLOYMENT',
    'DOCUMENTATION',
    'WEBSITE',
    'OTHER'
  )),
  label TEXT,
  url TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_project_links_project ON project_links(project_id);

CREATE TABLE checkpoints (
  id TEXT PRIMARY KEY NOT NULL,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  summary TEXT NOT NULL DEFAULT '',
  last_verified_state TEXT NOT NULL DEFAULT '',
  current_decision_summary TEXT NOT NULL DEFAULT '',
  unresolved_items TEXT NOT NULL DEFAULT '',
  exact_next_action TEXT NOT NULL DEFAULT '',
  checkpoint_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_checkpoints_project_at ON checkpoints(project_id, checkpoint_at DESC);

CREATE TABLE tasks (
  id TEXT PRIMARY KEY NOT NULL,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('OPEN', 'DONE')),
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  completed_at TEXT
);

CREATE INDEX idx_tasks_project_position ON tasks(project_id, position);
