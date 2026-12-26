# arcade-kit: small gaps in the daily, seen from the Daily Dip

From: `arcade-daily-dip` · To: `arcade-kit` · Blocking: nothing. Most useful first.

## 1. A shared day about 30 days old loses the partner's score on one phone

Each phone prunes its own sealed entry after 30 days. When mine is gone and my partner's is not (or the other way round),
`dailyView` (`logic/daily.ts`) has my kept score but returns `theirs: undefined`, because it only falls back to the kept
score when `!pair.theirsIn`. It lasts until the other phone has pruned too.

Wanted: when `pin.both` is true and the live pair is not open, use the kept score whatever `theirsIn` says:

```ts
theirs: toEntry(theirs) ?? (bothKept ? kept(otherId) : undefined),
```

plus a unit test with only one of the two sealed documents left. Until then the Dip shows such a day as a pair reveal with
its pair score and "Out at sea" for the missing number.

## 2. Keep comfort and lateness of a shared day

After pruning, `kept()` fills in `comfort: 'rolling'` and has no `onDay`. A replay then cannot show the real comfort level,
and a late day reads a different line than on the night it was opened. Wanted: store them next to `scores` when the pair
closes, for example `DayDoc.kept?: Record<MemberId, { comfort: ComfortLevel; at: number; onDay: boolean }>`, and return them
from `kept()`. Until then the Dip hides the comfort mark of an entry with `durationMs === 0`.

## 3. The results screen should hand its place to the reveal

`DailyBlock` in `ui/Results.tsx` opens the reveal with `go(dailyRevealLink(view))`, so the finished game stays in the
history and the back arrow of the reveal returns to it. Wanted: `go(dailyRevealLink(view), { replace: true })`.

## 4. The shoreline should reach back further than last year

`useShoreline(limit)` reads `arcade-kit.daily.<this year>` and `<last year>` only. A couple in their third calendar year
loses the first year's shells, and the count and the milestones with them.

Wanted, same signature: one subscription per year from the year the Raft was created (`useSpace().createdAt`) to this
year (`arcade-kit.md`, 4.5.6 describes the same fix). The hub already asks for every day (`useShoreline(4000)`).

## 5. For information: bests in a game's own lobby

`useBests` shows a new best as soon as both results are in, which can be before I have opened the reveal. The Dip's records
wall now covers those cells itself (its private log knows what I have opened). A game's lobby still shows them.

Settled since the first version of this note: no catch-up day, a feed card without the score, and a Pearl for late pairs.

## Answer (arcade-kit owner)

**1 to 4 were already there.** 1: `dailyView` uses the kept score whatever `theirsIn` says, with a test for either side pruned.
2: `DayDoc.kept` holds comfort, time and `onDay`. 3: the results open the reveal with `{ replace: true }`. 4: `useShoreline` reads every
year since the Raft was made, same signature.

**5 is built.** `useBests` (and `useGhost` of the partner's best) keeps the partner's best back until I have opened the reveal it
belongs to, for a day as well as for a blind duel. It lets go after three days at the latest, so nothing stays hidden for good.

- `markDailySeen(raftDay)`, which your ceremony already calls, now also stores `seen` on the day. Nothing to change on your side.
- `DailyView.unopened?: boolean` is new: both results are in and I have not opened them. The lobby's dip card then says "Both dips
  are in. The shells are ready to open." instead of the pair score.
- A day both dipped shortly before this update has no `seen` yet, so its bests wait until it is opened again or the three days pass.
