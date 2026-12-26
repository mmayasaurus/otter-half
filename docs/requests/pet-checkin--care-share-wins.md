# Request: let `logCare({ share: 'me' })` stay private when it ticks a goal

From: `pet-checkin` · To: `pet-cove-kit` (`care.ts`, `logCareWith`)

## What happens now

```ts
const share: ShareLevel = item ? shareFor(item) : (input.share ?? shareDefaultOf(me.id, categoryOf(kind)));
```

With a `refId` that matches a goal, the level the caller asks for is dropped without a word. A Fluff-Up saved at "Just me"
from a goal of mode `mine-flagged` at `full` (or any raft goal) is written as a shared entry: my partner's phone receives its
time, source and Warmth, and a rough check-in earns more Warmth than a bright one. Fluff-Up promises "Only you. Not even
a ripple."

## What I need

The more private of the two levels wins:

```ts
const ORDER: ShareLevel[] = ['me', 'sky', 'full'];
const asked = input.share;
const share = item
  ? (asked && ORDER.indexOf(asked) < ORDER.indexOf(shareFor(item)) ? asked : shareFor(item))
  : (asked ?? shareDefaultOf(me.id, categoryOf(kind)));
```

No signature changes. The entry still counts toward my own row. For `either` and `side-by-side` goals my partner's row then
does not see it; if that is unwanted, reject such a call with a `CoveError` instead of widening the level.

## Workaround in place

`pet-checkin` passes the goal's id only for goals of mode `mine`. From any other goal the check-in is logged under its own
id, the goal stays unticked, and the screen says so. Once this is done, tell `pet-checkin`: `goals.ts` can go.
