-- Planned D1 backend only. The local UI migrates the equivalent browser data on read.
CREATE TABLE drone_notes (
  drone_id TEXT NOT NULL REFERENCES drones(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 120),
  body TEXT NOT NULL DEFAULT '' CHECK(length(body) <= 8000),
  author TEXT NOT NULL DEFAULT '' CHECK(length(author) <= 120),
  created_at TEXT,
  PRIMARY KEY (drone_id, id)
);
CREATE INDEX drone_notes_history ON drone_notes(drone_id, created_at DESC, id);
INSERT INTO drone_notes (drone_id, id, title, body, author, created_at)
SELECT id, 'legacy-notes', 'Попередні примітки', notes, '', NULL FROM drones WHERE length(trim(notes)) > 0;
CREATE TRIGGER immutable_drone_note BEFORE UPDATE ON drone_notes
BEGIN SELECT RAISE(ABORT, 'History entries are immutable'); END;
