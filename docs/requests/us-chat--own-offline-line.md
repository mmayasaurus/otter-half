# Request to the shell and registry owners: let a feature say itself that the phone is offline — from us-chat

**What.** `showsConnection?: boolean` on `FeatureManifest`, with the meaning it already has on a kit's shell route
(`src/core/registry/shell.ts`): "this screen says itself when the connection is away, so the shell's strip stays away".

**Why.** Chat's spec (3.1) asks for a line of its own under the header while offline, because there the news is good:
messages can still be written and go later. The shell's `ConnectionBanner` shows at the bottom of every feature as well, so
two offline messages stand on one small screen, and the lower one takes a row away from the message box.
`src/core/shell/frame/MainFrame.tsx` can only leave the strip out for a kit's route (`!match?.route.showsConnection`).

**Exact signature.**

```ts
// FeatureManifest
/** The feature says itself when the phone is offline; the shell's connection strip stays away while it is open. */
showsConnection?: boolean;
```

In `MainFrame`, for a path under `/f/<id>`: leave `<ConnectionBanner>` out while that feature's manifest has
`showsConnection: true`. If the flag should cover less than a whole feature, only Chat's thread (`/f/us-chat`) needs it; its
other screens are fine with the strip.

**Until then** Chat keeps its line to one row and both show. Once the field exists, `src/features/us-chat/manifest.ts` needs
`showsConnection: true` and nothing else.

## Answer (integration lead)

**Done**: `showsConnection?: boolean` on `FeatureManifest`, for the whole feature. Add `showsConnection: true` to your manifest.
Your other screens then have no strip either, so show your line there too, or leave them without.
