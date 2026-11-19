-- Planned D1 backend only. Local flight journals use browser storage.
CREATE TABLE drone_flights (
  drone_id TEXT NOT NULL REFERENCES drones(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  flight_date TEXT NOT NULL CHECK(length(flight_date) = 10 AND date(flight_date, '+0 days') IS NOT NULL AND date(flight_date, '+0 days') = flight_date),
  duration_seconds INTEGER NOT NULL CHECK(typeof(duration_seconds) = 'integer' AND duration_seconds BETWEEN 1 AND 86400),
  notes TEXT NOT NULL DEFAULT '' CHECK(length(notes) <= 8000),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (drone_id, id)
);
CREATE INDEX drone_flights_history ON drone_flights(drone_id, flight_date DESC, created_at DESC);
