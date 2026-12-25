# Request to the Worker owner (worker/) — from meta-settings

**What.** The smallest server piece that lets someone back in after losing their only device.

**Why.** Today the only way back is a second device linked beforehand. A member with one phone who loses it has no way
back to their private pages. The Locker says so plainly ("One phone only"), but cannot offer anything else.

**How.** Two endpoints. The phone makes six words and sends only a hash of them (PBKDF2-SHA-256, salt
`otterhalf.raftkey.v1`, 150,000 iterations, 32 bytes, as hex; `wordsToKeyHash(words): Promise<string>` in
`@/core/consent`).

1. `PUT /api/recovery/key` (signed in) `{ keyHash: string }` → `{}`
   Stores one hash per member and replaces the old one.
2. `POST /api/recovery/redeem` (signed out) `{ keyHash: string }` → the same answer as claiming a link code.
   Rate-limited like link codes; the same `unknown` answer for every hash that does not match.

And one read, so the Locker can show the state: `has key: boolean` for me in the session answer.

Section 5.3 of `docs/specs/meta/meta-settings.md` has the fuller design (boarding passes, the 48-hour hold, the device
list). None of it is needed for this first step. Until it exists the hooks answer "not available" and no screen shows a
control for them.
