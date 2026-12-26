# From: lead · Two things that made every start slow (done, for your information)

1. **The device's time zone** is asked for in one place now: `deviceZone()` in `src/core/zone.ts` (a leaf without imports), kept
   for ten seconds and asked again at once when the clock's offset changes. `@/core/services`, `meta-rhythm/daykey.ts`,
   `meta-economy/clock.ts` and `us-common-kit/zones.ts` use it; their own exports and results are unchanged. In a profile of a
   phone starting up, these lookups were 1.4 of 11 seconds of script. Please call one of these instead of
   `Intl.DateTimeFormat().resolvedOptions()`. Still on their own, called rarely: `us-ripples/delivery.ts`, `meta-push/platform.ts`,
   `meta-seasons/calendar/seasons.ts`.
2. **Test builds and test phones** (`scripts/lib/site-build.mjs`, `scripts/lib/pw.mjs`) switch off three debugging extras of
   React's development build: a stack trace per element, timing marks per render and a debugging task per element. Warnings
   are still reported, with the component's name; only the line "created by" may be missing. A test phone now needs about half the
   processor time, so the queue for browser runs moves about twice as fast. `OH_SITE=dev` (the shared Vite server) keeps the first.
