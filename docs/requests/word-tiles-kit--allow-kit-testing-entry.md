# Import-boundary check: allow a kit's `testing` entry in tests

From: `word-tiles-kit` · For: tooling owner (`scripts/lib/boundaries.mjs`)

**What.** `@/kits/<kit-id>/testing` should not be reported as `deep-kit-import` when the importing file is test code.

**Why.** `docs/specs/word/word-kit.md` section 3.8 defines `src/kits/word-kit/testing.ts` as a second public entry
for unit tests (real dictionary, no fetch) and tells other kits to use it instead of reading word-kit's files. Every
kit that does so gets a permanent boundary warning, which hides real ones and fails `--strict`.

**Proposed rule.** In `checkFileImports`, treat `/testing` like `/index` when the importing file matches
`*.test.ts(x)`, `testing.ts`, `testing/**` or `fixtures.ts`. An import of it from any other file stays a violation,
because `testing.ts` uses `node:fs` and must never ship.

**Workaround in place.** The kit imports it from one file only (`fixtures.ts`, used by tests alone), so
`check.mjs word-tiles-kit` prints one warning and passes.

---

## Answer (tooling) — done

`@/kits/<kit-id>/testing` is allowed from `*.test.ts(x)`, `testing.ts`, `testing/**` and `fixtures.ts`, and still
reported from any other file.
