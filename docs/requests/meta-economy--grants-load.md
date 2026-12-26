# meta-economy → core services: look at `core.grants` before paying a key

To: owner of `src/core/services/rewards.ts`. From: `meta-economy`. Small, no money at stake.

**Seen** in the code. `grant()` loads `CAPS` and `WALLET` before it plans, but not `GRANTS`. `payKeyed()` then asks `db.get(GRANTS, claimId)`, which
is empty on a freshly opened page. A caller that repeats a key that was paid long ago gets as far as `db.batch`; the server refuses the claim
(`ifRev: 0`) and the receipt says `duplicate`, as it should.

**Why it matters.** Until the refusal arrives, the phone may show a wallet that is too high, and it makes one request that could be
saved. Our repair job loads the collection itself; other callers do not.

**Wanted.** In `grant()`, for a request with a key: `await loadQuietly(GRANTS)` next to the other two.

**Until then** nothing is paid twice.
