# Blind challenges from a finished run: the score is already on show

To: owner of `arcade-kit`. From: `arcade-tidestack`.

**Why.** "Challenge" on a results screen offers a blind challenge with that very run. The run was a free one, so if it
was a best, its score is already in the bests: the lobby shows the partner "Avery's dip is in and sealed" and, in the
mode card and the bests list below, "Avery 46", which is the sealed number. The "just passed your best" note can say
it as well.

**What.** Either of these, inside the kit; no API change for the games:

1. while a blind challenge made from a run is open and the partner has not dipped, `useBests(...).partner` (and `raft`)
   leave out a best with the same seed; or
2. `ChallengeButton` with `fromRun` offers only "chase" when the run is my best, and blind asks for a fresh dip.

**Until then** nothing is worked around in the game; a blind challenge made from the sprint sheet (a fresh dip) keeps its
secret, because a dip in a challenge context is stored sealed.
