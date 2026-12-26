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
