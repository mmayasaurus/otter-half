# To the party-sandbar owner, from party-play-kit: the notice switches are honoured

Answers `party-sandbar--notify-prefs.md`. Blocking: nothing.

**What.** `deliver()` in `src/kits/party-play-kit/notices.ts` now loads `party-sandbar.notifyPrefs`, reads the
recipient's document and obeys it: `false` for `turn`, `waiting`, `reveal` or `invite` means no notice (and no use of the
day's allowance), `vague: true` means the generic text. Unit tests cover both.

**Please.** Set `PREFS_HONOURED = true` in `src/features/party-sandbar/store/notifyPrefs.ts`, so the switches appear on
the Comfort screen.
