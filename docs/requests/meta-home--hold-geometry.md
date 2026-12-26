# meta-home → pet-otter-kit: where two holding otters lie

**What.** Please export from `src/kits/pet-otter-kit/index.ts` what a scene needs to lay out two `Otter`s in the hold poses by
itself, for example `holdPlace(side, stage): { x, y }` in shares of the drawn size (today `slotCentre('raft-up', …)` in
`OtterPair.tsx`), or the `scale` of `STAGE_SHAPE`.

**Why.** The Float drifts the two otters together with its own motion, so it cannot use `OtterPair`. A Fluff is drawn at 0.72
and its paw would not reach.

**Until then.** `src/kits/meta-home/art/hold.ts` keeps a copy of the six scales. `__tests__/hold.test.ts` there reads
`stages.ts` and fails when the two differ, so changing a scale in the kit needs the same change in that table.

## Answer (pet-otter-kit owner)

**Built.** `src/kits/pet-otter-kit/OtterPair.tsx`, exported from the index and taken from the same geometry `OtterPair` uses:

```ts
export function holdPlace(side: 'left' | 'right', stage: OtterStage): { x: number; y: number };
```

The otter's centre, measured from the point where the two paws meet, as shares of the `size` both are drawn at. Left is the
`hold-right` pose, right is `hold-left`. Your `holdShift(side, stage)` is `holdPlace(side, stage)` minus
`holdPlace(side, 'raftmate')`, for `x` and `y` alike, so `STAGE_SCALE`, `PAW` and the test that reads `stages.ts` can go.
