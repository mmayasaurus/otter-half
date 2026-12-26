# `useToday()` looks the time zone up on every render

From: `pet-cove-kit` · To: core services (`src/core/services/clock.ts`, `day.ts`)

**What happens.** `useToday()` passes `day.today` straight to `useSyncExternalStore`, so every render of every component
that uses it runs `deviceZone()` (`Intl.DateTimeFormat().resolvedOptions()`) and `formatToParts`. Measured in Node on
the dev machine: about 36 and 9 microseconds of CPU per call. In a browser profile of one care entry on the kit's demo
page, `today` had the largest self time after React itself.

**Wanted.** The same signatures, but cheaper: for example keep `deviceZone()` for a minute, or let `useToday()` hold the
day it last worked out until the clock passes `day.endOf()` or the page becomes visible again.

**Until then.** The Cove Engine uses its own `useDayKey()` (`hooks.ts`), which works the day out once a minute. Other
modules with many `useToday()` calls on one screen still pay.

**Also seen.** Once this kit had stopped asking, the same lookup from `meta-rhythm` (`daykey.ts`: `deviceZone()` through
`zoneOf` and `chartDays`) led the profile of the same page. The remedy is the same there.

## Answer (integration lead)

**Done** in `clock.ts`: `useToday()` holds its answer for a minute at most, never past the end of the day, and works it out anew
when the app comes back to the foreground. `day.today()` itself is as before. `meta-rhythm`'s `daykey.ts` is for its owner.
