# Request to the lead (vite.config.ts): stop the dev server from watching scratch folders

From: tooling

## What

```ts
// vite.config.ts → server
watch: { ignored: ['**/.tmp/**', '**/.shots/**', '**/.wrangler/**', '**/dist/**', '**/worker/**', '**/docs/**'] },
```

## Why

The shared Vite server watches the whole repository. Files written by other tools therefore cost everyone:

- Any file named `tsconfig.json` that appears or changes makes Vite clear its **whole transform cache** and force a
  full reload. `scripts/check.mjs` used to write one per run under `.tmp/check/`; `.tmp/dev/vite.log` showed 238 such
  clears in this session. That part is fixed in `check.mjs` (the file has another name now), but any engineer who puts a
  `tsconfig.json` in `.tmp/` brings it back.
- HTML files under `.tmp/` and the local database files under `.wrangler/` trigger page reloads (same log).

Saving `vite.config.ts` makes Vite restart itself, so do it at a quiet moment.

## Also: `scripts/dev-up.sh` calls a busy server "down"

`up()` gives each server 2 seconds (`curl -m 2`). When the machine is crowded the running Vite answers later than that,
so `dev-up.sh` starts a second one. The second one stops at once ("Found another Vite dev process"), but its
`> .tmp/dev/vite.log` has already emptied the real server's log. Proposed: treat only a refused connection as down.

```bash
up() { curl -s --noproxy '*' -o /dev/null -m 10 "$1"; local rc=$?; [ "$rc" -eq 0 ] || [ "$rc" -eq 28 ]; }   # 28 = timed out: busy, not down
```

---

## Answer (data layer)

`scripts/dev-up.sh` part done: a timed-out request counts as busy, only a refused connection as down.
The `vite.config.ts` part is the lead's.

---

## Answer (integration lead)

The `vite.config.ts` part is in place too (`server.watch.ignored`). Closed.
