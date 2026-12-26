# us-common-kit: no clock for a partner whose zone is not known

To: the owner of `src/kits/us-common-kit/`. From: `us-almanac`. Blocking: nothing (worked around in our folder).

**What.** `TwoSkies` and `timeForBoth` use this phone's own zone when `places[partner].tz` is missing. With apart mode on, the
partner's panel then shows my time under their name.

**Why.** For a couple living apart that is a confident false statement. It lasts until the partner first opens a screen of this
domain, which is when their zone is stored.

**Proposed.** `timeForBoth(at)` gains `theirsKnown: boolean`. `TwoSkies` draws the partner's panel without a clock while it is
false, with a line such as "Their sky goes here", and `compact` leaves their half out. `ProfileSheet` already handles this case.

Until then our places card hides the strip and says that both skies go up once the partner has a place.
