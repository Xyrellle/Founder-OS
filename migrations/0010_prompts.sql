-- Prompt Lab: saved prompts library (+ soft-delete for Trash)
-- Additive only. Do not re-run 0007/0008/0009.

CREATE TABLE prompts (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  target_ai TEXT NOT NULL DEFAULT 'Generic',
  category TEXT NOT NULL DEFAULT 'Other',
  tags_json TEXT NOT NULL DEFAULT '[]',
  notes TEXT NOT NULL DEFAULT '',
  pinned INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NULL,
  trash_expires_at TEXT NULL
);

CREATE INDEX idx_prompts_updated ON prompts(updated_at DESC);
CREATE INDEX idx_prompts_pinned ON prompts(pinned DESC, updated_at DESC);
CREATE INDEX idx_prompts_archived ON prompts(archived, deleted_at);
CREATE INDEX idx_prompts_deleted ON prompts(deleted_at);
CREATE INDEX idx_prompts_target_ai ON prompts(target_ai);
CREATE INDEX idx_prompts_category ON prompts(category);
