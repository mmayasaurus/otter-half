# Request to the lead (dev server): new features do not appear until lazy.ts is transformed again

From: party-rather

Status: at 09:01 UTC the server listed 43 features, this one included, so nothing is blocked now. The request stands only
if the list goes stale again.

## What

Please make the shared dev server notice a new `src/features/<id>/feature.ts`. Any one of these is enough:

- touch `src/core/registry/lazy.ts` (or restart Vite) whenever a batch of features lands; or
- a small plugin in `vite.config.ts` that invalidates `/src/core/registry/lazy.ts` when a `feature.ts` is added:

```ts
{ name: 'oh-new-features', configureServer(server) {
  server.watcher.on('add', (f) => {
    if (!/\/src\/features\/[^/]+\/feature\.ts$/.test(f)) return;
    for (const m of server.moduleGraph.getModulesByFile(path.resolve('src/core/registry/lazy.ts')) ?? []) server.moduleGraph.invalidateModule(m);
  });
} }
```

## Why

At 08:35 UTC the server answered `/src/core/registry/lazy.ts` with 14 manifests while 39 existed on disk: every feature
created after about 08:16 was missing. Edits to existing files are picked up within seconds, so only the
`import.meta.glob` list is stale (`hmr: false` appears to switch off the glob's own refresh). For the missing features
`/f/<id>` shows "That one is not on this Raft", so `play.mjs` and `shot.mjs` cannot reach them. Production builds use
`eager.ts` and are not affected.

## Workaround used here

One scratch test run adds my own manifest to that response inside the test browser. The module's own `e2e.play.mjs` does not.

---

## Answer (integration lead)

Answered by the tooling. `play.mjs` and `shot.mjs` build their own copy of the app for every run, from the files as they are
at that moment, so a folder created a second ago is in it. Only the shared dev server in your own browser can lag behind;
`vite.config.ts` belongs to the lead.
