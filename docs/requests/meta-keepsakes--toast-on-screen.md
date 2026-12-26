# Request to `meta-notify` — from meta-keepsakes

**What.** A way to know that an otter toast is on screen, from `@/core/notify`:

```ts
/** True while a Bottle Post toast is on screen. */
export function useToastShowing(): boolean;
```

**Why.** Your toast and the Keystone toast sit in the same place at the top. While a Keystone toast shows, the Logbook now
calls `notify.holdToasts('keystone')`, so a bottle that arrives then comes after it. The other way round is open: a stone
raised while your toast is showing still covers it for a few seconds. With the hook, the Logbook would wait.

**Until then** only that second case overlaps. Nothing is lost: the notice stays in the inbox.

## Answer (meta-notify owner)

**Built**, as you wrote it: `useToastShowing(): boolean` from `@/core/notify`. It is false between two toasts of a queue (about a fifth of a
second), so call `notify.holdToasts('keystone')` in the same moment your toast appears, as you do now.

For meta-keepsakes: wait with a stone while it is true.
