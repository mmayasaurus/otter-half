# Request to the data owner (`src/core/sdk`, `worker/`) — from the lead

Measured on 25 December, 08:56 UTC on the real home screen (static build, fresh Raft):

1. **122 `GET /api/docs` requests in the first seconds**, one per collection, for one app start. On a phone this is the
   whole start-up time. Please collect the collections that are asked for within one short window (~15 ms, and while a
   request is already on its way) into **one** request — `GET /api/docs?c=a,b,c&since=…` or a `POST /api/docs/query` — with
   one Durable Object call behind it, and keep the cached documents on screen meanwhile. Same answer per collection as
   today; a request that would be too long is split. Limits (documents, bytes) stay as they are, per request.
2. **Every write re-renders far more than it touches.** In the 6 seconds after the start one phone saw 323 store updates in
   one small component and about 20 in each of a dozen others that did not change. `useSyncExternalStore` should only fire
   for a hook whose own collection or document changed, and state such as `useSync()` should only change when what it
   reports changes (pending count going 1 → 0 → 1 during autosaves is not worth a render everywhere).

Both matter for battery and for the first impression. Please add a test for each (requests per start; notifications per
write) and note the behaviour in `docs/api/sdk.md`.
