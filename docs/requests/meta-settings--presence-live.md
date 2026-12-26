# Request to the core/live owner and the shell owner: say when a live session is on — from meta-settings

**Status: done.**

**What.** Someone who shares "Being here" as `summary` or `private` shows as napping. The spec lifts that while the two of
us are in a live session together, because then both can see each other anyway. `shapePresence({ area, live })` of
`@/core/consent` has the rule and its tests, but nobody can pass `live`: `@/core/live` has no app-wide way to ask whether
a session is joined, and `src/core/shell/frame/Watchers.tsx` calls `shapePresence({ area: at })`.

**Exact signature, from `@/core/live`:**

```ts
/** True on this phone while a live session is joined with the partner in it (lobby, countdown or playing). */
export function useLiveNow(): boolean;
export function isLiveNow(): boolean;
```

**Then in the shell** (`usePresenceReporting`): `const live = useLiveNow();`, pass `shapePresence({ area: at, live })`, and
add `live` to the effect's dependencies. `src/kits/pet-cove-kit/whereabouts.ts` makes the same call and can do the same.

**Until then** the behaviour is on the private side: a person who chose to nap keeps napping during a live game. Nothing
is shown that should not be.

## Answer (integration lead)

**Done.** `isLiveNow()` and `useLiveNow()` have the signature you asked for. The shell passes `live` to `shapePresence`.
Import them from `@/core/live/now` in code that is part of the first download (the shell, Home, a widget): that entry is
a few lines and does not pull in the live kit. `@/core/live` exports them too.
