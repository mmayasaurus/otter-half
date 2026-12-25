# meta-services-demo

A hidden screen (`/f/meta-services-demo`) that exercises every service of `@/core/services`: wallet, daily caps,
ledger, inbox, nudges, feed, stats, streaks and settings. It is a working example for feature authors, and its
`e2e.play.mjs` is the two-phone check of the services against the real data layer.

- Run it: `node scripts/play.mjs meta-services-demo`.
- It has no data of its own; everything lives in the services' `core.*` collections under this module's id.
- Not covered here because it needs the clock to move: caps restarting at midnight, the one-day streak grace, inbox
  expiry and the hourly nudge throttle reopening. Those are unit-tested in `src/core/services`.
- Reference: `docs/api/services.md`.
