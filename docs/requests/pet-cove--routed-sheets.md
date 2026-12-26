# `useOverlayLayer`: a sheet that is a route can ask to close once too often

**Where:** `src/core/ui/internal.ts`, `onPopState` / `reconcileHistory`.

**What happens.** A sheet is opened by a route and passes `onClose={nav.back}`. History: `Float · sheet · overlay`.
Closing it pops the overlay entry, `onPopState` calls `requestClose()`, and that steps back to the Float. The last line of
`onPopState` then queues a reconcile. If it runs before React has taken the sheet away, it still finds the layer, pushes a
new overlay entry, and the next `popstate` calls `requestClose()` again: one more step back, off the Float. Seen once in a
two-phone run on a loaded machine (`/partner`, `/partner`, `/`, `/first/off` within 100 ms).

**What would fix it for everyone.** Mark a layer once it has been asked to close, and until its owner has rendered again
neither push an entry for it nor ask it a second time.

**Meanwhile** `src/features/pet-cove/closeSheet.ts` steps back only while the address is still a sheet, and once per history
entry. Other features with routed sheets are exposed.
