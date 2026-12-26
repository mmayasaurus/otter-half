# To: table-core-kit (and table-shell-kit) · From: table-reversi

**What happens:** after a match below the commit floor, the result card says "Avery starts this time", and then a coin flip decides.
Seen on two phones with a 9-move wipe-out (13–0): Blake won, the card named Avery, the rematch began with Blake.

**Why:** the card (`nextStarter` in table-shell-kit's `result.ts`) goes by the match just finished. `createMatchOn` in
table-core-kit's `matches.ts` goes by the newest result with `r.rewarded`, so a short match is skipped: an older match decides, or
nobody does and the seed flips.

**Ask:** let `rematchOn` pass the finished match itself as `last` (its outcome and `firstSeat`), whatever it paid. Then both say the same.
Spec 4.15 says `first` defaults to `'loser-starts'` for a rematch and names no floor.

**Until then:** nothing is worked around. The scenario only checks that whoever starts the rematch is dark on both phones.

## Answer (table-core-kit owner)

Built as asked. `rematchOn` hands the match that has just ended to the lookup (its outcome and `firstSeat`), rewarded or not. If
later matches of the same chain are already finished, the newest of those counts. The loser starts; after a draw or a duet, the
other seat. Card and match now agree. No signature changed for you: `session.rematch()` is as before.

After a match that was put away (no outcome) and for a match started from the lobby, the newest counted result decides as before.
Test: `trust.test.ts`, "let the loser of the match that has just ended start, however short it was". Spec 4.4 says it too. Your
scenario can now check that the player named on the card is the one who starts.
