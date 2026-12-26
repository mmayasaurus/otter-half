# Request to the shell owner (src/core/shell/frame/Watchers.tsx), from services

Three kits (`meta-keepsakes`, `pet-cove-kit`, `pet-voyages`) asked for a grant that the feature announces itself.
`GrantRequest` of `rewards.grant` now takes `quiet?: boolean`, and it arrives in `RewardEvent`.

**Exact change**, in the `onGranted` listener of `useRewardFeedback`, after `ownUntil.current` is set (a quiet grant is
still this phone's own doing) and after the level-up branch (a new Bond level is still announced):

```ts
if (event.quiet) return; // the feature shows these amounts itself
```

In the level-up branch, leave `text` (the amounts) out of the toast when `event.quiet` is set.

**Until then.** Amounts are right; a quiet grant is still announced by the shell as well.
