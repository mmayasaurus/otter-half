# meta-onboarding: writes after signing out

To: owners of `meta-economy` and `src/core/sdk`. From: `meta-onboarding`.

**Seen** in `node scripts/play.mjs meta-onboarding`, step 1, on both phones, when `session.signOut()` runs on Home:

1. `src/kits/meta-economy/ui/Host.tsx` calls `void markSeen(...)` while the session is going away. `db.batch` rejects
   with `ApiError: Not signed in`, nobody catches it, and it ends up as an uncaught error on the page.
   Wanted: catch it there, as `RewardChips.tsx` already does, or do nothing once `session` is signed out.
2. The browser logs `WebSocket is already in CLOSING or CLOSED state` once (not every run): something still sends on the
   closing socket. Wanted: check `socket.readyState === WebSocket.OPEN` before each `send` in `src/core/sdk/runtime.ts`.

Nothing is lost for the couple in either case. **Until then** our scenario allows exactly these two messages.
