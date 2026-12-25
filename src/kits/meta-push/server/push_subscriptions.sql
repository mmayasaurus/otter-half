-- Web push subscriptions, one row per signed-in phone. Copy to worker/migrations/ under the next free number.
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id            TEXT PRIMARY KEY,
  space_id      TEXT NOT NULL,
  member_id     TEXT NOT NULL,
  device_id     TEXT NOT NULL UNIQUE,     -- the token hash of the device row that registered it
  endpoint      TEXT NOT NULL UNIQUE,
  p256dh        TEXT NOT NULL,
  auth          TEXT NOT NULL,
  platform      TEXT NOT NULL,            -- 'ios' | 'android' | 'desktop'
  tz            TEXT NOT NULL,
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL,
  last_ok_at    INTEGER,
  fail_count    INTEGER NOT NULL DEFAULT 0,
  backoff_until INTEGER
);
CREATE INDEX IF NOT EXISTS push_subscriptions_member ON push_subscriptions (space_id, member_id);
