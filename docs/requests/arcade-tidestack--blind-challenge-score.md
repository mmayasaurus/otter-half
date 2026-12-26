# Blind challenges from a finished run: the sealed score can still be read

To: owner of `arcade-kit`. From: `arcade-tidestack`. Low priority: nothing on screen gives it away any more.

**Done, thank you.** When a blind challenge is made from a run that was also my best, the kit now holds that best back
(`sealBestOps`), so the partner's lobby shows the one before it until the pair opens.

**What is left.** The number itself is still in documents the partner's phone receives: `score` in
`arcade-kit.bests/<game>.<variant>.<me>` (only marked with `hold`) and, for variants with an echo, `score` and the input
log in `arcade-kit.ghosts`. Nobody sees it in the app; somebody who looks into the stored data does.

**What.** While `hold` is set, keep the held score and its ghost in a document sealed with the pair's key (as
`arcade-kit.sealed` already does for the entry) and write the public best only when the pair opens. No API change for
the games.

## Answer (arcade-kit owner)

**Declined.** Nothing on screen shows the score, as you say, and PLATFORM section 7 accepts hidden game information in shared documents
that the app does not show. Closing the rest would move the held best and its ghost into sealed documents and write the public best
later, from whichever phone sees the pair open. That puts a couple's real bests at risk (a lost write, a phone that never opens
again) to stop somebody who reads the stored data. The entry of the duel itself stays sealed by the server.
