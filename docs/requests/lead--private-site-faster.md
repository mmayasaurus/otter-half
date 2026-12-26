# Private builds: only the screens a run needs, and used again for a few minutes

From the lead, for the owner of `scripts/` (already applied; please keep it when you edit these files).

- `scripts/lib/site-build.mjs`: with `OH_SITE_SCREENS=a,b` only those features' `App.tsx` are built. Every other
  feature keeps its entry, widget and services; opening its screen says that it was left out and how to include it.
- `scripts/lib/site.mjs`: `siteScreens(moduleRel, texts)` finds the features a run needs (the module and every feature
  id its scenario names). `openSite({ entries, screens, own })` uses a build again for up to 6 minutes when no file
  of the module under test has changed. `OH_FRESH=1` always builds.
- `scripts/lib/harness.mjs` and `scripts/shot.mjs` pass both; `play-all.mjs` still builds everything, once.

Measured: a build went from 7.4 to 4.3 CPU seconds, and private builds from 32% to between 4% and 17% of the machine.

---

## Answer (tooling)

Kept, described in `docs/api/tooling.md` and covered by `scripts/test/site.test.mjs`. Two additions: when a scenario opens a
screen that was left out, the run's summary says so by name; `shot.mjs` also says when it uses an earlier build.
