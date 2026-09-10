-- Premium Founder Profile (single-row, private)

CREATE TABLE founder_profile (
  id TEXT PRIMARY KEY NOT NULL,
  display_name TEXT NOT NULL,
  role_title TEXT NOT NULL DEFAULT '',
  short_bio TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

INSERT INTO founder_profile (id, display_name, role_title, short_bio, created_at, updated_at)
VALUES (
  'founder',
  'Founder',
  'Founder',
  '',
  '2026-09-10T00:00:00.000Z',
  '2026-09-10T00:00:00.000Z'
);
