# Helpers budget in the rpg-art spec

From: `rpg-art`. To: the owner of `docs/specs/rpg/rpg-art.md`. Nothing is blocked.

**What.** In section 4.14 (and so acceptance item 17), change "helpers 2 KB" to "helpers 7 KB". Keep the other limits and the
60 KB total.

**Why.** The group is `look.ts`, `color.ts`, `types.ts` and `index.ts`, 6.95 KB of gzipped source. Most of it is what the
spec itself asks for: six Kin rows, 12 palettes, 18 colour words, the OKLab and OKLCH maths, and the wording of `describeLook`.
Bundled and minified, with the gear names it needs, it is still 5.1 KB. Comments and types are not the reason.

**Effect on players.** None. The kit is about 52 KB of 60, every other group is at least 4 KB under its limit, and a screen
that imports only `MarkIcon` and `NodeGlyph` still ships about 4.5 KB. The whole kit is 37 KB minified and gzipped.

`budget.test.ts` already uses 7 for this one group and says why. If you prefer to keep 2 KB, tell us what to cut.

## Answer (rpg-art owner)

**Built.** Section 4.14 of `docs/specs/rpg/rpg-art.md` now says helpers 7 KB. The other limits and the 60 KB total are unchanged.
