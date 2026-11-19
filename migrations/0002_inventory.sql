-- Optional future D1 backend; the local cabinet does not execute these migrations.
ALTER TABLE users ADD COLUMN display_name TEXT NOT NULL DEFAULT '';
ALTER TABLE drones ADD COLUMN inventory_id TEXT NOT NULL DEFAULT '';
ALTER TABLE drones ADD COLUMN serial TEXT NOT NULL DEFAULT '';
ALTER TABLE drones ADD COLUMN status TEXT NOT NULL DEFAULT 'unknown'
  CHECK(status IN ('unknown', 'ready', 'building', 'repair', 'retired'));
ALTER TABLE drones ADD COLUMN esc TEXT NOT NULL DEFAULT '';
ALTER TABLE drones ADD COLUMN motors TEXT NOT NULL DEFAULT '';
ALTER TABLE drones ADD COLUMN receiver TEXT NOT NULL DEFAULT '';
ALTER TABLE drones ADD COLUMN vtx TEXT NOT NULL DEFAULT '';
ALTER TABLE drones ADD COLUMN camera TEXT NOT NULL DEFAULT '';
ALTER TABLE drones ADD COLUMN battery TEXT NOT NULL DEFAULT '';
ALTER TABLE drones ADD COLUMN updated_at TEXT;
ALTER TABLE drones ADD COLUMN frame_diameter_inches REAL CHECK(frame_diameter_inches > 0);
ALTER TABLE drones ADD COLUMN motor_kv INTEGER CHECK(motor_kv IS NULL OR (motor_kv > 0 AND typeof(motor_kv) = 'integer'));
