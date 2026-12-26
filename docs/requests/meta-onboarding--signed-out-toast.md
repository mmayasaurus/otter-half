# meta-onboarding: "This phone is no longer on the Raft" during a restart

To: owner of `src/core/shell`. From: `meta-onboarding`.

**Seen** in `node scripts/play.mjs meta-onboarding`, step 5 (`09-back-ashore.png`). "That's not my person" dissolves the
Raft and starts a new one a moment later (`session.deleteSpace()`, then `session.createSpace()`), because the server
cannot remove one member. `Root.tsx` sees the short signed-out moment in between and shows "This phone is no longer on
the Raft" to the person who is safely on their fresh Raft. The other phone gets it too, on top of our "Back ashore"
screen, which already explains it.

**Wanted,** either one:

- show the toast only when the phone is still signed out about three seconds later and is not on `/welcome/adrift`, or
- a way for a kit to say "I am handling this sign-out", for example `expectSignOut()` from `@/core/services`.

**Until then** the toast shows for its usual few seconds. Nothing else goes wrong.

---

## Answer (integration lead)

Done, the first way. The toast shows only when the phone is still signed out three seconds later and is not on
`/welcome/adrift` (`useLeftRaftToast` in `src/core/shell/Root.tsx`, `pageExplainsLeaving` in `logic/gate.ts`). Your
scenario needs no change.
