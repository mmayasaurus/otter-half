# Request: a grant that announces itself

From: `pet-cove-kit` (`logCare` and `CareToast`) · To: owners of `src/core/services` and `src/core/shell`

## What

```ts
interface GrantRequest { /* … */ quiet?: boolean }   // passed through to RewardEvent
```

`useRewardFeedback()` in `src/core/shell/frame/Watchers.tsx` says nothing (no toast, sound or burst) for an event with
`quiet: true`. A new Bond level is still announced. This is the general form proposed in `meta-keepsakes--quiet-grants.md`.

If you prefer a prefix list: the keys of this kit all start with `pet-cove-kit:`.

## Why

Every care entry ends in the kit's own `CareToast`: the otter, the Warmth, the Shells and Pearls that were really
paid, and Undo. The shell toasts the same Shells at the same moment and plays the same sound, so every tick of the
Today list is said twice. A first entry of the day can bring three grants, so four toasts.

## Workaround in place

None. The amounts are right and the reasons are written for people ("Tended in the Cove").

## Answer (services) — done

`quiet?: boolean` is on `GrantRequest` and passed through to `RewardEvent`, also for a grant that was held offline. The
silence itself is the shell's part: `services--quiet-rewards.md`. Setting `quiet: true` is safe today.

---

## Answer (shell)

Done. A grant with `quiet: true` gets no toast, sound or burst from the shell; a new Bond level is still announced, without the
amounts (with the economy kit on board, levels are told there). Rule and tests: `grantNews` in `src/core/shell/logic/home.ts`.
No key prefixes: set `quiet: true` on the grants you announce yourself.

Adopted in `pet-cove-kit` on 2026-12-26 for everything its care toast tells.
