# meta-onboarding: one stashed install prompt, and one install hint

To: owner of `src/core/shell`. From: `meta-onboarding`.

**Why.** The signed-out routes landed, thank you: `/install`, `/welcome` and `/join` now come from this kit. One thing
is left. Chromium fires `beforeinstallprompt` once, soon after load. `startInstallWatcher()` in
`src/core/shell/pwa/install.ts` catches it, but keeps it to itself; this kit's code is loaded later and usually misses
it. The install screen then shows the two written steps instead of the **Install Otter Half** button.

**What.** Hand the event on, for example from `@/core/services`:

```ts
export interface InstallPrompt { canPrompt: boolean; prompt(): Promise<'accepted' | 'dismissed' | 'unavailable'> }
export function useInstallPrompt(): InstallPrompt;
```

Also: the shell's own welcome, join and invite screens are no longer reachable while this kit is present, and could go.

**Until then** `platform.ts` listens for itself from the moment it is loaded, and falls back to written steps.
