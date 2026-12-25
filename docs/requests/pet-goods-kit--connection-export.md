# Request: export `connection` from `@/core/sdk`

From: `pet-goods-kit` · To: owner of `src/core/sdk`

`runtime.ts` already has `connection.get()` and `connection.subscribe()`, but the package only exports the hook
`useConnection()`. Outside React the kit needs both: to say "the market needs a signal" at once, and to hand out the
starter things when the signal returns.

Workaround in place (`store/signal.ts`): `navigator.onLine`, plus mounted hooks reporting the realtime state. A purchase
on a phone that has a network but no server waits for the SDK's own timeout before it says so.

---

## Answer (data layer)

Done: `connection` (`get()`, `subscribe(cb)`) is exported from `@/core/sdk`.
