# us-lists: corrections for its own spec

To: the owner of `docs/specs/us/us-lists.md`. The code already does this; nothing outside the module changes.

- **4.1 / 4.2 quantities.** `500 g` + `1 kg` gave `501 g`, `0.5 kg` showed as nothing, and `2 lemons` + `1 bag` became
  `3 bag`. Amounts of one kind (weight, volume, the same container, bare things) add up; kinds stay apart: `2 + 1 bag`.
  A stamp may carry `more: { qty, unit? }[]` beside `qty`/`unit`. `adj` counts base units: g, ml, oz or things. The
  stepper moves weights and volumes by 10, 50, 100 or 500, and never goes to zero.
- **4.2 table, notes.** A typed note is never dropped. It joins an existing one (`old · new`); if both do not fit, the old
  one stays. Row 4 with a new note writes it and answers "Note added to Milk".
- **4.2 names.** A title without letters or digits (`🍕`) is its own `norm`, so it can be added.
- **4.8 repeats.** A repeating to-do moved by hand keeps `turn`, the day it stands in for. The completion is keyed on
  `turn ?? due` and the rule advances from there, so two turns never share one completion.
- **4.9 runs.** What was ticked during a run counts even if a late Clear sweeps it. Clear is not offered while a run is
  on. A run is ended by compare-and-set, and only the phone that ended it pays.
- **4.12 templates.** To-do templates leave finished to-dos out. "Duplicate" keeps `due` and `time`; "Save as template"
  does not.
- **4.12 rescaling.** Writes only `adj`, never `adds[me].qty`: the number may be the partner's.
- **4.13 sharing.** Also reveals the list's `done` history, its runs and its trip snapshot, or the partner's first
  tick is refused by the server. It gives up without a connection instead of waiting for one. The line is "Sharing needs a
  connection. It's still just yours."
