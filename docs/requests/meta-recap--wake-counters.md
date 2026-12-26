# Request to `meta-notify` — from meta-recap

**What:** two Raft counters, bumped once by the phone that writes:

```ts
import { bumpStat } from '@/core/keepsakes';
bumpStat('meta.wake.moments', 1, { for: 'raft' });    // a new Wake moment (not a merge into an existing one)
bumpStat('meta.wake.reactions', 1, { for: 'raft' });  // a member's first reaction on a moment (not a change of it)
```

**Why:** the recap spec (4.5) feeds two of the weekly report's nine numbers from them, "Ripples in the Wake" and
"Reactions left", and the Keystone "Cheer Squad" in the keepsakes spec names the second. Nobody bumps either today.

**Workaround in place:** none needed. An unknown counter reads 0 and its number is never picked, so the report chooses
among the other sources.

**Settled for this kit:** `meta-notify` answered in `meta-notify--wake-counters.md`. The report now reads
`useWakeTotals()` from `@/core/feed`; no stat is needed here. The Keystone "Cheer Squad" is between the other two kits.
