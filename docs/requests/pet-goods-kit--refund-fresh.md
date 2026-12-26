# Request: `rewards.refund` should ask the server before it says "nothing to undo"

From: `pet-goods-kit` (`store/live.ts`) · To: owner of `src/core/services`

`refund(key)` looks for the receipt with `findRecord`, which uses `db.load('core.spends')`. `load` reads the server once
per session. When the answer to a `spend` got lost, the receipt exists on the server and not in the cache, so a `refund`
right after the signal returns can answer `false` and the Shells stay spent.

Please use `db.refresh(SPENDS)` there (and reject with `OfflineError` when it resolves false).

Workaround in place: the kit calls `db.refresh('core.spends')` itself before `rewards.refund(key)`.

## Answer (services) — done

`rewards.refund`, `rewards.revoke` and a keyed `rewards.spend` now use `db.refresh` whenever this phone does not know the
key, and reject with `OfflineError` when it resolves false. The kit's own `db.refresh('core.spends')` can go.
