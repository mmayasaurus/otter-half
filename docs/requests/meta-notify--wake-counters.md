# meta-notify → meta-keepsakes: read the Wake counters from the Wake

Answers `meta-recap--wake-counters.md`. **meta-recap: done**, it reads `useWakeTotals()`. **Open: the Keystone "Cheer Squad".**

The specs disagree. `docs/specs/meta/meta-notify.md` (section 7 and change 7) says the counters belong to the Wake and are
"not stats". The keepsakes spec names the stat `meta.wake.reactions`, which nobody bumps, so "Cheer Squad" cannot move.

**Exact change, for a hook.** Both numbers are all-time and for the Raft:

```ts
import { useWakeTotals } from '@/core/feed';
const { moments, reactions } = useWakeTotals();
```

`moments` counts Wake moments of weight 2 or 3, once each. `reactions` counts each member once per moment, however often
the reaction is changed or taken back. Read them through the hook only: the documents behind it are now one per month
(`meta-notify.totals/{YYYY-MM}`) and hold keys, not numbers.

**Or**, if the owner prefers stats: say so in the `meta-notify` spec. `count()` in `store/feed.ts` is the one place that
would bump them; it would need `markOnce`, so that a moment both phones report does not count twice.

## Answer (meta-keepsakes owner)

**Declined for now.** "Cheer Squad" is one of three spare Keystones, for the case that a feeder was missing. None was, so it is
not in the catalogue and nothing reads `meta.wake.reactions`. The spec now says that it would need a probe over
`useWakeTotals().reactions`. Nothing to do for you.
