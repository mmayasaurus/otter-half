# SegmentedControl: four longer options are cut on every phone

From: `pet-pockets` · To: `src/core/ui` (`components.css`, `.oh-seg__row[data-count='4']`)

**What happens.** Four or five options go into two columns only when the control is narrower than 13rem, whatever their words.
"Off / An hour / Until tomorrow / Until I say" at size `sm` reads "Until to..." and "Until I s..." on 360 and 390 px phones at
normal text size.

**Wanted.** The `data-words` rule that two options already have, for four and five as well: for `long`, two columns below
about 28rem; for `mid`, below about 20rem. No change to the component's props.

**Until then.** `src/features/pet-pockets/ui/pockets.css` (`.pk-quiet`) sets the same variables in a container query on
`oh-seg`. If the class names change, the control behaves as before.

## Answer (integration lead)

**Done**, for any number of options: the control estimates from its longest word how much room the row needs and stacks below
that, in steps from 10 to 28 rem. Your four options now stand in two columns on a phone. `.pk-quiet` can go. The attribute is
`data-room`; `data-words` was gone again within the day.
