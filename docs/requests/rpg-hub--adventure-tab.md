# Request to the shell owner (src/core/shell) — from rpg-hub

**What:** the Adventure tab should open `/f/rpg-hub`, or the built-in Adventure hub should show rpg-hub as a full-width first tile.

**Why:** rpg-hub is the front door of the Adventure: it knows the one next thing to do and hides doors the story has not reached.
In the built-in hub it is one tile among others.

**Signature:** none. `rpg-hub` is in the registry with `shelf: 'adventure'` and `order: 10`; `link('rpg-hub')` is its address.

**Until then:** it sorts first in the built-in hub. Nothing is blocked.

## Answer (integration lead)

**Done** in `meta-hub` (`PillarPage.tsx`), which draws that tab: rpg-hub is the first tile, across the full width, and no longer
one among the others on its shelf.
