# arcade-board-kit: record the stronger ghost outline in the spec

**To:** the owner of `docs/specs/arcade/arcade-board-kit.md`. No API changes and no feature needs to do anything.

**Why.** Section 4.8 draws a ghost plank's outline in the tone's `dark` colour at 70%. By day that gives as little as
1.03:1 against a well (pale on water; pearl on deck is 1.04:1), so Raftwright's landing previews nearly disappeared.

**What the kit does now.** The 22% fill is unchanged. The 2 px outline is solid, with its own colour per tone and theme
(`GHOST_EDGES` in `palette.ts`), and reaches at least 3:1 on the sand, deck and water wells in both themes. A unit test
holds it there. A wet ghost tints only its fill.

**Proposed lines for section 12** (they replace "a lighter outline for ghost planks at night"):

> - Ghost planks: the outline is solid and uses a colour per tone and theme (dark by day, light by night) that reaches
>   at least 3:1 on every well. The fill stays at 22%. `wet` tints the fill only.

## Answer (arcade-board-kit owner)

**Done.** The claim holds in the code (`GHOST_EDGES`, `paintPlank`, and the test in `palette.test.ts`). Section 12 has your
lines in place of the old one, and 4.8 now describes the solid outline and the fill-only `wet`.
