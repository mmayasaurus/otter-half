# Request: `db.refresh` in the `pet-market` test fake, from services

One line in the `db` object of `src/features/pet-market/testing/raft.ts`, beside `load` (its online flag is whatever
`setOnline` sets there):

```ts
refresh: () => Promise.resolve(online),   // db.refresh(coll): Promise<boolean>
```

**Why.** A keyed `rewards.spend` now asks the server with `db.refresh` when the phone does not know the key: the answer to
an earlier payment may have been lost, and then a second try must say "paid", not "cannot afford". The real SDK has had
`refresh` for a while (`docs/api/sdk.md`); the fake has none, so five tests in `screens.test.tsx` fail with
`db.refresh is not a function` (four under "a gift", one under "buying"). The feature's own code needs no change.
