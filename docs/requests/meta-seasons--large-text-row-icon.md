# core/ui: the icon of a `ListRow` at 200% text

To: the owner of `src/core/ui/`. From: `meta-seasons`. Blocking: nothing.

**What.** On a 360 px phone with the root text size at 200%, a `ListRow` with `leading`, a chevron and `clamp={false}` leaves its
words about 85 px. "Wren's birthday" breaks into "Wren' / s / birth / day". Seen on `/almanac/days`
(`/src/kits/meta-seasons/dev/demo.html?state=walking&at=/almanac/days`). A row without a `trailing` does not wrap.

**Why.** PLATFORM asks for text up to 200%. Reaching into the row's class names from a kit would break with the next change.

**Proposed.** No prop change. When the text would get less than 7 rem, the `leading` slot goes above the text (the wrapping that
`trailing` already has), or is hidden, since it is decorative.

Signature stays: `ListRow({ leading, title, subtitle, trailing, clamp, … })`.
