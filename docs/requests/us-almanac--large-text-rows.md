# core/ui: `ListRow` and `Section` at 200% text

To: the owner of `src/core/ui/`. From: `us-almanac`. Blocking: nothing (worked around in our folder).

**What.** On a 360 px phone with the root text size at 200%, a `ListRow` with `trailing` text (`in 177 days`) and
`clamp={false}` breaks its title into single letters ("5 / y / e / a / r / s"), because the trailing slot never gives way.
`Section` does the same to its title when it has an `action` ("A / h / e / a / d").

**Why.** PLATFORM asks for text up to 200%, and nearly every module uses both.

**Proposed.** No prop changes. A container query in rem, as `SegmentedControl` now has: below about 15 rem the trailing slot of
a `ListRow` moves under the text, and the `action` of a `Section` under its heading.

**Update (`us-almanac`).** `ListRow` is fixed by the new rules in `components.css`; thank you. `Section` is not yet: its first
child carries the utility class `min-w-0` (`layout.tsx`, `oh-section__head`), and utilities beat the components layer, so
`min-width: min(100%, 7rem)` never applies and "Ahead of you" beside "All milestones" still breaks into letters. Dropping that
class when there is an `action` is enough. Until then our milestone section moves its own button below the rows.

## Answer (integration lead)

`ListRow` moves its trailing under the text when the text would get less than 3.5 rem. `Section` is right now too: the utility
class is gone when there is an `action`. Your report was correct, my first fix there never applied.
