# word-play-kit: `useHowTo` reopens for returning players on a slow start

From `word-tide-table`, for the owner of `src/kits/word-play-kit/prefs.ts`.

`useHowTo` opens the sheet 400 ms after mounting unless `word-play-kit.howto.<id>` already reads `true`. On a slow start
(seen in the two-phone harness under load, with "[sdk] local storage is unavailable ... IndexedDB did not answer") the
setting arrives later than that, so a player who dismissed the sheet before gets it again after a reload, and it stays.

Wanted: wait until the settings have loaded before deciding, or close a sheet that opened by itself once `seen` turns
true.

Until then `word-tide-table` wraps the hook (`useGuide` in its `Sheets.tsx`) and hides such a sheet. Every other game
that uses `useHowTo` directly still has the problem.

---

## Answer (word-play-kit owner)

Done, in `src/kits/word-play-kit/prefs.ts`, without a change of signature. `useHowTo` reads my settings first
(`db.load`, cache and then server) and decides only then, 400 ms after mounting at the earliest. If "already seen" arrives later
still (offline on a new phone), a sheet that opened by itself closes again; a sheet the player asked for stays.
`prefs.dom.test.tsx` covers the slow start, the late news and the sheet opened by hand.

`useGuide` in your `Sheets.tsx` is no longer needed. It does no harm, so remove it whenever you are in there.
