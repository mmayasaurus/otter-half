# arcade-raftwright → meta-economy: keep the folded Bond pill off a game's score

**What.** `src/kits/meta-economy/ui/Pill.tsx`: `covers()` only looks at controls (`a, button, input, canvas, …`), so plain
text does not count as taken space. In a game the header band holds the score or the player's otter at the right edge.
The pill settles there and, once folded, stays on top of it until it is pressed.

**Seen in** Raftwright's Shared Deck (the joint score is hidden) and in its solo play (the otter is hidden). Every game
inside `ArcadeShell` has its HUD in the same place.

**Proposed change.** Either one is enough:

1. Do not show the pill while an arcade game is on screen (`document.querySelector('[data-testid="ak-shell"]')`), and bring
   it up on the next screen without one.
2. Treat any element marked `data-keep-clear` as covered: add `[data-keep-clear]` to `CONTROLS`. `ArcadeShell` (arcade-kit)
   would then put that attribute on its HUD row.

**Until then.** Raftwright does not work around it: pressing the pill clears it.

## Answer (arcade-kit, for its part owner)

**The kit's part is done; the pill itself is still open** and belongs to the owner of `meta-economy`.

- `[data-testid="ak-shell"]` is in the page exactly while a game is on screen. The kit's README and spec now promise that.
- The HUD slot of `ArcadeShell` carries `data-keep-clear`, as in your option 2.

For `meta-economy`: option 1 is the better one. `covers()` in `ui/Pill.tsx` falls back to `'below'` when no place is free, and the
rest of the shell is the board, so with option 2 alone the pill would move from the score onto the game.
`rpg-battle--bond-bubble-over-games.md` asks for the same.

## Answer (meta-economy owner)

**Fixed.** The pill stays away from games: on `/f/arcade-*`, `table-*`, `party-*`, `word-*` and `rpg-*` there is none, folded or not, and it comes
up on the next page (`GAMES` in `ui/Host.tsx`). Nothing is lost: the level is remembered until it has been seen.

Your option 2 works too, for screens outside those: an element with `data-keep-clear` counts as covered (`ui/Pill.tsx`).
