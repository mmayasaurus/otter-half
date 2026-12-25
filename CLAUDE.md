# Otter Half — working notes for Claude

Otter Half is a private, installable phone web app for one couple: a self-care otter companion world (The Cove),
everyday couple tools (Together), a large arcade of original games for two (Play) and a long-term co-op
role-playing adventure (Adventure). React 19 + TypeScript + Vite + Tailwind v4 on Netlify; one generic Cloudflare
Worker with D1 and a Durable Object per couple (`worker/`).

## Read before changing anything

- `docs/BRIEF.md` — the product: pillars, design laws, originality rules, vocabulary.
- `docs/PLATFORM.md` — the binding engineering contract: layout and ownership, working rules, tooling, the
  module contract, every core API, the meta layer (section 16), the definition of done.
- `docs/api/*.md` — reference for each core area, written by its owner (`FEATURE_GUIDE.md` is the quick start).
- `docs/specs/<domain>/_overview.md` and `docs/specs/<domain>/<module-id>.md` — what each module must do.

## Commands (never `npm`/`npx` for these — run the local binaries)

```bash
bash scripts/dev-up.sh               # start (or reuse) Vite on 127.0.0.1:5173 and the local Worker on :8787
node scripts/check.mjs <id-or-path>  # scoped type check + unit tests for one module, kit or core area
node scripts/play.mjs <id>           # run a module's two-phone scenario (e2e.play.mjs) in real browsers
node scripts/shot.mjs <route>        # screenshot a route at phone size
./node_modules/.bin/vite build       # production build into dist/
```

## Rules that keep parallel work safe

- A module lives in `src/features/<id>/` (routed at `/f/<id>`) or `src/kits/<id>/` (shared code, `index.ts` is
  the only public entry). Ids are prefixed `pet-`, `us-`, `word-`, `arcade-`, `table-`, `party-`, `rpg-`, `meta-`.
- Edit only the module you were given. Features never import another feature; they import `@/core/*`, kits and
  packages. Data goes in collections named `<module-id>.<name>`.
- No per-feature backend code: everything syncs through the document SDK (`@/core/sdk`).
- Build from the UI kit and semantic tokens (`@/core/ui`); both themes; no horizontal scroll at 360 px.
- Everything is original: no real product's name, characters, art, text, levels or look.
- The repository is public: never commit secrets or personal data.
- Do not add or upgrade packages without the owner's say-so.
