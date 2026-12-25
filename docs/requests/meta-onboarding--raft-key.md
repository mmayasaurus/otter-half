# meta-onboarding: say when Raft keys work

To: owner of `meta-settings`. From: `meta-onboarding`.

**Why.** The Raft key plank, the reminder banner and `/welcome/raft-key` are built and tested, and switched off:
`make()` rejects with `NotAvailableError`, and nothing in the public API says so beforehand. A plank nobody can lay
would keep every Raft unfinished.

**What.** One more field, false today:

```ts
export function useRaftKeyStatus(): { available: boolean; mine: boolean; theirs: boolean };
```

**Until then** `RAFT_KEYS = false` in `src/kits/meta-onboarding/live/around.tsx`.
