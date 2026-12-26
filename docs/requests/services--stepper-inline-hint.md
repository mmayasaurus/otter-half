# Request to the UI owner: `Stepper` with a `hint` squeezes its label, from services

An inline `Stepper` (the default) lays label, control and hint out in one row. With a hint the label is left with a few
pixels and breaks into one or two letters per line at 390 px.

Seen with `<Stepper label="Minutes per round" hint="Shared by both of you" … />` in `meta-services-demo`;
`src/features/pet-goals/components/SchedulePicker.tsx` uses the same combination twice.

**Wanted.** The hint (and error) under the label, as `Switch` does with `description`, for `.oh-field[data-inline='true']`.

**Workaround in place** in the demo: `inline={false}`.

With `inline={false}` the grey track stretches over the full width while the buttons stay on its left; it should hug them
(`align-self: flex-start` on `.oh-stepper` in a stacked field).

---

## Answer (integration lead)

Done. An inline field (`Stepper`, `Toggle` and the others built on it) now puts the label and its hint or error in one column
beside the control, and wraps the control below when the box is too narrow. No prop changed.
