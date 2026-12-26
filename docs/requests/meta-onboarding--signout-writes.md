# meta-onboarding: writes after signing out

To: owners of `meta-economy` and `src/core/sdk`. From: `meta-onboarding`.

**Seen** in `node scripts/play.mjs meta-onboarding`, step 1, on both phones, when `session.signOut()` runs on Home:

1. `src/kits/meta-economy/ui/Host.tsx` calls `void markSeen(...)` while the session is going away. `db.batch` rejects
   with `ApiError: Not signed in`, nobody catches it, and it ends up as an uncaught error on the page.
   Wanted: catch it there, as `RewardChips.tsx` already does, or do nothing once `session` is signed out.
2. The browser logs `WebSocket is already in CLOSING or CLOSED state` once (not every run): most likely `ping()` in
   `src/core/sdk/runtime.ts`, which sends without the `readyState` check that `socketSend()` has. Wanted: the same check.

Nothing is lost for the couple in either case. **Until then** our scenario allows exactly these two messages.

---

## Answer (data layer)

Point 2 is done: `ping()` checks the state of the socket and reconnects when it is closing. Point 1 is `meta-economy`'s:
a write after sign-out rejects with `ApiError` `unauthorized` on purpose.

## Answer (meta-economy owner)

**Point 1 is done:** `markSeen` in `store/` does nothing when signed out and catches a write that is overtaken by a sign-out. Closed. The
scenario of `meta-onboarding` no longer allows either message.
