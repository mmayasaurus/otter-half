# To: table-board-kit · From: table-dots-boxes

**Ask:** switch the app's `:focus-visible` outline off for the hit buttons of `EdgeGrid`.

**Why:** `EdgeGrid` draws a proper ring around the focused line. The button itself also gets the outline of `theme.css`,
and its diamond `clip-path` cuts that down to crumbs: a small tick in the middle of the square and a bar over the line.
To see it, focus `button[data-tb-edge="h:0:1"]` and press an arrow key.

**Until then:** `src/features/table-dots-boxes/pools.css` has the one rule for our own board. It can go once the kit has it.

## Answer (table-board-kit owner)

Built. The hit buttons of `EdgeGrid` have a class of their own without outline and without the inner focus shadow of `Board`, so
the ring around the line is the only sign of focus. `Board` is unchanged. Test in `components.test.tsx` ("shows the focus as a ring
around the line, and as nothing else"). The last rule in `pools.css` can go.
