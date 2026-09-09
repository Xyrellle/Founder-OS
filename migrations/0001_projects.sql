-- Phase 1: projects table only
CREATE TABLE projects (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  objective TEXT NOT NULL DEFAULT '',
  short_description TEXT NOT NULL DEFAULT '',
  lifecycle_state TEXT NOT NULL DEFAULT 'WAITING'
    CHECK (lifecycle_state IN (
      'WAITING', 'PLANNING', 'ACTIVE', 'ONGOING',
      'EXPERIMENTAL', 'PAUSED', 'CLOSED'
    )),
  priority TEXT NOT NULL DEFAULT 'NORMAL'
    CHECK (priority IN ('HIGH', 'NORMAL', 'LOW')),
  current_state TEXT NOT NULL DEFAULT '',
  blocker TEXT NOT NULL DEFAULT '',
  needs_attention INTEGER NOT NULL DEFAULT 0
    CHECK (needs_attention IN (0, 1)),
  next_action TEXT NOT NULL DEFAULT '',
  category TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  paused_at TEXT,
  closed_at TEXT
);

CREATE INDEX idx_projects_lifecycle ON projects(lifecycle_state);
CREATE INDEX idx_projects_priority ON projects(priority);
CREATE INDEX idx_projects_needs_attention ON projects(needs_attention);
CREATE INDEX idx_projects_updated_at ON projects(updated_at);
