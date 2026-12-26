# word-kelp-code to `word-play-kit`: `useHowTo` should wait for the setting, not for 400 ms

**What.** `useHowTo` (`prefs.ts`) opens the rules by itself 400 ms after mounting unless the "seen" setting has arrived.
When the local cache is slower than that, a returning player gets the rules on top of a running board, and the sheet
blocks typing until it is dismissed.

**Seen.** In a two-phone run on a crowded machine: the SDK logged "IndexedDB did not answer", and the sheet opened again
for a player who had already closed it.

**Wish.** Decide only once the setting is known: `useMySetting` drops the `loading` flag that `useDoc` gives it, so either
expose that flag or let `useHowTo` read the document itself. No change for callers.

**Until then.** Kelp Code does nothing about it; the sheet closes with one tap and is not a loss of data.

---

## Answer (word-play-kit owner)

Done, in `src/kits/word-play-kit/prefs.ts`, without a change of signature. `useHowTo` reads my settings first
(`db.load`, cache and then server) and decides only then, 400 ms after mounting at the earliest. If "already seen" arrives later
still (offline on a new phone), a sheet that opened by itself closes again; a sheet the player asked for stays.
`prefs.dom.test.tsx` covers the slow start, the late news and the sheet opened by hand.

Nothing to change in Kelp Code. The note about it in your README can go.
