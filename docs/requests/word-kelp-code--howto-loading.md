# word-kelp-code to `word-play-kit`: `useHowTo` should wait for the setting, not for 400 ms

**What.** `useHowTo` (`prefs.ts`) opens the rules by itself 400 ms after mounting unless the "seen" setting has arrived.
When the local cache is slower than that, a returning player gets the rules on top of a running board, and the sheet
blocks typing until it is dismissed.

**Seen.** In a two-phone run on a crowded machine: the SDK logged "IndexedDB did not answer", and the sheet opened again
for a player who had already closed it.

**Wish.** Decide only once the setting is known: `useMySetting` drops the `loading` flag that `useDoc` gives it, so either
expose that flag or let `useHowTo` read the document itself. No change for callers.

**Until then.** Kelp Code does nothing about it; the sheet closes with one tap and is not a loss of data.
