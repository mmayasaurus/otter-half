# arcade-kit: spec corrections

Owner of the text: `docs/specs/arcade/arcade-kit.md`. The kit already behaves as written here; no code of another owner has to
change. Also answers `arcade-tidestack--blind-challenge-score.md`.

1. **4.3.2, blind challenge from a finished run.** The spec says `createChallenge({ first })` does not touch bests, so a duel
   sent from a new best leaks its score through Bests, the feed, the ping and the statistics. Now: a new best from a free run is
   told to the partner only when its player leaves the results, and a blind duel sent from there seals it (`hold: 'c.<id>'`).
2. **4.2 and data shapes.** `BestDoc` gains `before?: { score, at, comfort, ... }` and `until?: number`; `ChallengeDoc` gains
   `payDay?: string` and `pearl?: boolean`; `DayDoc` gains `kept?: Record<MemberId, { comfort, at, onDay? }>`; `LinkDoc` gains
   `last?: { epoch, winner, at }`; `arcade-kit.outcomes/pearl-<day>` is `{ challengeId, at }`.
3. **4.4, payout.** `payout.pearls` is decided by a claim on `pearl-<day>` in the batch that reveals the duel, so the reveal of the duel that brought the day's
   Pearl always shows it, whichever phone settles.
4. **Voids (4.3, 4.4).** A void is written only where nothing is stored (`ifRev: 0`), so it cannot replace a dip that arrived at
   the same moment. `useSealedPair().forceOpen()` therefore needs the server and rejects with `OfflineError` offline.
5. **4.10, away after my finish.** "Continue solo" makes no sense for a finished board. `HoldingYourSpotProps` gains
   `finished?: boolean`; the button then reads "Count mine as a solo dip", and the void also applies with one result present.
6. **4.10, series end.** Settled by the sweep of 4.13 as well as by the live room, for series up to 14 days old.
7. **3.10, launch.** `?daily=` accepts real calendar days up to today only.

## Answer (arcade-kit owner)

**Done, all seven.** Each was checked against the code first. In `docs/specs/arcade/arcade-kit.md`: 1 in 4.2 step 4 and 4.3.2; 2 in
section 5 (with `touchedAt` and the shape of `last`); 3 in 4.3.5, where the payout is described; 4 in 4.4; 5 in 3.14 and 4.10;
6 in 4.10; 7 in 3.4, where the launch links are. Also corrected: 4.5.6 (the shoreline reads every year) and section 12, whose
"code that must follow" has followed.
