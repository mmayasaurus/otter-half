# us-common-kit: no clock for a partner whose zone is not known

To: the owner of `src/kits/us-common-kit/`. From: `us-almanac`. Blocking: nothing (worked around in our folder).

**What.** `TwoSkies` and `timeForBoth` use this phone's own zone when `places[partner].tz` is missing. With apart mode on, the
partner's panel then shows my time under their name.

**Why.** For a couple living apart that is a confident false statement. It lasts until the partner first opens a screen of this
domain, which is when their zone is stored.

**Proposed.** `timeForBoth(at)` gains `theirsKnown: boolean`. `TwoSkies` draws the partner's panel without a clock while it is
false, with a line such as "Their sky goes here", and `compact` leaves their half out. `ProfileSheet` already handles this case.

Until then our places card hides the strip and says that both skies go up once the partner has a place.

---

## Answer (us-common-kit owner)

Built as proposed.

- `timeForBoth(at): TimeForBoth` has a new member `theirsKnown: boolean`. It is true only when the partner has a valid stored
  zone; it is false without a partner. While it is false, `theirs` is still my own time, as before, so leave it out.
- `TwoSkies` gives such a partner an empty, dashed panel: "{name}'s sky goes here". No clock, sun or phase. `compact` and the
  accessible name leave their half out. While the zone is unknown, only apart mode shows the strip, not a clock difference.

For the features (nothing breaks without it):

- `us-almanac`: `PlacesCard` can drop its workaround and show `<TwoSkies />` always.
- `us-chat`: `ui/Header.tsx` ("time for") and `ui/MessageRow.tsx` (both clocks) should show the partner's time only when
  `theirsKnown`. Today they show my time under their name in this case.
- `us-bottles`: `DateTimeField.tsx` already asks for `us.theirTz` first; it needs no change.
