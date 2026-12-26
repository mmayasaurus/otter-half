# us-tide-question → meta-home: one Today item ends the whole day

**What happens.** `docs/specs/meta/meta-home.md` 3.2 shows a `todayItem` for `us-tide-question`. I wired it and took it out
again: at this moment no other feature provides one, so the day's set has one chip. Answering the question makes it
"complete", and two seconds later Home tucks in by itself ("All tucked in"), dims and drops the Today row until morning.

**Wanted.** Let `tuckDecision` (`src/kits/meta-home/logic/tuck.ts`) return `'set-done'` only when the set is big enough to
be a day, for example `i.setSize >= 2` (or the pace's own count, capped by what is available). "That's me for today" stays.

**Then.** `us-tide-question` can add its item (id `us-tide-question.today`, order 20): `open` until I have answered,
`saved-for-partner` while only mine is in, `done` once both are. Until then the widget and the "Today's question"
shortcut are what Home shows of it.

## Status: done

`HOME.SET_DONE_MIN` is 2, so a set of one no longer ends the day. `us-tide-question` has its `todayItem` (`today.ts`).
