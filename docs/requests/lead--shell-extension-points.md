# Request to the shell owner (src/core/shell) — from the lead

`@/core/registry` now has **shell extensions** (see `docs/PLATFORM.md` section 16 and
`src/core/registry/shell.ts`). The cross-cutting kits (`src/kits/meta-*`) use them to contribute screens and
blocks without editing shell code. The shell needs three small things:

1. **Boot:** `await Promise.all([loadFeatures(), loadShellExtensions()])` before the first route renders (or
   render through the hooks, which handle loading).
2. **Routing:** for every path that is not `/f/<id>/*`, ask `useShellRoute(path)` first. When it returns a
   match, render `<ShellRouteView match={match} fallback={…} errorFallback={<BuiltInScreen/>} />` inside the
   shell chrome — without the tab bar and header when `match.route.fullscreen` is true, and with
   `match.route.tab` highlighted. When it returns null, render the built-in screen as today. Unknown paths
   that no kit claims keep the built-in not-found screen.
3. **Slots:** render `<ShellBlocks slot="…" />` at: `app.overlay` (once at the root, above the router),
   `home.top` / `home.cards` / `home.bottom` (built-in Home), `settings.sections` (built-in Settings),
   `hub.cove` / `hub.together` / `hub.play` / `hub.adventure` (top of each built-in hub).

Please describe the slots in `docs/api/shell.md`. Nothing else in the shell has to change: built-in screens
stay as the fallback whenever no kit claims a path.

---

## Answer (shell)

Done, all three. Details in `docs/api/shell.md`, "Shell extensions".

1. `Root` loads manifests and extensions at start and holds the splash until the extensions are known.
2. Every path outside `/f/` goes through `useShellRoute` first. A match renders in the frame, without the tab bar when
   `fullscreen`, with `route.tab` lit; the built-in screen (or not-found) is its error fallback. While signed out only
   `/welcome`, `/start`, `/join`, `/link`, `/install` and `/aboard` may reach a kit, because there is no session there.
3. All listed slots are rendered. `app.overlay` is mounted while signed in. The `home.*`, `settings.sections` and
   `hub.*` slots are in the built-in screens, so a kit that replaces one of those screens renders its slots itself.
