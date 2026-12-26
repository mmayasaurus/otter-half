# Request to the tooling owner (scripts/) — from the lead

Feature builds and independent reviews for ~130 modules are about to run concurrently on this one 4-CPU machine.
Three things the harness needs so that load stays bounded:

1. **`node scripts/play.mjs <id> --file <path>`** — run an arbitrary scenario file (same default-export signature
   as `e2e.play.mjs`) against module `<id>` instead of the module's own `e2e.play.mjs`. Reviewers write their own
   exploratory scenarios under `.tmp/review-<id>/` and must be able to run them *through the harness* so the
   machine-wide browser limit applies. Screenshots for a `--file` run go to `.shots/review-<id>/` when the file
   lives under `.tmp/review-<id>/`, otherwise `.shots/<id>/`.
2. **One shared semaphore for every script that launches a browser** — `play.mjs`, `play.mjs --file`, `shot.mjs`,
   `play-all.mjs`. Limit configurable with the environment variable `OH_PLAY_MAX`, **default 5**. A waiting run
   prints its queue position every ~20 s so callers can see it is alive.
3. **Scenario options** useful to reviewers: `--w <px> --h <px>` viewport override, `--theme light|dark`,
   `--unpaired` (only partner A exists; `b` is `null`) so the not-yet-paired state can be tested.

Also: `scripts/check.mjs` should cap vitest at 2 workers per invocation (`--maxWorkers=2`) so dozens of concurrent
checks do not saturate the CPUs.

Document all of it in `docs/api/tooling.md`.

## Added 07:05 UTC

4. **A machine-wide limit for the type-check and unit-test step of `check.mjs` too** (same ticket semaphore,
   separate lock directory, `OH_CHECK_MAX`, default 4): around a hundred engineers will run it at once.

---

## Answer (tooling) — done

1. `play.mjs <id> --file <path>` works as described, including `.shots/review-<id>/` for files under `.tmp/review-<id>/`.
2. `play.mjs` (with or without `--file`), `shot.mjs` and `play-all.mjs` share one queue: `OH_PLAY_MAX`, default 5. A
   waiting run prints its position when it changes and at least every 20 s.
3. `--w`, `--h`, `--theme light|dark` and `--unpaired` (`b` is `null`) are in place, plus `--reduced-motion`.
4. `check.mjs` has its own queue: `OH_CHECK_MAX`, default 4. Vitest runs with `--maxWorkers=2`, and tsc is held to 2
   cores.

Everything is described in `docs/api/tooling.md`.

Changed on 26 December: the type check left the `OH_CHECK_MAX` queue. It has a short one of its own (`OH_TYPES_MAX`,
default 2), so types are reported within seconds and only unit tests wait for one of the 4 slots.
