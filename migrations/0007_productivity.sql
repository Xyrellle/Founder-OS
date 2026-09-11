-- Productivity upgrade: pinned projects, covers, background focal, global notes, inbox

ALTER TABLE projects ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1));
ALTER TABLE projects ADD COLUMN cover_object_key TEXT NULL;

ALTER TABLE founder_profile ADD COLUMN background_main_focal TEXT NULL;
ALTER TABLE founder_profile ADD COLUMN background_sidebar_focal TEXT NULL;

CREATE TABLE global_notes (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  tag TEXT NULL,
  kind TEXT NOT NULL DEFAULT 'NOTE' CHECK (kind IN ('NOTE', 'IDEA')),
  pinned INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1)),
  archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1)),
  project_id TEXT NULL REFERENCES projects(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_global_notes_updated ON global_notes(updated_at DESC);
CREATE INDEX idx_global_notes_pinned ON global_notes(pinned DESC, updated_at DESC);
CREATE INDEX idx_global_notes_archived ON global_notes(archived, updated_at DESC);
CREATE INDEX idx_global_notes_project ON global_notes(project_id);

CREATE TABLE inbox_items (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'DONE')),
  project_id TEXT NULL REFERENCES projects(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  completed_at TEXT NULL
);

CREATE INDEX idx_inbox_items_status ON inbox_items(status, created_at DESC);
CREATE INDEX idx_inbox_items_project ON inbox_items(project_id);
