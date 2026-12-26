# The app shell

**New here? Read [FEATURE_GUIDE.md](FEATURE_GUIDE.md) first: the quick start, and what everybody must know.**

`src/core/shell` is everything around the features: start-up, pairing, the tab bar, Home, the hubs, the frame a
feature runs in, inbox, activity, settings and the installable-app parts (`public/`). It sits at the top of the
import order, so **features and kits never import it**. You reach it through your manifest, your widget, the
services, and shell extensions. This page says what you get and what is expected of you.

- [Quick answers](#quick-answers) · [Routes](#routes) · [How a feature is hosted](#how-a-feature-is-hosted)
- [Widgets](#widgets) · [Today rows, quick actions, settings blocks](#today-rows-quick-actions-settings-blocks)
- [Badges and the inbox](#badges-and-the-inbox) · [What the shell listens to](#what-the-shell-listens-to)
- [Shell extensions](#shell-extensions-for-kits) · [Start-up and signing in](#start-up-and-signing-in)
- [Offline, updates and installing](#offline-updates-and-installing) · [Exports](#exports) · [Testing](#testing)

## Quick answers

| I want to… | Do this |
| --- | --- |
| appear in a hub | nothing: a listed manifest is a tile. `listed: false` or `status: 'hidden'` keeps you out |
| open a screen | `go(link('us-lists', '/list/abc'))` from `@/core/nav` |
| go back | `<Screen back>` or `back()`; with no history it goes to the parent, then Home |
| show a badge | send an inbox item with your feature id; reading it clears the badge |
| tell the partner something | `notify.partner(…)`; the shell shows the toast on their phone |
| celebrate a reward | nothing: `rewards.grant(…)` is announced for you |
| need two people | `needsPartner: true`; you are not mounted until the partner has joined |
| be on Home | give the manifest a `widget` |

## Routes

| Path | Screen | Tab bar |
| --- | --- | --- |
| `/` | Home | yes |
| `/cove` `/together` `/play` `/adventure` | hubs | yes |
| `/f/<id>` and `/f/<id>/…` | your feature, full screen | no |
| `/inbox` `/activity` | inbox, what you two have been up to | no |
| `/invite` | invite code, QR code and share link (or "all aboard" when paired) | no |
| `/settings` | settings; also `/settings/profile`, `/settings/link-device`, `/settings/about` | no |
| `/welcome` `/start/you` `/start/otter` `/start/raft` | first run; signed in they lead to Home | no |
| `/join/<code>` `/link/<code>` | invite link, second-device link (also without a code) | no |
| anything else | a friendly not-found screen | no |

A kit can claim any of these except `/f/…` (see [Shell extensions](#shell-extensions-for-kits)). Then its screen shows
and the built-in one is what appears if the kit's screen crashes.

## How a feature is hosted

`/f/<id>` renders the default export of `load()` with no props, filling the whole height. The host gives you:

- **Lazy loading** with a skeleton, and a `Suspense` boundary: you may suspend.
- **A recover screen** if you throw: "Try again" remounts you, "Back" leaves. Opening another address resets it.
  A chunk that no longer exists after a deploy asks for a refresh instead of blaming you.
- **`needsPartner`**: an unpaired person sees a warm "this one takes two" with an invite button.
- **Scroll memory**: going back to a screen puts its scrolling element where it was. It works for `Screen` bodies and
  for any element that scrolls; opening a new screen starts at the top.
- **Presence**: the partner's Home says "Sam is in Tidestack", from your title. Sub-paths are never shared, features of
  the Cove only ever read "in the Cove", and hidden features are not named.
- **Recents**: opening you puts you in "Jump back in" (this device only).

Expected of you: render a `Screen` (it draws the header, safe areas and back button), keep your sub-screens under
your own path with `useNav()`, and make every deep link you put in `notify` or `activity` work from a cold start.
Unknown ids, and spicy features that are not switched on by both partners, show the not-found screen.

## Widgets

A widget is a small live card on Home: `widget: () => import('./Widget')`, a component with **no props**.

**The shell draws the frame**: the card, your icon and title (tapping it opens the feature), your unread count, a
skeleton while you load, and an error boundary. **You draw only the body.** If you wrap it in one `<Card>`, the shell
flattens it so there is no card inside a card.

| Rule | Value |
| --- | --- |
| Width | 280 to 480 px; design for 290 |
| Height | aim for 60 to 130 px; anything past 240 px is cut off |
| Tone | your category's tone is already set |
| Nothing to say | return `null` and the whole card disappears |
| How many | 6 chosen automatically: unread first, then recently used, then `order`. Each person can pick their own, up to 8 |

Do
- show **one live fact and at most one action**: "Sam's move in Four Shells", tonight's question, the next date.
- work unpaired, empty and offline, with a useful line each time.
- keep the collection you read small, and link with `go(link(id, …))` to the exact place.

Don't
- repeat your title or icon: they are right above you.
- scroll, open sheets on mount, autoplay sound, run a canvas or an interval faster than once a second.
- pay rewards, notify or write on mount: Home mounts you whenever it is shown.

```tsx
import { Skeleton } from '@/core/ui';
import { useCollection } from '@/core/sdk';

interface Item { text: string; done: boolean }

export default function Widget() {
  const { docs, loading } = useCollection<Item>('us-lists.items');
  if (loading) return <Skeleton variant="text" lines={2} />;
  const open = docs.filter((d) => !d.data.done).slice(0, 3);
  if (open.length === 0) return <p className="text-ink-2">Nothing left to get.</p>;
  return <ul>{open.map((d) => <li key={d.id}>{d.data.text}</li>)}</ul>;
}
```

## Today rows, quick actions, settings blocks

All three are optional manifest fields, rendered by the built-in screens (types in `@/core/registry`).

- `showsConnection: true` in the manifest: your screens say themselves when the phone is offline, and the shell's strip
  stays away while the feature is open.
- `atStart()` runs once, a few seconds after sign-in, wherever the app opened: for work left over from a time without signal.
  `atStart: () => import('./outbox').then((m) => m.send())` keeps the first download small.
- `todayItem()` is a **hook**, called once per render in a component of its own. Return
  `{ label, icon, link, state, order }` or `null`. States: `open`, `done`, `saved-for-partner`. Lower `order` first.
- `quickActions`: pills on Home ("Add to a list"). At most two per feature and six in all, most recently used first.
- `settings: () => import('./Settings')`: a block on the Settings screen under your title. Render rows, no frame.

## Badges and the inbox

Badges are **unread inbox items counted per `feature` id**. They show on your tile, your widget, your tab, and the
bell on Home. There is no separate badge API.

- `notify.partner({ feature, title, body?, link, kind, key })`. With a `key`, a repeat replaces the old item.
- `kind: 'turn'` leads "Waiting for you" on Home. `gift`, `nudge` and `info` follow. Several items of one feature
  share a row.
- Opening an item marks it read and goes to `link`, or to your feature when the link is not a path in this app.
- While an item's `link` is on screen no toast is shown for it. **Mark your own items read** when the person arrives
  another way: `useInbox().markRead(id)`.

## What the shell listens to

Mounted once for the signed-in app, on every screen:

| Source | What happens |
| --- | --- |
| new inbox item while the app is open | a toast with "Open"; several at once become one. The backlog at start-up is silent |
| `rewards.onGranted` | amounts in a toast, a coin or pearl sound, a burst for Pearls and for a new Bond level. With `quiet: true` only a new level is told |
| the wallet growing on its own | "Sam brought home 5 Shells" |
| `onSyncError` | the change was undone; one calm toast per burst |
| connection state | a strip after a short grace period; it says how many changes are waiting |
| the partner joining | hearts and a welcome, once per device |
| channel `core.shell.wave` | hearts when the partner taps your otter |

So **do not toast** your own rewards or incoming notices. If your screen shows a reward itself, grant it with
`quiet: true`.

Two duties move to a kit together with its screen, so nothing is said twice. When a kit claims `/inbox`, the shell stops
announcing inbox items. When a kit claims `/purse`, the shell stops announcing level-ups, grants whose key starts with
`meta-economy:`, and the wallet growing on its own; plain `rewards.grant` calls still get their toast.

### Presence and privacy

The shell publishes the place through `shapePresence` from `@/core/consent`, and reads as unseen until that
level is loaded and confirmed by the server (before a privacy document exists: here, without a place). Someone who chose
not to be seen publishes `'unseen'` (`usePresence().at`), and someone on a quiet tide has
`veil: true` in `meta-home.float/<member>`. Home treats both as "not here". If you show presence yourself, do the same.

## Shell extensions (for kits)

`src/kits/<kit>/shell.ts` exports `defineShell({ id, routes, blocks })` (`docs/PLATFORM.md` section 16).

**Routes.** The shell asks the extensions first for every path outside `/f/`. A match renders inside the frame: tab
bar visible unless `fullscreen: true`, `tab` highlighted. `showsConnection: true` means that the screen itself says when the
phone is offline or still sending; the shell's strip above the tab bar then stays away. The built-in screen for the same path, or not-found, is the
error fallback. You get `{ params }`, and you render your own `Screen`. Its back button is on by default: pass
`back={false}` on a tab's root screen.

**Signed out** only these first segments may reach a kit: `/welcome`, `/start`, `/join`, `/link`, `/install`,
`/aboard`. Every other address behaves like `/welcome`. There is no session there, so `useMe()` throws. If your
screen signs the person in, navigate yourself afterwards.

**Slots.** `<ShellBlocks slot>` renders every block of a slot in `order`, each lazy and with its own error boundary.

| Slot | Where | Room |
| --- | --- | --- |
| `app.overlay` | once, directly in `document.body`, while signed in | position yourself (`fixed`) with `z-index: var(--oh-z-float)` to stay under sheets or `var(--oh-z-toast)` to stay above them; do not cover the tab bar |
| `home.top` | below the wallet, above everything else | one short thing that matters today |
| `home.cards` | after the widgets | full-width cards, 24 px apart |
| `home.bottom` | end of Home | quiet things |
| `settings.sections` | after "This device" | whole sections with their own heading |
| `hub.cove` `hub.together` `hub.play` `hub.adventure` | top of the built-in hub, hidden while searching | one card |

Blocks get no props. Return `null` for nothing: no gap is left. A block whose code cannot be fetched (no signal) shows nothing
and is fetched again until it arrives; one whose code throws is left out, with a line in the console. The slots live in the **built-in** screens: a kit that
replaces `/`, `/settings` or a hub renders those slots itself with `<ShellBlocks slot="home.cards" />`.

A route's screen is the page's `<main>`: a `Screen` brings one. A screen that draws its own frame, as Home does, renders one
`<main>` itself, as its scroll container.

## Start-up and signing in

1. `Root` applies the theme, unlocks audio on the first touch, and loads manifests and extensions.
2. A splash shows until the session has been read from the device. This works offline.
3. Signed out: onboarding. Answers are kept on the device, so a reload loses nothing. An invite link goes straight to
   "Climb aboard". Codes ignore case, spaces and dashes, and a pasted link works in the code field.
4. The creator lands on the invite screen and can go in alone; the joiner lands on Home. Home keeps an invite card
   until the partner has joined.

When the session ends (signed out or Raft deleted, here or from the other phone) `Root` clears recents, drafts, hub
filters, cached photos and the push subscription on this device and shows the welcome page. A toast says so when the phone
is still signed out three seconds later, except on `/welcome/adrift`, which explains it. A Raft that is left and started
again at once stays quiet.
Screens that call `session.signOut()` have nothing to tidy. The theme and sound stay.

## Offline, updates and installing

- `public/sw.js` runs only in production builds. The page itself is network-first with the cached copy as fallback;
  hashed files under `/assets/` are cache-first. `/api/` is never cached.
- `public/push-sw.js` (a copy of `src/kits/meta-push/public/push-sw.js`; copy it again when that file changes) is loaded
  by `sw.js` and adds the push listeners. `icons/badge-96.png` is its status-bar icon.
- A new version waits for the person: a small card with "Refresh".
- Installing is offered on Home once, and always from Settings: the browser's own prompt where it exists, written
  steps on iPhone and iPad.
- In a feature that was never opened online, being offline shows a clear message instead of an error.

## Exports

`@/core/shell/App` exports `App` (default and named), for `src/main.tsx`. `@/core/shell` adds the constants used by
tests and tools: `HUBS`, `PLAY_GROUPS`, `TABS` and the types `HubCategory`, `TabId`.

## Testing

`node scripts/shot.mjs /` (or any route) and `play.mjs` go through this shell. Stable handles: `[data-screen="home"]`,
`[data-widget="<id>"]`, `[data-feature="<id>"]` on hub tiles, `data-testid="presence-line"` and `data-testid="code"`.

`node scripts/play.mjs src/core/shell` runs the shell's own scenario: tabs, hosting a hidden feature by its address, not
found, a reload, and the Raft being deleted from the other phone. Pairing through the screens is in the scenario of
`meta-onboarding`.
