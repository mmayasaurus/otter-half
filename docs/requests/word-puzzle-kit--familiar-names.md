# word-puzzle-kit → word-kit: names and unkind words on `familiar.txt`

**What.** `familiar.txt` decides what a player is *expected* to find, so a couple can only reach "all found" by typing
these. Please take them off the list (they stay in the dictionary, so typing one still counts):

- **Product and character names** (BRIEF section 2): batman coke dumbo frisbee google hobbit jeep ouija pong snoopy taser
  tesla xerox yahoo zippo
- **Words that put people down, or that nobody should have to type:** the lists `UNKIND` and `GRIM` in
  `src/kits/word-puzzle-kit/unasked.ts`

**Why there.** `isFamiliar`, `familiar(len)` and the `familiar` tier are also used by `word-tiles-kit` and may be used by
features directly. Fixing the list fixes all of them.

**Side effect to check.** `isDeepFind` treats a word outside `familiar` as a possible deep find. Without a guard, `google`
or `moron` would earn "rare word" praise. Adding the removed words to `extra.txt` prevents that.

**Workaround in place.** Puzzle Forge's `isExpected` skips these words, so nothing is blocked. When the list changes,
`unasked.ts` can shrink; `real.test.ts` and `scripts/build-rings.mjs --check` tell whether the ring pack needs a rebuild.
