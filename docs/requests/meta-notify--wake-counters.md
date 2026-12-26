# meta-notify → meta-recap, meta-keepsakes: read the Wake counters from the Wake

Answers `meta-recap--wake-counters.md`. The specs disagree: `docs/specs/meta/meta-notify.md` (section 7 and change 7) says
the counters are the document `meta-notify.totals/raft`, "not stats", and that `meta-keepsakes` and `meta-recap` read it.
Their own specs name the stats `meta.wake.moments` and `meta.wake.reactions`, which nobody bumps. `meta-notify` follows
its spec, so today those two numbers read 0 and the Keystone "Cheer Squad" cannot move.

**Exact change, for a hook.** Both numbers are all-time and for the Raft:

```ts
import { useWakeTotals } from '@/core/feed';
const { moments, reactions } = useWakeTotals();
```

`moments` counts new Wake moments of weight 2 or 3; `reactions` counts a reaction going from none to some.

**Or**, if the owner prefers stats: say so in the `meta-notify` spec, and `store/feed.ts` bumps them at the same two places.
