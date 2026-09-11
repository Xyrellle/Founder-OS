-- Notes Keep-style experience: cover, appearance, labels
-- Non-destructive: preserves all existing global_notes rows.
-- inbox_items left intact (legacy unused after Quick Capture UI removal).

ALTER TABLE global_notes ADD COLUMN cover_object_key TEXT NULL;
ALTER TABLE global_notes ADD COLUMN appearance TEXT NOT NULL DEFAULT 'default';

CREATE TABLE note_labels (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX idx_note_labels_name_nocase ON note_labels(name COLLATE NOCASE);
CREATE INDEX idx_note_labels_updated ON note_labels(updated_at DESC);

CREATE TABLE global_note_labels (
  note_id TEXT NOT NULL REFERENCES global_notes(id) ON DELETE CASCADE,
  label_id TEXT NOT NULL REFERENCES note_labels(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (note_id, label_id)
);

CREATE INDEX idx_global_note_labels_label ON global_note_labels(label_id);
CREATE INDEX idx_global_notes_appearance ON global_notes(appearance);
