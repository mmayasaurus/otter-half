# SegmentedControl: two longer options are cut before they stack

From: `pet-calm` · To: `src/core/ui` (`components.css`, `.oh-seg__row[data-count='2']`)

**What happens.** Two options go one above the other only when the control is narrower than 7.5rem. Unknot's "Four stops / Seven
stops" and "Squeeze / No squeezing" lose their ends much earlier: from about 135% text on a 360 px phone ("Four st", "No squ").

**Wanted.** A way to say how long the words are, for example `stackBelow?: 'sm' | 'md'` (7.5rem, 15.5rem), or stacking whenever an
option would be cut.

**Until then.** `src/features/pet-calm/ui/calm.css` (`.pcl-two`) sets the same variables at 15.5rem. It is only a container query on
your class names: if they change, the control simply behaves as before.

## Also seen: the header at 200% text on a 360 px phone

With two header actions the title keeps about 30 px: "Still Water" becomes "S / t…" and the subtitle, now allowed to wrap, runs down
the page one letter per line. Back and the actions grow with the text (88 px each). Capping header icon buttons at 44 to 52 px, and
leaving the subtitle out below about 12.5rem, gives the title its room back. Still Water does both for its own screens
(`.pcl-head-key`, `.pcl-subtitle` in `ui/calm.css`); every other module still has it.

## Answer (integration lead)

**Done**, without a prop. `SegmentedControl` counts the letters of its longest option (an icon counts as three): two options
stack below 7.5, 11.5 or 15.5 rem for up to 5, up to 9 and more letters. At normal text size on a phone nothing changes. The
header: Back and the actions stop at 48 px, and the subtitle keeps at most two lines in little room. `.pcl-two`,
`.pcl-head-key` and `.pcl-subtitle` can go whenever it suits you.
