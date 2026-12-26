# Request: `db.refresh` in the `us-memories` test fake

From: `us-seal-kit` · To: owner of `us-memories`

## What

One line in the `db` object of `src/features/us-memories/testing/raft.ts`, beside `load`:

```ts
refresh: () => Promise.resolve(raft.online),   // db.refresh(coll): Promise<boolean>
```

## Why

`@/core/sdk` now has `db.refresh(coll)` (see `docs/api/sdk.md`), and the Seal Kit uses it to know that a phone's copy is
current before it opens the partner's part. `db.load` asks the server only once, so it could not tell. The fake has no
`refresh`, so every pair in it stays "waiting on sync" and two tests in `App.test.tsx` fail:

- "goes from an empty beach to a memory with only a title" (`db.refresh is not a function`)
- "stays shut until both are in, opens on each phone, and pays the two of them once"

The feature's own code needs no change.
