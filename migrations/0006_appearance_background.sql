-- Custom app background (private R2). Accent/trail colors stay in localStorage.
-- Why server column: background media must resolve across devices via profile key.

ALTER TABLE founder_profile ADD COLUMN background_object_key TEXT NULL;
