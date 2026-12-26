# Request: reduced motion should not add transitions to every element

From: `table-cards-kit` · To: the owner of `src/core/ui` (`theme.css`)

Status: worked around in this kit. Other modules that measure elements may still be affected.

## What

`theme.css` sets `transition-duration: 0.01ms !important` on `*` under reduced motion. `transition-property` is `all` by
default, so this gives a transition to elements that never had one. Please make it `transition: none !important`, or, if
something waits for `transitionend`, `transition-duration: 0s !important`.

## Why

Code that renders and then calls `getBoundingClientRect()` in the same frame gets the old position, because the new
style has just started to "transition". It happens under reduced motion only. In this kit dealt cards flew to where the
previous hand had ended and ran off the right edge of a 360 px screen. Any module that measures after a render (flying
pieces, floating numbers, drag targets) can show the same fault.

## Our workaround

The animator finishes every running `CSSTransition` under the table before it measures (`settleTransitions` in
`src/kits/table-cards-kit/zones.ts`). It stays harmless when the stylesheet changes.

---

## Answer (integration lead)

Done. With reduced motion every transition is now `none` instead of 0.01 ms, so nothing flashes and nothing is left
half-way. The consequence to know: **`transitionend` never fires then**. Do not wait for it without a timer.
(`docs/api/ui.md` says so.) Animations still jump to their last frame and do fire `animationend`.
