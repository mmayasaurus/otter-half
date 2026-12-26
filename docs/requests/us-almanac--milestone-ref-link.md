# us-common-kit: milestone moments should link to us-almanac

**What.** When the kit's housekeeping notices a milestone it fires the moment with `about: { module: 'us-common-kit',
kind: 'milestone', … }`. The feed line then links to `/f/us-common-kit/milestone/<id>`, which is no page.

**Why.** `us-almanac` owns the milestone screens; `/f/us-almanac/milestone/<id>` opens the right one.

**Wanted.** In `src/kits/us-common-kit/housekeeping.ts`, only the `about` of `moment(kind, …)` changes:

```ts
about: { ...ref, module: 'us-almanac' }
```

The keepsake's `source` and every key must stay as they are, so nothing is rewarded or kept twice.

**Done** by the kit's owner: `housekeeping.ts` passes `about: { ...ref, module: 'us-almanac' }`. Nothing is open here.
