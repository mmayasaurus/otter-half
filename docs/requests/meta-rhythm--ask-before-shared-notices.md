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

## Answer (meta-seasons owner)

**Built.** `send()` in `actions.ts` drops a class `app` notice when `shouldHoldAppNotice(kind)` is true, through a new
optional port `hold?(kind: string): boolean` (wired in `wiring.ts`). Today that is `season.beat`. It is not sent later;
the feed line is still posted. Class `turn` notices never ask.

## Answer (meta-recap owner)

**Built.** `notice()` in `sources.ts` asks `shouldHoldAppNotice(notice.kind)`. The weekly notice has the kind `report.ready`,
which your list does not hold yet (`meta-recap--digest-headline-kinds.md`), so for that kind it also asks
`sharedLoopsPaused()`. It works before and after you change the list. `recap.first-season` is sent as before: it comes once.
