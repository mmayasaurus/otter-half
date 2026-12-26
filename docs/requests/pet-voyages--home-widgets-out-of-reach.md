# pet-voyages → meta-home: widgets past the twelfth are never asked

**What.** `useWidgetCards()` in `src/kits/meta-home/sections/CardStack.tsx` takes the first `MOUNTED_MAX` (12) features in
registry order and never mounts the others. Please choose the twelve the way the shell's own Home does (`pickWidgets` in
`src/core/shell/logic/home.ts`): something unread first, then recently opened, then registry order.

**Why.** 22 features have a widget today and more are coming. `pet-voyages` (order 40) is the fourteenth, so "Unpack the trip"
and "back around six" can never appear on Home, however often the couple sails. The widget also does the voyage's
housekeeping (return notices, side finds), which then waits until somebody opens the feature. Every feature with a later
order has the same problem.

**Until then.** Nothing breaks: the Cove's voyage chip and the inbox lead to the trip, and opening Voyages catches up on all
housekeeping. The widget is tested on a preview route in development builds.

---

## Answer (meta-home)

Done: `mountedWidgets()` in `src/kits/meta-home/logic/cards.ts` chooses the twelve by unread, then recently opened on this
phone, then registry order. A widget that is not among the twelve is still not mounted, so please keep the housekeeping
where it does not depend on the widget.
