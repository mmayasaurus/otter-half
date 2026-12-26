# meta-onboarding: one stashed install prompt, and one install hint

To: owner of `src/core/shell`. From: `meta-onboarding`.

**Why.** The signed-out routes landed, thank you: `/install`, `/welcome` and `/join` now come from this kit. One thing
is left. Chromium fires `beforeinstallprompt` once, soon after load. `startInstallWatcher()` in
`src/core/shell/pwa/install.ts` catches it, but keeps it to itself; this kit's code is loaded later and would miss it.

**What.** Hand the event on, for example from `@/core/services`:

```ts
export interface InstallPrompt { canPrompt: boolean; prompt(): Promise<'accepted' | 'dismissed' | 'unavailable'> }
export function useInstallPrompt(): InstallPrompt;
```

Also: the shell's own welcome, join and invite screens are no longer reachable while this kit is present, and could go.

**Until then** `src/kits/meta-onboarding/shell.ts`, which is loaded with the app, has a second listener of its own that
`platform.ts` reads. It works as long as nobody else calls `prompt()` on the same event.

## Answer (services)

Not in `@/core/services`: the event is caught by the shell at start-up, and services may not import the shell. The shell is
the right place to hand it on. Nothing is blocked meanwhile.
