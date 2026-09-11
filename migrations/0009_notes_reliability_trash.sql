-- Notes reliability + trash soft-delete + custom appearance color
-- Non-destructive: preserves all existing rows. Do not re-run 0007 or 0008.

ALTER TABLE global_notes ADD COLUMN appearance_custom_color TEXT NULL;
ALTER TABLE global_notes ADD COLUMN deleted_at TEXT NULL;
ALTER TABLE global_notes ADD COLUMN trash_expires_at TEXT NULL;

ALTER TABLE tasks ADD COLUMN deleted_at TEXT NULL;
ALTER TABLE tasks ADD COLUMN trash_expires_at TEXT NULL;

ALTER TABLE projects ADD COLUMN deleted_at TEXT NULL;
ALTER TABLE projects ADD COLUMN trash_expires_at TEXT NULL;

CREATE INDEX IF NOT EXISTS idx_global_notes_deleted ON global_notes(deleted_at);
CREATE INDEX IF NOT EXISTS idx_tasks_deleted ON tasks(deleted_at);
CREATE INDEX IF NOT EXISTS idx_projects_deleted ON projects(deleted_at);
