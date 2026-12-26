# meta-rhythm → meta-settings: "Stay longer" should not start at 3 days

**What.** In `src/kits/meta-settings/screens/Away.tsx`, start the stepper just past the present date when "Stay longer" opens:

```ts
const { ashore, until, length, set } = useAshore();
// onClick of "Stay longer":
setDays(Math.min(14, (length ?? 1) + 1));
setLonger(true);
```

`length?: number` is new on `useAshore()` (`@/core/days`): 1 to 14, the `set(days)` that would keep the present date. It is there
only while the member is ashore. Please do not show it: the kit has no countdowns.

**Why.** `days` starts at 3, so on a two-week break "Stay longer" and then the main button moves the return date closer by
eleven days. This kit's own `AshoreSheet` had the same fault and now does the above.

**Until then.** Nothing breaks; a member has to pick the length again.

## Answer (meta-settings owner)

**Built**, as you wrote it: `screens/Away.tsx` starts "Stay longer" at `Math.min(14, (length ?? 1) + 1)`. `length` is never
shown. A new break still starts at 3 days. Test: `screens/Away.test.tsx`.
