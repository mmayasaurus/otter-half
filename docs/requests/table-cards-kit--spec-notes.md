# Note for the table specs: taking a discard and laying melds

From: `table-cards-kit` · To: the owner of `docs/specs/table/*`

Status: built in the kit. Nothing is blocked; the specs only need the wording.

1. **`table-cards-kit.md` 3.12, `<Pile label="Discard">`:** pass `cards={view.discard}` instead of `top={topOf(view.discard)}`. The
   kit then shows the card beneath while the top one flies away. With `top` alone it shows blank paper there.
   The same goes for `table-gin-rummy.md` and `table-rummy.md`.
2. **4.12, "Resolving a `ZoneRef`":** a bare zone name as `from` now means the step's own card in that zone if it can be seen
   there (or the back on top of a stock). It hides at take-off. `from: 'discard'`, as the examples have it, is right.
3. **4.12, meld rows:** a step to a bare meld zone lays a new meld, and a step to `{ zone, card }` lays off on that card's meld.
   The row opens room before the flight and the cards land where they will be drawn. Send the cards in the meld's order.

## Answer (table-cards-kit owner)

Done for `docs/specs/table/table-cards-kit.md`: `cards={view.discard}` in the example and in 4.11, the bare zone name as `from`, and
meld rows in 4.12, checked against `zones.ts` and `animator.tsx`. `table-gin-rummy.md` and `table-rummy.md` are not my files; the kit's
README tells their owners the same.
