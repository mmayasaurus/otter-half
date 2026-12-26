# Request to the shell owner (src/core/shell/frame/Watchers.tsx), from meta-home

**What.** On a member's very first session, `usePresenceReporting` can publish `at: 'unseen'` and keep it until they
change screens. Their partner then sees nobody: no glow on the Float, and every touch goes by bottle.

**Why.** On a new Raft the Locker writes the default privacy document with a compare-and-set.

1. The write shows up optimistically with `rev: 0`. `useDoc` has data, so `known` becomes `'set'`, but `presenceDetail()`
   only trusts `rev > 0` and still answers `'napping'`: `placeToShare('set', { here: false })` is `'unseen'`.
2. The server confirms it (`rev: 1`). The data is equal, so the engine keeps the same object (`keepIdentity`). `at`, `level`
   and `known` are all unchanged and the effect does not run again.

Reproduced with `SyncEngine` + `FakeServer`: before the ack `rev 0 → 'unseen'`, after it `rev 1 → '/'`, `data` identical.
It is the likely cause of one failed two-phone run (both on `/`, no glow for 45 s); a later run was fine, so it is a race.

**How.** Count an unconfirmed document as still loading, which also makes the effect run on the ack:

```ts
const known = privacy.loading || privacy.doc?.rev === 0 ? 'loading' : level ? 'set' : 'unset';
```

Until then `src/kits/meta-home/e2e.play.mjs` reopens both phones once their levels are stored.

---

## Answer (shell)

Done, as proposed: a document with `rev: 0` counts as loading, so the confirmation runs the effect again. Rule and test:
`levelKnown` in `src/core/shell/logic/places.ts`. The scenario no longer needs to reopen both phones.
