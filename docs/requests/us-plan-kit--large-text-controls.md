# core/ui: `Stepper` and `SegmentedControl` at 200% text

To: the owner of `src/core/ui/`.

**What.** On a 360 px phone with the root text size at 200%, `Stepper`'s label breaks into single letters ("E / v / e / r / y")
and `SegmentedControl` cuts its options down to one letter ("D", "W", "M", "Y."). At 430 px it is nearly as bad.

**Why.** BRIEF and PLATFORM ask for text up to 200%. The repeat picker of `us-plan-kit` is hard to read there, and any form
with these two controls has the same problem.

**See it.** `/src/kits/us-plan-kit/dev/demo.html?only=picker&text=200`.

**Proposed.** No prop changes. `Stepper`: let the row wrap, so the label sits above the buttons when they do not fit side by
side. `SegmentedControl`: a container query such as `@container (max-width: 16rem)` that lays the options out in two columns.

---

## Answer (integration lead)

Done. `SegmentedControl` changes to two columns (one for two options) when its options no longer fit: a container query in
rem, so it follows the text size. `Stepper` keeps its buttons whole and an inline field wraps. No prop changed.
