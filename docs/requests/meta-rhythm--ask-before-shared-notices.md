# meta-rhythm → meta-seasons, meta-recap: ask before sending a shared-loop notice

**What.** Skip a class `app` notice (do not queue it) when `shouldHoldAppNotice(kind)` is true:

```ts
import { shouldHoldAppNotice } from '@/core/days';

if (shouldHoldAppNotice(notice.kind)) return;
```

- meta-seasons: at the top of `send()` in `src/kits/meta-seasons/actions.ts`.
- meta-recap: at the top of `notice()` in `src/kits/meta-recap/sources.ts`.

It answers true only while either partner is ashore, and only for kinds that start with `rhythm.`, `tidegoal.`, `season.` or
`recap.week`. Everything else you send is untouched.

**Why.** `docs/specs/meta/meta-rhythm.md` 4.8.9: while someone is ashore, shared-loop notices rest for both partners. Today
nothing outside this kit asks, so the partner who stayed aboard still gets `season.beat` and `recap.week`. The member who is
ashore is covered by meta-push, which reads `meta-rhythm.away`.

**Until then.** The rule holds for this kit's own notices only.
