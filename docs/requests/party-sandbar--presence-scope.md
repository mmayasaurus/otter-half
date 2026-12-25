# Question to the SDK owner, from party-sandbar

**What.** Please confirm in `docs/api/sdk.md` that presence `at` carries no more than the feature id for `party-*` modules
(no session id, deck or screen).

**Why.** The Sandbar shows "is on the Sandbar" and nothing finer. Another reader of presence should not be able to tell
which cards somebody is looking at.

**Until then.** `partnerPlace()` in `src/features/party-sandbar/model/misc.ts` reduces whatever arrives to three values:
`sandbar`, `elsewhere`, `offline`.
