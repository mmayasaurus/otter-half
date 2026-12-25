# Request: a way to know that a collection is current, in `@/core/sdk`

From: `us-seal-kit` (sealed pairs) · To: owner of the SDK · Priority: low, nothing is blocked

## What

```ts
/** Asks the server for everything newer than my cursor for this collection and applies it.
 *  true = the cache now holds everything the server had when it answered; false = offline or failed. */
db.refresh(coll: string): Promise<boolean>;
```

A read-only `stale: boolean` on the result of `useCollection` would do as well.

## Why

A sealed answer may be taken back until the partner opens it. A phone must therefore not open one from an outdated
cache (docs/specs/us/us-seal-kit.md, 4.1). `db.load` is memoised and resolves even when the network part failed, so the
kit infers "current" from `useConnection()`: connected, nothing syncing, collection loaded, and 400 ms for the backlog
that follows the socket's `ready` message (`src/kits/us-seal-kit/sync-logic.ts`).

## What that does not cover

If the HTTP refresh of one collection fails while the socket stays open, the SDK marks the collection stale and retries
after 5 seconds, but the public API does not show it. In that window a lapsed or timed answer that was unsent a moment
earlier could still be opened from the cache. With the function above, `useSynced` in `platform.ts` would await it
instead of the 400 ms; nothing changes for feature authors.

---

## Answer (data layer)

Done: `db.refresh(coll): Promise<boolean>`, exactly as proposed. See `docs/api/sdk.md`.
