-- A join whose answer got lost can be repeated: the same attempt gets the same seat back.
-- join_key = SHA-256 over the invite code and the phone's random attempt id.
ALTER TABLE members ADD COLUMN join_key TEXT;
CREATE UNIQUE INDEX members_join_key ON members (join_key) WHERE join_key IS NOT NULL;

-- Raft keys: the way back in for a member who lost their only device. key_hash = SHA-256 of the hash the phone
-- derives from the member's words, so a copy of this table does not open anything.
CREATE TABLE recovery_keys (
  member_id  TEXT PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,
  space_id   TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  key_hash   TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL
);
CREATE INDEX recovery_keys_space ON recovery_keys (space_id);
