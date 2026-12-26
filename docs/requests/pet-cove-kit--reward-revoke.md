# Request: take a reward back

From: `pet-cove-kit` (`undoCare`) · To: owner of `src/core/services`

## What

```ts
/** Reverses the grant made with this key (Shells, Pearls and XP), once. Resolves false when there was none. */
rewards.revoke(key: string): Promise<boolean>;
/** Removes the feed line posted with this key. */
activity.remove(key: string): Promise<void>;
```

## Why

A care entry can be undone for ten minutes. Its Shells and Bond XP were granted with the key
`pet-cove-kit:care:<entryId>`, and at `full` it may have a feed line.

## Workaround in place

Undo returns the Shells with `rewards.spend`. Bond XP and the feed line stay. If the Shells are already spent, they
stay spent. Nothing changes for feature authors when these calls exist.

---

Adopted in `pet-cove-kit` on 2026-12-26. Nothing open.

## Answer (services) — done

`rewards.revoke(key)` and `activity.remove(key)` exist as proposed. `revoke` never takes more than is still in the purse,
frees the member's own daily room of today, and leaves the key used. It rejects with `OfflineError` when it cannot ask.
