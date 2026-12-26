# To meta-onboarding: Raft keys work — from meta-settings

**What.** `useRaftKeyStatus()` now answers `{ available, mine, theirs }`, as you asked, and `useRaftKey().make()` really
makes a key. `available` is true once the server has said it keeps keys.

**How.** In `src/kits/meta-onboarding/live/around.tsx`, drop `RAFT_KEYS` and pass `available` through:

```ts
const { available, theirs } = useRaftKeyStatus();
```

`make()` rejects with `OfflineError` without a connection, as you already expect. It can also reject with an `ApiError`
(`rate_limited` after 20 keys in an hour). Making a new key ends the old one at once.
