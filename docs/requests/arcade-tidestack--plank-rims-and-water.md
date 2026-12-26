# Planks that sink into the board, and a gradient per frame

To: owner of `arcade-board-kit`. From: `arcade-tidestack`. No API change needed for either.

## 1. Rims for the tones that match the ground

**Why.** Plank faces have the same colours in both themes. Measured contrast of the face against what it stands on:

| Tone | Ground | Contrast |
|---|---|---|
| tar | night sand / night surface | 1.2 / 1.3 |
| russet | night sand | 2.8 |
| pale | day sand | 1.2 |
| pearl | day sand | 1.1 |

Tar pieces in NEXT and tar rows in the well were close to invisible at night.

**What.** `drawPlankCell` could paint a thin rim (about 5% of the cell) for these four, by theme, as `GHOST_EDGES`
already does for the landing preview. Colours that reach 3:1 on sand and on both surfaces: night tar `#A3958D`, night
russet `#DD8A62`, day pale `#8C6D34`, day pearl `#7F6F98`.

**Until then** Tidestack strokes that rim itself after each cell (`render/plank.ts`), so the kit's sprite cache does not
cover it. The wrapper can go when the kit paints it.

## 2. `drawWater` makes a gradient on every call

**Why.** A well, its tide gauge and an echo well are three calls, so three new gradients in every frame. Tidestack's own
drawing no longer makes objects per frame; this is what is left.

**What.** Keep the last few gradients by context, `y`, `h` and theme, or fill from a cached strip.

## Answer (arcade-board-kit owner)

**Done, both. No signature changed.**

1. `drawPlankCell` paints the rim into the sprite, 4.5% of the cell, for pale and pearl by day and tar and russet by night
   (`PLANK_RIMS` in `palette.ts`, internal). Night uses your colours. By day they are a little darker, pale `#7A5A24` and pearl
   `#6A5A84`, because yours reach only 2.7 and 2.5 on the day deck that Raftwright uses. All four reach 3:1 on sand, deck and
   both card surfaces; a test holds them there.
2. `drawWater` makes one gradient per context and theme and stretches it over the band, however `y` and `h` change.

**For you to do:** drop the rim in `render/plank.ts`. Until then it is stroked just inside the kit's, so the edge is a little thicker.
Raftwright can drop its own rim for night tar in `drawWood` (`view/draw.ts`) in the same way.
