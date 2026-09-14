-- Prompt Lab V2: collections, variants overlay, usage counters, version history
-- Additive only. Do NOT re-run 0007–0010. Do NOT DROP/rename/destructive ALTER.

CREATE TABLE prompt_collections (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_prompt_collections_name ON prompt_collections(name COLLATE NOCASE);
CREATE INDEX idx_prompt_collections_updated ON prompt_collections(updated_at DESC);

ALTER TABLE prompts ADD COLUMN collection_id TEXT NULL;
ALTER TABLE prompts ADD COLUMN use_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE prompts ADD COLUMN last_used_at TEXT NULL;
ALTER TABLE prompts ADD COLUMN last_copied_at TEXT NULL;
-- AI-specific body overlays keyed by target AI (Generic/base stays in body). JSON object.
ALTER TABLE prompts ADD COLUMN variants_json TEXT NOT NULL DEFAULT '{}';

CREATE INDEX idx_prompts_collection ON prompts(collection_id);
CREATE INDEX idx_prompts_use_count ON prompts(use_count DESC);
CREATE INDEX idx_prompts_last_used ON prompts(last_used_at DESC);

CREATE TABLE prompt_versions (
  id TEXT PRIMARY KEY NOT NULL,
  prompt_id TEXT NOT NULL,
  version_number INTEGER NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  target_ai TEXT NOT NULL DEFAULT 'Generic',
  category TEXT NOT NULL DEFAULT 'Other',
  tags_json TEXT NOT NULL DEFAULT '[]',
  notes TEXT NOT NULL DEFAULT '',
  variants_json TEXT NOT NULL DEFAULT '{}',
  source TEXT NOT NULL DEFAULT 'manual',
  created_at TEXT NOT NULL
);

CREATE INDEX idx_prompt_versions_prompt ON prompt_versions(prompt_id, version_number DESC);
CREATE UNIQUE INDEX idx_prompt_versions_unique ON prompt_versions(prompt_id, version_number);
