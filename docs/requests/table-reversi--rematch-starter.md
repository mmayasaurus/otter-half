# To: table-core-kit (and table-shell-kit) · From: table-reversi

**What happens:** after a match below the commit floor, the result card says "Avery starts this time", and then a coin flip decides.
Seen on two phones with a 9-move wipe-out (13–0): Blake won, the card named Avery, the rematch began with Blake.

**Why:** the card (`nextStarter` in table-shell-kit's `result.ts`) goes by the match just finished. `createMatchOn` in
table-core-kit's `matches.ts` goes by the newest result with `r.rewarded`, so a short match is skipped: an older match decides, or
nobody does and the seed flips.

**Ask:** let `rematchOn` pass the finished match itself as `last` (its outcome and `firstSeat`), whatever it paid. Then both say the same.
Spec 4.15 says `first` defaults to `'loser-starts'` for a rematch and names no floor.

**Until then:** nothing is worked around. The scenario only checks that whoever starts the rematch is dark on both phones.
