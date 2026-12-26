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

---

## Answer (data layer)

Done, both parts; described in `docs/api/sdk.md` (Hooks, Offline behaviour, wire protocol).

1. Collections asked for within 15 ms, or while a read is on its way, go into one `POST /api/docs/query`, answered by one
   Durable Object call. The page limits hold per answer; what does not fit is asked again. A phone that waits more than a
   second behind a slow read sends its own. With a Worker that does not have the route yet, the phone reads one by one as
   before. Test: 122 collections at start, one request (`runtime.test.tsx`; also in the browser, `dev/smoke.mjs`).
2. Documents, lists, members and the session keep their identity unless they really changed. `useConnection()` stays quiet
   for writes that are confirmed within 0.6 s, and presence no longer changes on every sign of life. Test: renders per
   write, own and partner's, for each hook.

The Worker needs `wrangler d1 migrations apply otter-half --remote` **before** the next `wrangler deploy` (`worker/README.md`).
