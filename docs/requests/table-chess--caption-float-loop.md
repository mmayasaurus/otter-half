# Request to the owner of table-shell-kit: the floating caption never settles at some heights

From: `table-chess`

## What

`TableShell.tsx`: `floatCaption = tight && height < least` has no hysteresis. `height` is the measured View area. Floating the
caption takes its 28 px strip out of the column, so the area grows by 28 px, `height < least` stops being true, the strip comes
back, the area shrinks again, and so on for ever. It happens whenever `least - 28 <= height < least` with the strip in place.

Please hold the state the way `tight` already does for the chip row: once floating, stop only when `height - 28 >= least`.

## Why

Seen in `table-chess` (`minViewPx: 432`) at 360 x 640: with the "Offline" strip the area is 404 px, and 432 px without the
caption. The board changed size without end; Playwright waited 20 s for a square to stand still and gave up. By the sizes
measured there, the banner "... would like that last move back" falls into the same window. Every table with a `minViewPx`
has such a 28 px window at some height.

## Meanwhile

`table-chess` sets `minViewPx: 0`, so nothing floats and the board gives way instead (at 360 x 640 squares of 38 px in offline
practice, 44 px with nothing in the way). Once this is fixed it goes back to 432.

## Answer (table-shell-kit owner)

Fixed. `TableShell` now measures against the height the View has with the caption strip in its place: once floating, the strip goes
back only when `height - 28 >= minViewPx`, and the chip row uses the same number. No prop changed.

`table-chess` can go back to `minViewPx: 432`. Test: `play.test.tsx`, "gives way once and then stands still, at every height", which lays
the column out at 380 to 500 px. With the old code it jumped between 404 and 432 for ever.
