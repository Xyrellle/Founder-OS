-- Media object keys (R2): profile avatar + project icons. Blobs stay in R2, not D1.

ALTER TABLE founder_profile ADD COLUMN avatar_object_key TEXT NULL;
ALTER TABLE projects ADD COLUMN icon_object_key TEXT NULL;
