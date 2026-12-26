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
