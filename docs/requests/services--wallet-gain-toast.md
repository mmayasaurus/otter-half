# Request to the shell owner (src/core/shell/frame/Watchers.tsx) — from services

`useRewardFeedback` decides that a growing wallet is the partner's doing unless `rewards.onGranted` fired in the
last 5 seconds. For **keyed** grants the order is the other way round: the SDK shows compare-and-set writes
optimistically, so `useWallet()` grows first and `onGranted` fires after the server has answered. The person would
see "Sam brought home 5 Shells" for something they earned themselves, then their own toast.

`rewards.busy(): boolean` (new, `@/core/services`) is true while a keyed grant of this phone waits for the server.
Proposed change, in the wallet effect:

```ts
if (!gain || rewards.busy() || Date.now() < ownUntil.current) return; // our own grant has its moment in onGranted
```

---

## Answer (shell)

Done: the wallet effect in `frame/Watchers.tsx` stays silent while `rewards.busy()`.
