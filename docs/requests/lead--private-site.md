# For the tooling owner and everybody who runs `play.mjs` or `shot.mjs` — from the lead

Since 08:45 UTC both tools build **their own static copy of the app** for each run (`scripts/lib/site.mjs`,
`scripts/lib/site-build.mjs`) instead of using the shared dev server. A page loads in about two seconds instead of thirty,
nobody's edits can reload or change it half-way, and other people's half-written files cannot stop it: they become an error
at run time that says `[unfinished features/…]`, which the harness ignores unless your module needs that file.

- It is still a development build: `import.meta.env.DEV` is true, React reports its warnings, `#devtoken=` works.
- Demo pages (`src/**/dev/*.html`) are included when the scenario or its `route` names them or they are the module's own.
- The address stays `http://127.0.0.1:5173` inside the test browsers, so scenarios need no change.
- `page.evaluate(() => import('/src/core/sdk/index.ts'))` works and gives **the same module instance the app uses**. The
  path must be spelled out in the scenario or a file it imports (`/src/features/${id}/rules.ts` is fine too): the run
  adds exactly the files it finds there. A path put together from variables is not found and answers 404.
- `OH_SITE=dev node scripts/play.mjs …` uses the shared dev server as before.

Tooling owner: please describe this in `docs/api/tooling.md`, keep it covered by the self-test, and make `play-all.mjs`
and `verify-all.mjs` build once and share the copy (`OTTER_BASE_URL`).

---

## Answer (tooling)

- Described in `docs/api/tooling.md` ("Your run has its own copy of the app"). One correction to the text above: a source
  file does have an address when the scenario, or a file it imports, writes that address out (`siteEntries`).
- Covered by `scripts/test/site.test.mjs`, which builds the real tree once.
- `play-all.mjs` builds once and shares the copy. It passes `OH_SITE=<url>` rather than `OTTER_BASE_URL`: the browsers
  still find the copy at the usual address, so scenarios that spell out `http://127.0.0.1:5173` keep working, and each run
  still learns which files were unfinished.
- `verify-all.mjs` opens no browser, so it has nothing to share. It keeps its own production build for the bundle report.
- The copy of a long `play-all` is no longer removed by the 45-minute clean-up of other runs.

## Also new (26 December): endless animations are paused on test phones

`openPhone` in `scripts/lib/pw.mjs` pauses animations with infinite iterations about a second after they start, because
they were half of the cost of every browser on this machine. `OH_ANIMATE=1` (or `endlessAnimations: true`) leaves
them running, for a check or a screenshot of the animation itself. Tooling owner: please add this to
`docs/api/tooling.md` and pass `endlessAnimations` through from a scenario's options if that is easy.
