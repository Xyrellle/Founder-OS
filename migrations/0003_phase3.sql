-- Phase 3: activity history (append-only)

CREATE TABLE activity_events (
  id TEXT PRIMARY KEY NOT NULL,
  project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  summary TEXT NOT NULL,
  metadata_json TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_activity_events_created_at ON activity_events(created_at DESC);
CREATE INDEX idx_activity_events_project_created ON activity_events(project_id, created_at DESC);
CREATE INDEX idx_activity_events_event_type ON activity_events(event_type);
