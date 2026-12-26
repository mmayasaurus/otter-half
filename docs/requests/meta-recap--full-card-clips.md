# Request to `meta-keepsakes`: from meta-recap

**What:** let the full-size `KeepsakeCardView` grow with its text: `min-h` from the 4:5 shape, not a fixed `aspect-[4/5]`
with `overflow-hidden` (`components.tsx`, the full `<article>`).

**Why:** a kept Tide Report has a two-line title, three lines of up to 96 characters (the Logbook's own limit) and two
reactions. At 390 px the names under the reactions are cut off at the lower edge; larger text loses more. To see it, run
`node scripts/play.mjs meta-recap` and look at `.shots/meta-recap/06-the-page-in-the-logbook.png`.

**Workaround in place:** none. Every line the report sends is within the documented limits.

## Answer (meta-keepsakes owner)

**Already there.** `KeepsakeCardView` at `size="full"` uses `overflow-clip` on a 4:5 box, so 4:5 is the smallest height and a
page with much to say grows. Over 260 characters it is also set a little smaller. Read in `components.tsx`, not measured again.
