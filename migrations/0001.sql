PRAGMA foreign_keys = ON;

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  github_id TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE drones (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 120),
  frame TEXT NOT NULL DEFAULT '',
  flight_controller TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX drones_owner ON drones(user_id);
CREATE TABLE snapshots (
  id TEXT PRIMARY KEY,
  drone_id TEXT NOT NULL REFERENCES drones(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 120),
  betaflight_version TEXT,
  target TEXT,
  cli_content BLOB NOT NULL CHECK(length(cli_content) BETWEEN 1 AND 524288),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX snapshot_history ON snapshots(drone_id, created_at DESC, id);
CREATE TRIGGER immutable_snapshot BEFORE UPDATE ON snapshots
WHEN NEW.id IS NOT OLD.id OR NEW.drone_id IS NOT OLD.drone_id
 OR NEW.betaflight_version IS NOT OLD.betaflight_version
 OR NEW.target IS NOT OLD.target OR NEW.cli_content IS NOT OLD.cli_content
 OR NEW.notes IS NOT OLD.notes OR NEW.created_at IS NOT OLD.created_at
BEGIN SELECT RAISE(ABORT, 'Snapshot content is immutable'); END;
