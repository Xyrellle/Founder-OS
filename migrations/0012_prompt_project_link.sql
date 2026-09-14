-- Batch 3: optional Prompt ↔ Project linking
-- Additive only. Do NOT re-run 0007–0011. Do NOT DROP/rename/destructive ALTER.

ALTER TABLE prompts ADD COLUMN project_id TEXT NULL;

CREATE INDEX idx_prompts_project ON prompts(project_id);
