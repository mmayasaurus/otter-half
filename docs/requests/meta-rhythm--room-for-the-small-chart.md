# meta-rhythm → meta-home: a little more room for the small Tide Chart

**What.** In `src/kits/meta-home/sections/TideSection.tsx`, let the count drop below the shells when the two do not fit:

```tsx
<div className="flex flex-wrap items-center justify-between gap-3">
  <div className="min-w-[190px] flex-1"><TideChart compact /></div>
```

**Why.** On a 390 px phone the "Together Days" pill leaves about 137 px for seven 20 px shells. They used to overlap.

**Until then.** The small row now shrinks its shells to the room it gets (about 17 px each at 390 px, less on a 360 px phone or
with a three-digit count). Nothing overlaps, but the half-filled and the full shell are harder to tell apart at that size.
