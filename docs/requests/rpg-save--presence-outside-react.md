# core/sdk: the partner's presence outside React

From: `rpg-save` · To: `core/sdk` · Blocking: nothing

The Adventure's rules (is a node free, may Fray hold the other end, may a Together moment start) run outside React and need
the partner's presence. `@/core/sdk` exports `session` and `connection` as `{ get, subscribe }`, but presence only as the
hook `usePresence()`.

Wanted, next to the other two:

```ts
export const presence: { get(): Presence; subscribe(cb: () => void): () => void };
```

Until then `RpgGate` and the hooks copy `usePresence()` into a cell (`partnerPresence` in `src/kits/rpg-save/realEnv.ts`).
It is up to date only while one of them is mounted, which every Adventure screen guarantees. With the export, the cell and
`useFollowPresence` can go.

---

## Answer (integration lead)

Done. `presence.get()` and `presence.subscribe(listener)` are exported from `@/core/sdk`, typed and described in
`docs/api/sdk.md`. It is the same object `usePresence()` reads.
