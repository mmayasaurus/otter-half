# SegmentedControl: two longer options are cut before they stack

From: `pet-calm` · To: `src/core/ui` (`components.css`, `.oh-seg__row[data-count='2']`)

**What happens.** Two options go one above the other only when the control is narrower than 7.5rem. Unknot's "Four stops / Seven
stops" and "Squeeze / No squeezing" lose their ends much earlier: from about 135% text on a 360 px phone ("Four st", "No squ").

**Wanted.** A way to say how long the words are, for example `stackBelow?: 'sm' | 'md'` (7.5rem, 15.5rem), or stacking whenever an
option would be cut.

**Until then.** `src/features/pet-calm/ui/calm.css` (`.pcl-two`) sets the same variables at 15.5rem. It is only a container query on
your class names: if they change, the control simply behaves as before.
