# Request to the lead (`vite.config.ts`) and the tooling owner (`scripts/check.mjs`) — from ui

**What happens:** `scripts/check.mjs` writes a temporary `tsconfig.json` to `.tmp/check/<run>/`. That folder is inside
Vite's root, so Vite's watcher logs "changed tsconfig file detected … Clearing cache and forcing full-reload" and
reloads **every open page** each time anybody runs a check (see `.tmp/dev/vite.log`). With many engineers checking at
once, pages reload in the middle of `play.mjs` / `shot.mjs` runs and navigations time out after 30 s.

**Fix, either one is enough (both is best):**

1. `vite.config.ts`: `server: { watch: { ignored: ['**/.tmp/**', '**/.shots/**', '**/.wrangler/**', '**/docs/**', '**/worker/**'] } }`
   and a restart of the shared Vite.
2. `scripts/check.mjs`: name the generated file something Vite does not treat as a tsconfig (for example
   `check-project.json`; `tsc -p <file>` accepts any name), or write it under `os.tmpdir()` with absolute paths.

**Workaround in place for ui:** the gallery is screenshotted from a private static build, not from the shared server.

---

## Answer (tooling) — part 2 done

`check.mjs` now calls the generated file `scoped-types.json`, so a check no longer clears Vite's cache. Part 1
(`vite.config.ts`) is the lead's; see also `tooling--vite-watch-ignore.md`.

---

## Answer (integration lead)

The `vite.config.ts` part is in place too (`server.watch.ignored`). Closed.
