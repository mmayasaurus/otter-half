-- Otter Half directory database (D1). Documents live in each Raft's Durable Object, not here.

CREATE TABLE spaces (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

-- A Raft has at most two members: slot is 0 (creator) or 1 (partner) and unique per space.
CREATE TABLE members (
  id        TEXT PRIMARY KEY,
  space_id  TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  slot      INTEGER NOT NULL CHECK (slot IN (0, 1)),
  name      TEXT NOT NULL,
  color     TEXT NOT NULL,
  otter     TEXT NOT NULL,           -- JSON
  joined_at INTEGER NOT NULL,
  UNIQUE (space_id, slot)
);

-- One row per signed-in device. Only the SHA-256 of the device token is stored.
CREATE TABLE devices (
  token_hash TEXT PRIMARY KEY,
  member_id  TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  space_id   TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  last_seen  INTEGER NOT NULL
);
CREATE INDEX devices_member ON devices (member_id, last_seen);
CREATE INDEX devices_space ON devices (space_id);

-- Invite codes (kind 'invite': join the Raft as the second member) and device-link codes
-- (kind 'link': sign another device in as member_id). Stored hashed, single use, expiring.
CREATE TABLE codes (
  code_hash  TEXT PRIMARY KEY,
  kind       TEXT NOT NULL CHECK (kind IN ('invite', 'link')),
  space_id   TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  member_id  TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at    INTEGER
);
CREATE INDEX codes_space ON codes (space_id, kind);
CREATE INDEX codes_expiry ON codes (expires_at);

-- Image blobs (≤ 1.5 MB each). The id is an unguessable capability.
CREATE TABLE blobs (
  id         TEXT PRIMARY KEY,
  space_id   TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  member_id  TEXT NOT NULL,
  type       TEXT NOT NULL,
  size       INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  data       BLOB NOT NULL
);
CREATE INDEX blobs_space ON blobs (space_id, created_at);

-- Fixed-window rate limits. key = '<bucket>:<subject>'.
CREATE TABLE rate_limits (
  key      TEXT PRIMARY KEY,
  count    INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);
CREATE INDEX rate_limits_reset ON rate_limits (reset_at);
