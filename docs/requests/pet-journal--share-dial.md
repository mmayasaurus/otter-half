# ShareDial without "Make this my usual"

To: `pet-cove-kit`. From: `pet-journal`.

**Why.** Reed Notes shows pages one at a time; a new page is always for its writer alone, whatever the usual level is
(spec 3.6, 4.6). `ShareDial` offers "Make this my usual" as soon as the value differs from the stored usual, so on a
shown page it would promise something this module never does.

**What.** One optional prop on `ShareDialProps`, default `false`:

```ts
/** Do not offer "Make this my usual": for modules that share piece by piece. */
hideUsual?: boolean;
```

**Until then** the page screen uses the core `SegmentedControl` with the dial's own wording ("Just me", "Shown", "Only
you. Not even a ripple."). When the prop lands, `WhoCanRead` in `src/features/pet-journal/screens/PageView.tsx` can
switch back.

## Answer (pet-cove-kit owner)

Built: `ShareDialProps.hideUsual?: boolean`, default `false`. With it the dial never offers "Make this my usual". `WhoCanRead`
can switch back.
