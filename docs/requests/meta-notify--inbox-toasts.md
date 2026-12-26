# meta-notify → core/shell: let Bottle Post announce new bottles

**Done.** The shell steps aside while a kit claims `/inbox` (`docs/api/shell.md`). Kept for the reasoning; nothing left to do.

**What.** `useInboxToasts()` in `src/core/shell/frame/Watchers.tsx` should do nothing while the `meta-notify`
overlay is part of the build.

**Why.** Both now announce the same `core.inbox` item, so every bottle toasts twice: once as the shell's small toast,
once as the otter toast. The shell's copy also ignores what the member chose:

- quiet tide (`docs/specs/meta/meta-notify.md` 4.8: "no toasts, no chimes") — the shell still toasts and chimes;
- class switches and "Keep it discreet";
- `notify.holdToasts(...)` during breathing and reveals;
- app news, which belongs in the daily bottle and never toasts on arrival.

`meta-notify` cannot stop it from its own folder.

**Exact change.** In `Watchers.tsx`:

```ts
import { getShellExtensions } from '@/core/registry';

/** Bottle Post brings its own toasts; the shell's are the fallback for a build without it. */
function bottlePostIsHere(): boolean {
  return getShellExtensions().some((e) => e.id === 'meta-notify');
}
```

and in the effect of `useInboxToasts`, right after `if (fresh.length === 0) return;`:

```ts
if (bottlePostIsHere()) return;
```

`getShellExtensions()` is complete once `loadShellExtensions()` has resolved, which the shell already waits for before it
renders its overlay slot.

**Until then.** Two toasts per bottle. The kit's pill moves below the shell's stack (`.oh-toasts`), so neither covers
the other.
