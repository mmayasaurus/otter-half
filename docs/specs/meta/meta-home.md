# meta-home — The Float (home dashboard)

Kind: kit · Size: L · Priority: 1 · Depends on: `meta-voice`, `meta-economy`, `meta-rhythm`, `meta-notify`, `meta-hub`
Code: `src/kits/meta-home/` · Mounted by the shell at route `/` · Never imported by another kit.

Read with `docs/BRIEF.md`, `docs/PLATFORM.md` (sections 5 to 16) and `docs/specs/meta/_overview.md`. Order of
authority: PLATFORM.md, then this file, then the overview. What changed since the first version is in section 12.

---

## 0. Platform binding (read first)

`shell.ts` is the kit's only way into the app; nobody edits `src/core/shell`, and there is no shell-owned wiring file.

```ts
// src/kits/meta-home/shell.ts (bundled eagerly: types and defineShell only)
export default defineShell({
  id: 'meta-home',
  routes: [{ path: '/', load: () => import('./HomeRoute'), tab: 'home' }],          // default export: HomeScreen
  blocks: {
    'app.overlay':       [{ id: 'touch-host', load: () => import('./blocks/TouchHostBlock'), order: 20 }],
    'settings.sections': [{ id: 'float', load: () => import('./blocks/SettingsBlock'), order: 55 }],
  },
});
```

**Claiming `/` removes the built-in Home, so this screen must render the slots other kits already fill:**

| Slot | Where on the Float | Who fills it today |
|---|---|---|
| `home.top` | Under the greeting (the welcome-back place, 4.14) | recap: `ashore` |
| `meta-home.invite` (new, defined here) | Above the touch row, solo float only | onboarding: `InviteChip` |
| `home.cards` | Start of the Cards section (4.10) | recap, seasons, rhythm, onboarding, settings |
| `home.bottom` | Just above the dock | nobody yet |

Blocks frame themselves, return `null` when they have nothing, and own their own dismissal. Render a slot's wrapper
with `empty:hidden`, so an empty slot leaves no gap.

**Imports.** `@/core/*` (the facades `copy`, `rewards`, `days`, `notify`, `feed`, `keepsakes`, `almanac`, `consent`
included) and `@/kits/pet-otter-kit`. Never `meta-onboarding`, `meta-recap`, `meta-hub` or any other meta kit
directly: they have no facade and reach the Float through the slots above. `configureHome` stays as the seam for
tests, the demo page and the kit's own defaults (`platform.ts` calls it with the otter art, `usePresenceShared` from
`presenceDetail() !== 'napping'` and `useSeason` from `@/core/almanac`). The live app passes no `systemCards`,
`InviteSlot` or `useWelcomeBack`: **slots, never both paths.**

---

## 1. Summary and fantasy

The Float is the first thing either partner sees: both otters drifting side by side on water tinted by the season
and the hour, with everything worth a tap today inside one thumb-scroll. One tap sends a chirp, a coo, a chuckle or
a whistle across the water; if your partner is in the app their otter reacts on your screen within a second, and if
they are not, it becomes a small bottle that is waiting when they next float by. The screen has a visible end:
when today's small set is done the otters drift together, hold paws and the lights go down a little. Nothing here
counts what anyone missed, and nothing here needs both people to be useful.

---

## 2. Modes and two-player model

Model: **shared state plus realtime presence.** There are no turns and no versus.

### 2.1 What each partner sees

| Thing | Me | My partner |
|---|---|---|
| My otter | Left side, my real pose, my own states (tucked in, ashore, quiet tide moon) | Right side on their screen, showing **only what I chose to share**: ashore, napping (opt-in), a shared sky badge |
| Presence | Whether my partner is in the app right now, as a soft glow and ripple rings | The same about me, unless I veiled it (quiet tide, or presence share set to private) |
| Touches | One tap sends; my otter gestures at once; a stamp says "landed" or "bottled" | Live: their otter (mine, on their screen) gestures with sound. Away: one bottle in Bottle Post and a replay on their next visit |
| Today's set | My own 3 to 5 chips, chosen by my private Pace | Their own set. Neither sees the other's set, count or progress |
| Tucked in | My screen dims; my picture shows both otters holding paws | Nothing, unless I tapped "That's me for today" with napping share on: then my otter naps on their screen |
| Cards, Wake, Tide Chart | Shared data, identical on both phones; dismissals are private per member | Same |
| Quick dock | My four shortcuts | Their four shortcuts |

Never shown to the partner: last-seen time, when a touch was replayed, what was dismissed, Pace, quiet tide, how
many chips were done.

### 2.2 When the partner is away or offline

| Situation | What happens |
|---|---|
| Partner not in the app | Touches take the bottle path (4.4). Everything else on the screen is unchanged. |
| Partner in the app but veiled | Treated exactly as "not in the app". The sender cannot tell the difference. |
| I am offline | "At sea" chip with the count of queued writes. Touches still play locally and queue as bottles. Cached sections render. Presence shows nobody. |
| No partner yet (solo float) | Partner otter is an outline, "Room for one more". Touch row is a local sound toy. Paw Hold section is hidden. Everything else works. |
| Partner ashore | Their otter is drawn as an empty float ring with a little flag. Touches still send as bottles. No section changes. |
| Partner quiet for weeks | Nothing on the Float changes or announces it. |

### 2.3 The four screen states

| State | Trigger | Summary |
|---|---|---|
| Solo float | `usePartner() === null` | Invite slot, outline otter, no Pearl chip, no Paw Hold |
| All tucked in | `useTuckedIn().tuckedIn` for my current local day | Night-water scene, otters holding paws, calm strip instead of chips, soft dim; nothing disabled |
| Offline | `useConnection().online === false` or `pendingWrites > 0` for more than 2 s | "At sea" chip under the header |
| Welcome back | this is my first open after 3 or more local days (4.14) | Own otter waves, the welcome slot sits under the scene, all numeric backlog counts are suppressed |

States combine freely (solo and offline, tucked in and welcome back, and so on). Rules for each are in section 4.

### 2.4 Two-phone touch round trip (the reference scenario)

1. Ana and Bo both have the app open. Bo is on a game screen, Ana is on the Float. Ana sees a glow under Bo's otter.
2. Ana taps **coo**. At 0 ms her otter does the hug pose, the coo sound plays, a heart glyph leaves her otter.
3. Ana's phone sends `{t:'touch', id, touch:'coo'}` on channel `meta-home.touch`.
4. Bo's `TouchHost` (mounted app-wide) receives it, plays the coo at 60% volume, shows a toast "Ana cooed at you",
   and sends `{t:'ack', id}`.
5. Ana's phone gets the ack (typically under 300 ms). Bo's otter on Ana's screen does the hug pose; a "Landed"
   stamp shows for 1.2 s. No document is written for the touch itself.
6. Bo closes the app. Ana taps **chirp** twice. No presence, so each chirp goes the bottle path: a counter and a
   sequence entry in `meta-home.touchdays/{ana}_{day}`, and one inbox notice (collapsed by tag, so its count is 2) that
   reads "Ana sent 2 little hellos". Ana sees "Bottled for Bo".
7. Bo opens the app that evening. The bottle icon has a dot. 600 ms after the Float mounts, Ana's otter chirps
   twice (900 ms apart) with the caption "2 chirps from Ana". Bo's private cursor advances and the notice is marked
   read. Ana's phone learns nothing about when that happened.

---

## 3. Public API and screen

### 3.1 Exports (`src/kits/meta-home/index.ts`)

```ts
// MemberId, DeepLink and DayKey are plain strings; HomeCard is this kit's own type (types.ts):
// { id: string; priority: number; dismissible?: boolean; render(): JSX.Element }

// ---- screen and hosts ------------------------------------------------------
export function HomeScreen(): JSX.Element;            // route /
export function TouchHost(): JSX.Element;             // mounted ONCE through the app.overlay slot; renders nothing
                                                      // visible; receives live touches anywhere in the app, acks
                                                      // them, keeps my float doc honest, detects absence
export function HomeSettingsSection(): JSX.Element;   // the "Float" block for the Locker to mount

// ---- touches -----------------------------------------------------------------
export type TouchId = 'chirp' | 'coo' | 'chuckle' | 'whistle';
export function sendTouch(id: TouchId): Promise<void>;   // resolves once the route is decided (landed, bottled or queued)
export type TouchPhase = 'idle' | 'sending' | 'landed' | 'bottled' | 'queued' | 'resting' | 'practice';
export interface TouchStatus { phase: TouchPhase; touch?: TouchId; id?: string; at?: number }
export function useTouchStatus(): TouchStatus;           // last outgoing touch, for stamps and captions
export function useIncomingTouch(): { touch: TouchId; id: string; via: 'live' | 'bottle' } | null; // current replay frame

// ---- components (overview 6.7) ---------------------------------------------
export function OtterPair(p: { onTapMine(): void; onTapTheirs(): void }): JSX.Element;
export function TodayRow(): JSX.Element;
export function QuickDock(): JSX.Element;
export function TouchWheel(p: { open: boolean; onClose(): void }): JSX.Element;

// ---- composition (this kit's own defaults, tests and the demo page; see section 0) ------
export function configureHome(wiring: HomeWiring): void;

export interface HomeWiring {
  /** Otter art. Defaults to the built-in PlainOtter so the kit builds before pet-otter-kit exists. */
  otterArt?: OtterArt;
  /** Card hooks from kits that have no feature manifest (crates, planks, Tide Goal, season path, report, Raft Day,
   *  the Locker's card). Feature modules use their manifest instead. */
  systemCards?: readonly (() => HomeCard | null)[];
  /** Rendered in place of the touch row caption while solo floating (meta-onboarding's InviteChip). */
  InviteSlot?: () => JSX.Element | null;
  /** Hook. Non-null while a welcome-back moment is active (meta-recap's AshoreCards). */
  useWelcomeBack?: () => { render(): JSX.Element } | null;
  /** Hook. A member's deliberately shared mood badge, or null. */
  useSky?: (memberId: MemberId) => { badge: JSX.Element; label: string } | null;
  /** Hook. Season for the scene tint. Default: month plus the `hemisphere` device pref. */
  useSeason?: () => SeasonId;
  /** Hook. False when my presence level in the Locker is the private one ("napping"). Default: always true. */
  usePresenceShared?: () => boolean;
  links?: Partial<{ cove: DeepLink; invite: DeepLink; inbox: DeepLink; purse: DeepLink; wake: DeepLink; settings: DeepLink; hub: DeepLink }>;
}
export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';

export type HomePose = 'float' | 'wave' | 'hug' | 'cheer' | 'paws-up' | 'nap-blanket' | 'sleep-kelp' | 'hold-left' | 'hold-right';
export type HomeFace = 'content' | 'happy' | 'tender' | 'cheeky' | 'sleepy';
export interface OtterArt {
  Otter(p: {
    memberId?: MemberId; pose: HomePose; face?: HomeFace; size: number; facing: 'left' | 'right';
    animate?: boolean; outline?: boolean; label?: string; onTap?(): void;
  }): JSX.Element;
  Backdrop?(p: { timeOfDay: 'dawn' | 'day' | 'dusk' | 'night'; children?: React.ReactNode }): JSX.Element;
  playCall?(call: TouchId, o?: { volume?: number }): void;
}

// ---- pure logic, exported for tests ----------------------------------------
export { selectTodaySet, orderCards, tuckDecision, partnerView, sceneTint, resolveDock,
         bottleCopy, unplayedTouches, touchReducer, createTouchEngine } from './logic';
```

Default links: `cove: '/f/pet-cove'`, `invite: '/welcome/invite'`, `inbox: '/inbox'`, `purse: '/purse'`,
`wake: '/wake'`, `settings: '/settings'`, `hub: '/hub'`. A link whose owner is not in the build falls back to the
shell's own screen, decided with `findShellRoute(path)`: invite → `/invite`, wake → `/activity`, hub → `/play`,
purse → hide the tap action; cove → `/cove` when the feature `pet-cove` is absent.

`TodayRow`, `QuickDock` and `OtterPair` read a module-level store that `HomeScreen` feeds. In v1 they are supported
only inside `HomeScreen`. `TouchWheel`, `sendTouch`, `useTouchStatus` and `TouchHost` work anywhere.

### 3.2 Usage

Another kit puts a card on the Float from its own `shell.ts` (it never imports this kit):

```ts
blocks: { 'home.cards': [{ id: 'crates', load: () => import('./blocks/CratesBlock'), order: 20 }] }
```

A feature module uses its manifest, `src/features/<id>/feature.ts`, and nothing else:

```ts
export default defineFeature({
  id: 'us-tide-question', /* … */
  widget: () => import('./Widget'),          // a small card; render null when there is nothing worth a card
  todayItem: () => {
    const q = useTodayQuestion();
    if (!q) return null;
    return { id: 'us-tide-question.today', label: 'Tide Question', icon: '🐚', order: 20, link: '/f/us-tide-question',
             state: q.bothAnswered ? 'done' : q.mine ? 'saved-for-partner' : 'open' };
  },
  quickActions: [{ id: 'ask', label: 'Today\'s question', icon: '🐚', link: '/f/us-tide-question' }],
});
```

### 3.3 Platform surface

Components reach all of this through the seam in `port.ts`; only `platform.ts` imports the real names.

| Need | Real name |
|---|---|
| Identity | `useMe()`, `usePartner()` (null while solo), `useSpace()` from `@/core/sdk`. A joined but unconfirmed partner counts as a partner |
| Synced docs | `db.set / merge / inc / del / batch`, `useDoc`, `useCollection`; `{ private: true }` when the document is created. **`merge` with `null` deletes the key**, so read a missing `nap`, `dock`, `napShare`, `tuck`, `touchCursor`, `firstDay` or `lastOpenDay` as `null` |
| Channel | `channel('meta-home.touch').send(msg)`, `.on((msg, fromMemberId) => …)`. Dropped when either phone is offline |
| Presence | `usePresence(): { online, at, lastSeen, state }`; `partnerOnline` = `online`, `partnerRoute` = `at`. `lastSeen` is never read. There is no way to hide presence, so `veil` (4.17) does it alone |
| Time and ids | `now()`, `newId()` (time-sortable) |
| Sync | `useConnection(): { online, syncing, pendingWrites }`. There is no `hydrated` flag: **ready** = my `me` document and the partner's touch-day collection are past `loading`, and `useFeatures().loading` is false |
| Features | `useFeatures()` from `@/core/registry`, without `status: 'hidden'`, and without `contentTier: 'spicy'` unless `useMutualSwitch('tier.spicy').active` |
| Day, tuck, ashore, pace | `@/core/days`. `tuckIn(why)` takes `'set-done' \| 'ceiling' \| 'manual'`: home's `'chosen'` is passed as `'manual'` |
| Counters | `bumpStat(name)` from `@/core/keepsakes` |
| Device prefs | `usePref`, `getPref`, `PREF` from `@/core/prefs` |
| Sound and haptics | `sfx`, `haptics`, `useReducedMotion` from `@/core/fx` |
| Navigation | `go`, `useNav` from `@/core/nav`, never wouter. `url.ts` is the one file that reads `window.location.search`; parameters are removed with `go('/', { replace: true })` |

### 3.4 The screen (route `/`)

Purpose: one thumb-scroll that answers "what is here for me today" and offers one-tap contact with the partner.
Width 360 to 430 px, 16 px side gutters, 12 px between sections, safe-area insets top and bottom, the shell tab
bar stays below. Total height for a typical day: about two screens.

```
┌──────────────────────────────────────────┐
│ (ring) Driftwood Raft     [shells][pearls] (bottle•) │  1 Header, 56 px
│ [ At sea · 3 saved here ]                │  offline chip, only when relevant
│ ┌──────────────────────────────────────┐ │
│ │   sky tinted by season and hour      │ │  2 OtterPair scene, 16:9, min 184 px
│ │    (me)~~~~~~~~~~~~(partner, glow)   │ │
│ │  [My day]        "Sam" · sunny badge │ │
│ └──────────────────────────────────────┘ │
│ Good to see you, Ana. The water's fine.  │  greeting line
│ [welcome-back slot, only when active]    │
│ ( chirp ) ( coo ) ( chuckle ) ( whistle )│  3 Touch row, 64 px buttons
│ ┌─ Paw Hold ───────────────────────────┐ │  4 PawHoldPad (collapses when complete)
│ └──────────────────────────────────────┘ │
│ Waiting for you                          │  5 WaitingTray chips, max 5, "and 2 more"
│ Today  ·  pick any                       │  6 TodayRow, 3 to 5 chips
│ [check-in][question][word dive]>         │
│              That's me for today         │
│ ┌─ Tide Chart ─────── 41 Together Days ┐ │  7 TideChart + TogetherDays
│ └──────────────────────────────────────┘ │
│ [card][card][card][card]  Show 2 more    │  8 Card stack
│ The Wake · today and yesterday           │  9 WakeFeed, "See the whole Wake"
│ [chat][list][check in][play]   Edit      │ 10 QuickDock
│ The Locker                               │  footer link
└──────────────────────────────────────────┘
```

| # | Section | Component (owner) | Key interactions |
|---|---|---|---|
| 1 | Header | `Header` (home): Raft name, `BondRing`, `WalletChip` x2, bottle icon | Raft name → settings; ring and chips → `/purse`; bottle → `/inbox` |
| 2 | Otters | `OtterPair` (home), art via `OtterArt` | Tap mine → Cove; tap theirs → `TouchWheel`; "My day" pill → `MyDaySheet` |
| 3 | Quick touches | `TouchRow` (home) | Tap sends; see 4.4 |
| 4 | Paw Hold | `PawHoldPad` (rhythm) in `PawHoldSection` | Press and hold; owned by rhythm |
| 5 | Waiting for you | `WaitingTray` (notify) in `WaitingSection` | Tap a chip → its link; the tray's own "and N more" chip → `/inbox` |
| 6 | Today | `TodayRow` (home) | Tap chip → its link; "That's me for today" → tuck in |
| 7 | Tide | `TideChart compact` + `TogetherDays size="sm"` (rhythm) | Tap → `TideSheet` (one-paragraph explainer) |
| 8 | Cards | `CardStack` (home) rendering `HomeCard.render()` | Dismiss by the close button or a left swipe; "Show N more" |
| 9 | Wake | `WakeFeed days={2} limit={6}` (notify) | Reactions (owned by notify); link → `/wake` |
| 10 | Dock | `QuickDock` (home) | Tap → deep link; "Edit" → `DockEditor` sheet |

Sheets (all bottom sheets from the UI kit, dismissible by swipe down, backdrop tap and the system back gesture):

- **TouchWheel.** A half-wheel rising from the bottom edge: partner avatar in the hub, four 72 px petals in an arc
  with icon, name and meaning ("chirp · hi, you"). Header line states the partner view ("Sam's on the Raft too",
  "Sam is ashore until Friday", or nothing). Tapping a petal calls `sendTouch` and keeps the wheel open; the stamp
  shows in the hub. Solo float: the wheel is not opened; tapping the outline goes to `links.invite`.
- **MyDaySheet.** "That's me for today" (primary; becomes "Tucked in" when done), "Go ashore" (chips: a day,
  3 days, a week, until I'm back; shows "Come back aboard" when ashore), "Quiet tide" (1 hour, 4 hours, a day, off),
  "Pace" (Light, Regular, Lots segmented control), and one switch "Show my otter napping when I rest".
- **DockEditor.** All available quick actions grouped by pillar, each a row with a check. Exactly four can be
  checked; a fifth tap shows "Four fit on the dock. Untick one first." Checked rows get up and down buttons.
  "Reset to the usual four" restores defaults.
- **TideSheet.** Three sentences: "Each shell is a day. A full shell is a day you both showed up. Nothing here can
  break." plus the Together Days number large.

Loading: the scene and my own otter render at once from local identity. Until ready (3.3), sections 5 to 9 show
fixed-height placeholders (tray 0 px, today 88 px, tide 96 px, cards 0 px, wake 0 px) so nothing jumps; no spinner.
Empty: sections 5, 8 and 9 are omitted when they have nothing; Today shows "Nothing on the list today. The Compass
has plenty." with a link to `links.hub`. Error: every card sits in its own error boundary and is dropped on a throw;
a screen-level boundary shows "The Float hit a snag." with `LABEL.tryAgain` and a link to the
hub.

Query parameters on `/`: `touches=1` (scroll to top and start the bottle replay at once), `wheel=1` (open the
TouchWheel), `myday=1` (open MyDaySheet), `dock=edit` (open DockEditor). Parameters are consumed and removed with a
history replace.

---

## 4. Rules and mechanics

All numbers below live in `src/kits/meta-home/config.ts`.

```ts
export const HOME = {
  TODAY_COUNT: { light: 3, regular: 4, lots: 5 }, FIRST_DAY_TODAY_MAX: 3,
  CARDS_VISIBLE: 4, CARDS_MORE: 4, CARDS_PINNED_MAX: 2, FIRST_DAY_CARDS: 1,
  WAITING_MAX: 5, WAITING_MAX_WELCOME: 3, WAKE_DAYS: 2, WAKE_LIMIT: 6, DOCK_SLOTS: 4,
  ACK_TIMEOUT_MS: 1500, STALE_TOUCH_MS: 10_000, TOUCH_COOLDOWN_MS: 700,
  BURST_LIMIT: 6, BURST_WINDOW_MS: 60_000, BURST_REST_MS: 20_000,
  SEQ_CAP: 12, REPLAY_MAX: 5, REPLAY_MAX_WELCOME: 3, REPLAY_GAP_MS: 900, REPLAY_START_MS: 600, REPLAY_DOC_DAYS: 2,
  TOUCHDAY_KEEP_DAYS: 14, DISMISS_KEEP_DAYS: 60, UNDO_MS: 5000,
  SETTLE_MS: 500, AUTOTUCK_HOLD_MS: 2000, PRESENCE_ON_MS: 2000, AT_SEA_AFTER_MS: 2000, ABSENCE_DAYS: 3,
} as const;
```

### 4.1 Section visibility

| Section | Normal | Solo float | Tucked in | Welcome back | First day |
|---|---|---|---|---|---|
| Header | Raft, ring, Shells, Pearls, bottle | no Pearl chip | Shell chip shows economy's resting look | bottle dot only (it is always a dot) | ring hidden until the first Bond level-up |
| At-sea chip | when offline or syncing | same | same | same | same |
| OtterPair | yes | outline partner | holding paws, night water | my otter waves once | yes |
| Welcome slot | no | no | if active | yes | no |
| Touch row | yes | practice mode + the `meta-home.invite` slot | yes | yes | yes |
| Paw Hold | yes | hidden | yes | yes | yes if paired |
| Waiting | if any | if any | if any | max 3, overflow chip without a number (4.6) | if any |
| Today | chips | chips | calm strip, chips behind a disclosure | chips | at most 3 chips |
| Tide | yes | chart only, caption "Your week on the water" | yes | yes | hidden |
| Cards | up to 4 + 4 | same | same | same | 1 |
| Wake | if any | if any | if any | today only | if any |
| Dock | yes | yes | yes | yes | yes |

"First day" means my current local day equals `me.firstDay` (5.3), which is written the first time I open the Float.
Offline changes no section's visibility.

### 4.2 Header

- Raft name from `useNames().raft`, one line, truncated with an ellipsis; tap → `links.settings`.
- `BondRing size={28}` is shown once `useBond().level > levelForXp(0)`; before that a plain raft glyph of the same
  size holds the space. (Bond is introduced at the first level-up.)
- Shell `WalletChip` always. Pearl `WalletChip` only when a partner exists. (Pearls are introduced at pairing.)
- Bottle icon, 44 px target. Dot when `useInbox().unread > 0`. Never a number.
- The header scrolls with the page; it is not sticky.

### 4.3 OtterPair

**Layout.** Full-width rounded scene, aspect 16:9, never shorter than 184 px. My otter is always on the left
facing right; my partner's is on the right facing left. Otter size is 38% of scene height. Each otter has a name
pill beneath it on the theme surface colour, so text contrast never depends on the tint. Hit targets are the otter
plus pill, at least 88 x 88 px.

**Scene tint** is a pure function `sceneTint(hour, season) → { skyTop, skyLow, waterTop, waterDeep, wash, kelp, prop }`.

Time of day from the device clock: dawn 05:00 to 07:59 · day 08:00 to 16:59 · dusk 17:00 to 19:59 · night 20:00 to
04:59. Recomputed on mount, on `visibilitychange`, and by one timer set to the next boundary.

| Time | Sky top → low | Water top → deep |
|---|---|---|
| dawn | `#F7D9C4` → `#FBEFD9` | `#9CCFD0` → `#5FA3AE` |
| day | `#BFE6F2` → `#EAF7F4` | `#6FC3C9` → `#2F8F9D` |
| dusk | `#F2B8A0` → `#F6DDB5` | `#7FA7B8` → `#3F6E8C` |
| night | `#1E2A4A` → `#33456B` | `#2B4A66` → `#162C44` |

| Season | Wash over the sky | Kelp | Static prop (v1) |
|---|---|---|---|
| spring | `#F6C6D8` at 10% | `#6FAF6A` | five petals on the water |
| summer | `#FFE39A` at 10% | `#4E9E5E` | three sun glints |
| autumn | `#E9A65B` at 12% | `#8C8A3F` | three drifting leaves |
| winter | `#DDEBFA` at 14% | `#5E8F86` | eight snow specks |

Default season: northern months (Mar to May spring, Jun to Aug summer, Sep to Nov autumn, Dec to Feb winter),
flipped when the device pref `hemisphere` is `'south'`. `wiring.useSeason` overrides. When tucked in, the night row
is used whatever the hour. If `otterArt.Backdrop` exists it draws the water and sky shapes and the home tint is
applied as CSS variables around it; otherwise `SceneBackdrop` draws two gradients, one wave path and the prop.

**My otter** (first match wins):

| Condition | Pose / face | Extra |
|---|---|---|
| Tucked in, partner exists | `hold-left` / sleepy | see tucked scene below |
| Tucked in, solo | `sleep-kelp` / sleepy | |
| Sending a touch (1200 ms) | chirp `wave`, coo `hug`, chuckle `cheer`, whistle `paws-up` / happy | |
| Welcome back, first 2 s | `wave` / happy | |
| I am ashore | `float` / content | small flag by the otter; pill reads "You're ashore"; tapping the pill opens MyDaySheet |
| Otherwise | `float` / content | a small moon by the pill while my quiet tide is on |

**Partner otter** is the pure function `partnerView(input) → PartnerView` (first match wins):

| # | Condition | Drawn as | Caption under the pill | Glow |
|---|---|---|---|---|
| 1 | no partner | dashed outline (`outline` prop) | "Room for one more" | no |
| 2 | I am tucked in | `hold-right` / sleepy, touching paws with mine | none | no |
| 3 | `useAshore(partnerId).ashore` | empty float ring with a flag | "ashore" or "ashore until {dateLabel(until, 'soft')}" | no |
| 4 | partner float doc `nap.on` and (`nap.until` null or later than now) | `nap-blanket` / sleepy | "napping" | no |
| 5 | reacting to a touch (1200 ms) | pose for that touch / happy | none | as below |
| 6 | `wiring.useSky(partnerId)` non-null | `float` / content, sky badge above the head | the sky label | as below |
| 7 | otherwise | `float` / content | none | as below |

**Presence glow.** `partnerHere = usePresence().online && partnerFloat.veil !== true`. The glow turns on after
`partnerHere` has been true for 2,000 ms continuously and off at once. It is a soft ring in the partner's member
colour (pulses once, then holds at 20% opacity) plus two slow ripple rings in the water, so it does not rely on
colour. Accessible name: "{partner}'s on the Raft too". It never shows a route or a time. When both of us are on
`/` (`partnerRoute === '/'`), the otters sit 12 px closer and each waves once on the transition, silently.

**Paw Hold cameo.** On the `usePawHold().complete` false-to-true edge both otters take `hold-left` / `hold-right`
for 3 s. While `usePawHold().live` they also turn one slow circle (1.2 s).

**Taps.** Mine → navigate to `links.cove`. Theirs → open `TouchWheel` (state 1 goes to `links.invite`; state 2
opens the wheel as usual).

### 4.4 Quick touches

**Catalog.**

| id | Says | Glyph | Sender pose | Haptic on receipt (ms) | Fallback synth (used when `otterArt.playCall` is absent) |
|---|---|---|---|---|---|
| chirp | "hi, you" | three sparks | `wave` | `[20]` | two sine blips, 1800 → 2400 Hz, 70 ms each, 60 ms apart |
| coo | "love you" | heart | `hug` | `[40, 60, 40]` | triangle glide 520 → 440 Hz over 420 ms, 80 ms attack, 5 Hz vibrato at 6 cents |
| chuckle | "you crack me up" | three "ha" bubbles | `cheer` | `[15, 40, 15, 40, 15]` | four square bursts through a 900 Hz low-pass, 380 / 350 / 330 / 300 Hz, 50 ms each, 45 ms apart, falling gain |
| whistle | "look at you" | star | `paws-up` | `[60]` | sine glide 900 → 1600 → 1100 Hz over 500 ms |

Outgoing sound plays at volume 0.5, incoming at 0.6; both obey the `sound` pref. Haptics obey the `haptics` pref
and are a silent no-op where unsupported.

**Routing.** `createTouchEngine(deps)` owns the logic; `sendTouch` calls the default engine. Phases follow
`touchReducer`:

```
idle ──SEND──▶ practice                      (no partner: local sound and pose only, nothing is written or sent)
idle ──SEND──▶ resting                       (burst limit hit: nothing sent)
idle ──SEND──▶ queued                        (offline: bottle writes are queued)
idle ──SEND──▶ bottled                       (online, partnerHere false)
idle ──SEND──▶ sending ──ACK(id)──▶ landed   (online, partnerHere true)
                       └─TIMEOUT(id) 1500 ms──▶ bottled
any terminal phase ── 2500 ms ──▶ idle
```

Steps for one `sendTouch(touch)`:

1. If a touch was sent less than 700 ms ago, ignore the tap (buttons show a pressed state for that long).
2. Burst guard: if 6 touches were sent in the last 60 s, phase `resting` for 20 s. Buttons look asleep and the
   caption reads "The otters are catching their breath." No number or timer is shown.
3. `id = newId()`. Play the outgoing sound and pose immediately.
4. No partner → `practice`, stop.
5. Bump stats and the once-a-day reward and stamp (section 7). These do not depend on the route.
6. Online and `partnerHere` → send `{ t: 'touch', id, touch, from: me, at: now() }` on `meta-home.touch`, start
   the 1,500 ms timer, phase `sending`. An `{ t: 'ack', id }` from the partner → `landed`: increment `live` on my
   touch-day doc, and the partner otter on my screen plays the same pose as a reply.
7. Otherwise, or on timeout → **bottle path**:
   a. On `meta-home.touchdays/{me}_{myDay}`: `db.batch` of `inc('bottled', 1)` and `merge({ from, day, seq, updatedAt })`
      where `seq` is the previous sequence plus `{ i: id, t: touch }`, keeping the newest 12.
   b. If `bottled` for the day was already 12 or more before this touch, skip step c; the caption reads
      "{partner}'s shore is well stocked with bottles."
   c. (`@/core/notify`) `notify.send({ to: 'partner', cls: 'partner', kind: 'touch.' + touch, moduleId: 'meta-home', title,
      titleMany, link: '/?touches=1', tag: 'meta-home.touch:' + me + ':' + myDay })` with copy from `bottleCopy`
      (section 6). Not actionable, not sealed. The tag gives one inbox item per sender-day; `meta-notify` keeps its
      `count` and shows `titleMany` once the count passes one.
   d. Phase `bottled` when online, `queued` when offline.
8. A late ack after a timeout is ignored by the sender (the bottle already exists). The receiver dedupes by id.

**Push budget.** Touch pushes are limited to two a day per sender (overview 7.7). The limit is applied by the
notice router and push sender (`meta-notify` / `meta-push`) to notices whose `kind` starts with `touch.`, counted
per sender per sender-local day; the third and later bottles of a day are inbox-only. The sender's UI never says
whether a push went out. Until push exists there is nothing to limit; the tag and the 12-a-day stop in 7b keep the
inbox tidy.

**Receiving live** (`TouchHost`, app-wide). On a `touch` message:

- Ignore if `from` is not my partner, if `now() - at > 10,000` ms, if the document is not visible, or if I am
  veiled. Ignoring means no ack, so the sender bottles it.
- If `id` is in `playedIds` (in-memory set, last 30 also kept in `sessionStorage`): ack again, do not replay.
- Otherwise add the id, send `{ t: 'ack', id, from: me }`, play the sound and haptic, and:
  on `/`, the partner otter plays the pose, the glyph flies from their otter to mine over 700 ms, my otter does a
  small bounce, and the caption line shows for 2.5 s; anywhere else, `notify.toast({ title, link: '/' })`.

**Receiving bottles** (replay). `unplayedTouches(partnerDocs, cursor, playedIds)`:

1. Take the partner's touch-day docs for the two most recent day keys.
2. Concatenate their `seq` entries in id order; drop entries with `i <= me.touchCursor` or in `playedIds`.
3. If any remain and I am on `/`, visible, and 600 ms have passed since mount (or at once with `?touches=1`):
   play the newest 5 (3 during welcome back) in order, 900 ms apart, each as a live touch would look; show one
   caption built with `plural` and `joinList` ("2 chirps and a coo from Sam"), with "and a few more" appended when
   entries were skipped.
4. Then set `me.touchCursor` to the newest id (private merge) and `markRead` every unread inbox item whose tag
   starts with `meta-home.touch:{partnerId}:`. Home never calls `notify.resolve` on a touch notice: resolving
   writes a shared field, which would tell the sender when the replay happened. Read marks are private.

Bottles older than those two day docs are not replayed; their inbox line remains in Bottle Post. Off the Float
nothing auto-replays. The cursor only moves forward.

**Solo float.** The row is titled "Otter sounds" with the caption "Just for you, for now." The slot
`meta-home.invite` renders directly above it; when no kit fills it, home draws one plain button, "Invite your
person", to `links.invite`.

### 4.5 Paw Hold

`<PawHoldPad size={96} />` inside a card titled "Paw Hold". When `usePawHold().complete` the card collapses to a
44 px row "Paws held today" (using `pick` for a small line variety). Hidden in solo float. All ritual logic,
rewards and notices belong to `meta-rhythm`.

### 4.6 Waiting for you

`<WaitingTray max={5} />` from `meta-notify`: a horizontal row of chips, ordered by the tray (partner class first,
then newest), ending in the tray's own "and {n} more" chip to the inbox when there are more than five. Home renders
the section title only when `useInbox().waiting.length > 0` and never passes `showEmpty`; an empty tray leaves no
gap. During welcome back home renders `<WaitingTray max={3} plainOverflow />`: the overflow chip reads "and more in
Bottle Post" with no number. If `WaitingTray` has no `plainOverflow` prop when you build, pass `max={3}` only and hide
nothing else: the standard chip is then the one place a number can appear during welcome back.

### 4.7 Today's set

Items come from the `todayItem` hooks of the manifests in `useFeatures()`. Home runs each hook in its own probe
(11.3); the hub does not do this. Home attaches a pillar to each item with `pillarOf(item, features)`, which reads the
manifest's `category`: the manifest whose id matches the `/f/<module-id>` segment of `item.link`; failing that, the
manifest whose id is a prefix of `item.id`; failing that, `null` (the item takes part in the fill pass only).

```ts
export function selectTodaySet(input: {
  items: readonly { item: TodayItem; pillar: Pillar | null }[];
  pace: Pace; day: DayKey; firstDay: boolean;
}): TodayItem[];
```

1. `N = TODAY_COUNT[pace]`; on the first day `N = min(N, 3)`.
2. Remove duplicate ids, keeping the lower `order`.
3. Rank every item by `(order ascending, hash32(day + '|' + id) ascending, id ascending)`. `hash32` is FNV-1a.
   Equal `order` therefore rotates day by day; unequal `order` is fixed.
4. **Spread pass.** For each pillar in the order cove, together, play, adventure: take that pillar's best-ranked
   item, until `N` are taken.
5. **Fill pass.** Take the best-ranked remaining items until `N` are taken or none remain.
6. Return the taken items sorted by rank. Fewer than `N` available means a shorter row; nothing is padded.

State never affects selection, so a chip does not vanish when it is done. Provider contract: once a module has returned an item on a local day it keeps returning it for that day and flips
`state` rather than returning null.

Suggested `order` bands: 0 to 99 daily rituals (check-in 10, daily question 20), 100 to 199 care, 200 to 299
together, 300 to 399 play, 400 to 499 adventure.

Worked example. Items: A cove 10, F cove 110, B together 20, G together 210, C play 300, D play 300, E adventure 400.

| Pace | Result (C or D depends on the day hash) |
|---|---|
| light | A, B, C-or-D |
| regular | A, B, C-or-D, E |
| lots | A, B, F, C-or-D, E |
| lots, first day | A, B, C-or-D |
| light, only cove items A, F and H (cove 120) | A, F, H |

**Chips.** 104 x 88 px: icon, label on up to two lines, state mark. The row scrolls sideways with snap when more
than three chips do not fit, with a fade on the trailing edge.

| State | Look | Sub-label |
|---|---|---|
| `open` | full colour | none |
| `done` | tinted surface, check mark | "done" |
| `saved-for-partner` | tinted surface, small bottle mark | "saved for {partner}" |

Every chip is tappable in every state and navigates to its `link`. A chip counts as complete when its state is
`done` or `saved-for-partner`. The row title is "Today · pick any". Under the row, right-aligned, a text button
"That's me for today" (hidden once tucked in).

### 4.8 All tucked in

`useTuckedIn()` from `meta-rhythm` holds the latched flag for my local day. Home decides when to set it:

```ts
export type TuckReason = 'set-done' | 'ceiling' | 'chosen';
export function tuckDecision(i: {
  settled: boolean; alreadyTucked: boolean; setSize: number; completeCount: number;
  walletResting: boolean; chose: boolean;
}): TuckReason | null;
```

| Order | Condition | Result |
|---|---|---|
| 1 | `alreadyTucked` | null |
| 2 | `chose` (the member tapped "That's me for today") | `'chosen'` |
| 3 | `!settled` | null |
| 4 | `walletResting` (daily Shell ceiling reached, from `useWallet().resting`) | `'ceiling'` |
| 5 | `setSize >= 1 && completeCount === setSize` | `'set-done'` |
| 6 | otherwise | null |

- `settled` is true once the screen has been ready (3.3) for 500 ms without a break (the probes report on their first
  commit, well inside that window).
- Reasons 4 and 5 must hold continuously for 2,000 ms before home acts (so a chip that flickers during sync cannot
  tuck anyone in). Reason 2 acts at once.
- Acting means: `tuckIn(reason === 'chosen' ? 'manual' : reason)`, then merge `me.tuck = { day, reason }` (private, used only for the line of copy).
  If I chose it and `me.napShare` is true, set my float doc `nap = { on: true, until: nextRolloverMs }`. If
  `me.napShare` is null, MyDaySheet first asks once, inline: "Show {partner} a napping otter when you rest?" with
  "Yes" and "Keep it to myself"; the answer is stored and the tuck-in proceeds either way. Automatic tuck-ins
  never set `nap`.
- The flag clears by itself when `useLocalDay()` rolls over at 04:00.

What changes on screen when tucked in:

1. If the tuck happened in this session, a 1.6 s transition: otters drift together, the tint cross-fades to the
   night row, a soft two-note chime plays (sine 660 Hz then 528 Hz, 180 ms each, volume 0.3). Opening the Float
   already tucked shows the end state with no transition.
2. Scene: both otters on their backs holding paws, asleep (solo: mine wrapped in kelp beside the outline).
3. `HomeScreen` root gets `data-tucked="true"`: the page background and surfaces shift two steps darker through
   theme variables. It is a palette change, not an overlay, and every text pair stays at 4.5:1 or better.
4. Today becomes a calm strip: one line from the tucked-in bank for the stored reason, the sub-line
   "Everything's still open if you fancy it.", and a disclosure "Show today's set" that reveals the chips, all
   tappable. Reward chips anywhere in the app read "resting until morning" under economy's own rule
   (`RewardReceipt.resting`); home adds nothing to that.
5. "That's me for today" is gone; MyDaySheet's button reads "Tucked in".
6. Nothing is disabled. Touches, Paw Hold, cards, dock and tray behave as before.
7. A small "Lights up" text button at the end of the strip removes the dim for this session only (device memory;
   the flag in rhythm is untouched). The device pref `home.dimWhenTucked` (default true) turns the dim off for good.

### 4.9 Tide Chart

One card: `<TideChart compact />` on the left, `<TogetherDays size="sm" />` on the right. Tap anywhere → TideSheet.
Solo float: the chart alone. Hidden on the first day. All marks and counts are rhythm's; home shows nothing about
which partner stamped a day.

### 4.10 Card stack

The section has two parts, in this order:

1. **Kit blocks**: `<ShellBlocks slot="home.cards" />`, in the slot's own order (lower first). They are calm, mostly
   empty, and are not counted, reordered or dismissed by home. Order guide for kits: 5 to 19 something happening
   today, 20 to 39 first-week journey and seasons, 40 and up ambient. On my first day only onboarding's block is
   expected to show anything; home does not police that.
2. **The managed stack**: one card per feature that has a `widget`, plus `wiring.systemCards` (tests and demo). A
   widget becomes `{ id: 'widget:' + feature.id, priority: max(10, 60 - i), render }`, where `i` is its position in
   `useFeatures()` among features with a widget; `render` is the lazily loaded widget in its own error boundary.

A widget may render `null`. `HomeCardFrame` watches its content node (`MutationObserver`); while that node has no
child element the frame is hidden and reports itself empty, and the stack mounts the next card in line, up to 12
mounted. Counts below are of cards that show something. `orderCards` sorts and filters the managed list.

```ts
export function orderCards(
  cards: readonly HomeCard[], dismissed: Readonly<Record<string, DayKey>>,
  o: { firstDay: boolean },
): { visible: HomeCard[]; more: HomeCard[] };
```

1. Clamp `priority` to 0..100. Remove duplicate ids, keeping the higher priority.
2. Remove cards whose id is in `dismissed`, unless `dismissible === false`. `dismissible` undefined means true.
3. Sort by `(priority descending, id ascending)`. **Higher numbers sit nearer the top.**
4. Keep at most two cards with `dismissible === false` (the two highest); drop further pinned cards.
5. First day: `visible` is the first card and `more` is empty. Otherwise `visible` is the first 4 and `more` the
   next 4. Anything past eight is not shown.

Priority bands (for `systemCards`; kit blocks use the slot order above):

| Band | Use | Examples |
|---|---|---|
| 90 to 100 | Happening today | Raft Day 95, one of your days today 92, Tide Report ready 90 |
| 70 to 89 | First-week journey | moving-in crate 80 |
| 50 to 69 | Progress worth a look | season path with a claimable step 65, Tide Goal in progress 60, countdown within 7 days 55 |
| 30 to 49 | Ambient | season path 45, planks 40, Tide Goal fully reached 30 |
| 10 to 29 | Suggestions | featured game 20 |

Rendering: a vertical list. Each card is wrapped in `HomeCardFrame` (surface, 16 px padding, 16 px radius, an
error boundary, and a 44 px close button when dismissible). "Show {n} more" reveals `more` in place and becomes
"Show fewer". The expanded state is session-only.

Dismissal: the close button, or a left swipe past 96 px, slides the card out and shows a toast "Tucked away" with
`LABEL.undo` for 5 s. It writes `me.dismissed[id] = today` (private). Dismissal is by id and does not lapse on its
own, so a provider that wants a card to return puts the occasion in the id (`report:2026-W52`, `featured:2026-W52`,
`crates:day-3`). Entries older than 60 days are pruned on the next write. "Bring back tucked-away cards" in settings
clears the map. Dismissing never affects the partner's screen.

### 4.11 The Wake

`<WakeFeed days={2} limit={6} />` under the title "The Wake · today and yesterday", then a link "See the whole
Wake" → `links.wake`. Omitted when `useFeed({ days: 2, limit: 1 })` is empty. During welcome back `days` is 1 and
the title is "The Wake · today".

### 4.12 Quick dock

Four equal buttons in a row (icon over a one-line label), then a small "Edit" text button.

Available actions = every `quickActions` entry of the features in 3.3, keyed `{moduleId}:{action.id}` (a string
kept in my private document, not a document id), plus built-ins:

| id | Label | Link |
|---|---|---|
| `meta:play` | Play something | `/hub/play` |
| `meta:inbox` | Bottle Post | `/inbox` |
| `meta:hub` | The Compass | `/hub` |
| `meta:purse` | Purse | `/purse` |
| `meta:logbook` | Logbook | `/logbook` |

`resolveDock(saved, available) → QuickAction[4]`:

1. Start from `saved` (`me.dock`) or, when null, the default wish list
   `['us-chat:*', 'us-lists:*', 'pet-checkin:*', 'meta:play']`, where `module:*` means that module's first action.
2. Drop entries that are not available (module absent, or spicy tier switched off).
3. Fill empty slots from `meta:play`, `meta:inbox`, `meta:hub`, `meta:purse`, `meta:logbook`, skipping any already
   present, until there are four.

The result is always exactly four. Saving from `DockEditor` writes the four ids to `me.dock` (private, so it
follows me across my devices). Reordering in v1 uses up and down buttons.

### 4.13 Offline: the "at sea" chip

Shown under the header when `useConnection().online === false`, or when `pending` (= `pendingWrites`) has been above 0
for more than 2,000 ms.

| Condition | Text |
|---|---|
| offline, `pending === 0` | "At sea · everything is saved here" |
| offline, `pending > 0` | "At sea · {n} saved here, sailing when signal's back" |
| online, `pending > 0` | "Back in signal · sending {n}" |
| `pending` reaches 0 after being shown | "All caught up" for 2 s, then the chip leaves |

`n` is the platform's queued write count, shown as is. The chip is informational and has no tap action. While
offline: the glow is off, touches go to `queued`, cached sections render, and nothing is disabled.

### 4.14 Welcome back

- **When.** `TouchHost`, once per app start and once `me` has loaded, computes `gap = dayDiff(today,
  me.lastOpenDay)`; `gap >= 3` makes the state active until the day rolls over or its card is closed. Then it writes
  `me.lastOpenDay = today` (private; this field must never be written to a shared document). Offline with an empty
  cache it does nothing.
- **What.** The cards, their wording and the gift (the same small gift whatever the length of the absence) belong to
  `meta-recap` and arrive through the `home.top` slot, directly under the greeting. When no `meta-recap` block is in
  `useShellBlocks('home.top')`, home draws one card of its own, "Welcome back. The cove kept your spot." with
  `LABEL.gotIt`, and no gift. Recap may show nothing (its own switch, its 14-day pause); home's caps below still
  apply, and home then adds no card.
- While active: my otter waves for 2 s and uses a welcome-back greeting line; the tray is capped at 3 with a
  numberless overflow chip (4.6); the bottle replay is capped at 3; the Wake shows today only. No "you missed" number appears anywhere, and
  the length of the absence is never mentioned.

### 4.15 First day: at most three concepts, one at a time

On my first local day home explains at most three things, never two at once. A coach line is a single caption
with `LABEL.gotIt`, attached to its section.

| Order | Coach id | Section | Shown when | Cleared by |
|---|---|---|---|---|
| 1 | `otters` | under the scene | first open | "Got it", or tapping either otter |
| 2 | `touch` | above the touch row | `otters` cleared and a partner exists | "Got it", or sending a touch |
| 3 | `today` | above Today | earlier lines cleared (in solo float `touch` is skipped) | "Got it", or tapping a chip |

Cleared ids are stored in `me.coach`. Lines never appear after the first day, whatever is left. First-day layout
reductions are in 4.1 (three chips, one card, no Tide Chart, no Bond ring before a level-up, no Pearl chip before
pairing). The invite slot and Paw Hold are introduced by `meta-onboarding`, not by a home coach line.

### 4.16 Greeting

One line under the scene, chosen with `pick(bank, day + '|' + me + '|' + bucket)`. Bucket priority: welcome back,
tucked in (no greeting; the strip speaks instead), both on the Float, then the time of day. The line is stable for
the whole bucket and never mentions the partner's absence.

### 4.17 My float doc (what I publish)

`TouchHost` keeps `meta-home.float/{me}` honest on app start, on resume, and once a minute:

- `veil = quietTide.until !== null || !usePresenceShared()`. The platform publishes presence itself and cannot be
  told to hide it, so every screen of ours that shows "here" must check `veil`; the shell's own presence line does
  not (11.5).
- While `usePresenceShared()` is false, `nap = { on: true, until: null }`, matching the Locker's promise for that
  level ("your otter naps"). It is cleared when the level changes back.
- `nap`: cleared when `nap.until` has passed, or when a quiet tide that set it has ended. Set by an explicit
  tuck-in (4.8) or when I start a quiet tide while `me.napShare` is true (`until` is the quiet tide's end). A
  quiet tide started from MyDaySheet while `me.napShare` is null asks the same one-time question as 4.8 first; a
  quiet tide started anywhere else with `napShare` null sets no nap.
- Writes happen only when a value changes.

---

## 5. Data model

Collections are namespaced `meta-home.*`. `null` below means "key absent" (3.3). No write in this module needs compare-and-set: every document has one
author, and counters use atomic increment.

### 5.1 `meta-home.float/{memberId}` — shared, written only by its owner

```ts
interface FloatDoc {
  memberId: MemberId;
  nap: { on: true; until: number | null } | null;   // server ms; UI never shows the time
  veil: boolean;                                    // hide my presence glow and force the bottle path
  updatedAt: number;
}
```

### 5.2 `meta-home.touchdays/{senderId}_{dayKey}` — shared, written only by the sender

```ts
interface TouchDayDoc {
  from: MemberId; day: DayKey;                      // the sender's local day
  live: number;                                     // atomic increment: touches acked live
  bottled: number;                                  // atomic increment: touches sent by bottle
  seq: { i: string; t: 'c' | 'o' | 'k' | 'w' }[];   // newest 12 bottled touches (chirp, coo, chuckle, whistle)
  updatedAt: number;
}
```

On app start the owner deletes their own touch-day docs older than 14 days. `seq` is written by merge; two devices
of the same sender racing can lose one sequence entry, which is acceptable (the counter stays right).

### 5.3 `meta-home.me/{memberId}` — **private** to its owner

```ts
interface MeDoc {
  firstDay: DayKey | null;                          // set once, on first open of the Float
  lastOpenDay: DayKey | null;                       // absence fallback only; private by design
  coach: Partial<Record<'otters' | 'touch' | 'today', DayKey>>;
  dismissed: Record<string, DayKey>;                // card id → day dismissed
  dock: string[] | null;                            // four namespaced action ids; null = defaults
  touchCursor: string | null;                       // newest bottled touch id already replayed
  napShare: boolean | null;                         // null = not asked yet
  tuck: { day: DayKey; reason: TuckReason } | null;
}
```

Every field is merged on its own; `dismissed` and `coach` are merged per key.

### 5.4 Channel `meta-home.touch` — ephemeral

```ts
type TouchMsg =
  | { t: 'touch'; id: string; touch: TouchId; from: MemberId; at: number }
  | { t: 'ack'; id: string; from: MemberId };
```

Nothing else is sent on the channel. Presence comes from the platform.

### 5.5 Device-local prefs (`@/core/prefs`, not synced)

`home.dimWhenTucked` (boolean, true) · `home.touchSoundAnywhere` (boolean, true: when false, live touches sound
only on the Float and are a silent toast elsewhere) · `hemisphere` (`'north' | 'south'`, read only) ·
`home.health` (`{ days: number; tucked: number }`, local tally for the hidden diagnostics screen; never synced).

### 5.6 Read from other kits (never written by home)

`meta-rhythm`: day and tucked state, Paw Hold, ashore, Pace, Tide Chart. `meta-notify`: inbox, waiting, feed,
quiet tide. `meta-economy`: wallet, Bond. `@/core/registry`: manifests. Identity and presence from the platform.

---

## 6. Content needed

All strings live in `src/kits/meta-home/strings.ts` as one flat record and pass `lintCopy`; notice titles and
bodies pass `lintCopy(…, { nudge: true })`. Tone: warm, a little dry, sea-flavoured, short. `{me}`, `{partner}`
and `{n}` are filled with `say`, `plural` and `joinList`. About 110 strings in total.

| Bank | Quantity | Examples (original; the builder writes the rest) |
|---|---|---|
| Greetings, 6 for each of dawn, day, dusk, night | 24 | "Up with the tide, {me}." · "First light on the water." · "Good to see you, {me}. The water's fine." · "Calm seas and a clear deck." · "Evening on the Raft. The kettle's on, figuratively." · "Late float. The stars came out for it." |
| Greetings, both on the Float | 4 | "You're both afloat. Hello, you two." · "Two otters, one patch of sea." |
| Greetings, welcome back | 4 | "There you are. The cove kept your spot." · "Welcome back aboard, {me}." |
| Tucked-in lines, 4 per reason | 12 | set-done: "All tucked in. That was a good day's float." · ceiling: "All tucked in. The shell basket is full until morning." · chosen: "All tucked in. See you on the morning tide." |
| Touch names and meanings | 8 | "chirp" / "hi, you" · "coo" / "love you" · "chuckle" / "you crack me up" · "whistle" / "look at you" |
| Touch captions, sender | 10 | "Landed on {partner}'s side of the Raft." · "Bottled for {partner}." · "Bottled. It sets sail when signal's back." · "The otters are catching their breath." · "{partner}'s shore is well stocked with bottles." |
| Touch captions, receiver, 2 per touch | 8 | "{partner} chirped." · "{partner} cooed at you." · "{partner} is chuckling." · "{partner} whistled your way." |
| Replay captions | 4 | "{list} from {partner}" where `{list}` is like "2 chirps and a coo" · suffix "and a few more" |
| Bottle notice titles, 2 per touch | 8 | "{me} sent a chirp" · "{me} sent you a coo" · "{me} left a chuckle" · "{me} whistled your way" |
| Bottle notice `titleMany` | 2 | "{me} sent {n} little hellos" · "{n} little hellos from {me}" (shown by `meta-notify` when the item's count passes one) |
| Partner captions | 6 | "Room for one more" · "ashore" · "ashore until {date}" · "napping" · "{partner}'s on the Raft too" |
| Coach lines | 3 | "That's you on the left. Tap your otter to visit the Cove." · "Tap a sound to send {partner} a little hello." · "A few small things for today. Pick any, skip any." |
| At-sea chip | 4 | see 4.13 |
| Section titles, buttons, sheets, empty and error lines | about 30 | "Waiting for you" · "Today · pick any" · "That's me for today" · "Show today's set" · "Lights up" · "Tucked away" · "Four fit on the dock. Untick one first." · "Nothing on the list today. The Compass has plenty." |
| Feed line | 3 | "Hellos went back and forth across the water." · "The otters had a proper chat today." |

`bottleCopy(touch, day, names) → { title, titleMany }` picks each variant with `pick(variants, day + '|' + touch)`.
Titles stay within 60 characters for a 20-character name. Strings about the partner are
gifts ("sent", "left"), never debts; no string uses "waiting on", "hasn't", "missed" or a duration.

Art: `PlainOtter` (fallback SVG, five shapes: body ellipse, head, two ears, muzzle, paws, in the member's colour,
with four pose variants: floating, arms up, asleep, holding a paw) · `SceneBackdrop` (two gradients, one wave path,
four season props) · four touch glyphs · the float-ring-with-flag and dashed outline · bottle icon. All SVG drawn
in code, about 250 lines in total.

---

## 7. Rewards, notifications, feed, stats

**Rewards** (keys only; amounts are economy's):

| Moment | Call | Notes |
|---|---|---|
| First touch ever sent to a partner | `rewards.grant({ key: 'first.try', moduleId: 'meta-home', sourceId: 'touch' })` | chips shown inline under the touch row |
| First touch of my local day | `rewards.grant({ key: 'ritual.note', moduleId: 'meta-home', sourceId: 'touch:' + day, quiet: true })` and `stampDay('ritual', 'meta-home')` | idempotent per day; further touches pay nothing |
| Everything else on the Float | none | no reward for opening the app, tucking in, dismissing, editing the dock or practice touches |

**Notifications.** Home sends exactly one kind of notice: the bottle in 4.4 step 7c (class `partner`, kinds
`touch.chirp`, `touch.coo`, `touch.chuckle`, `touch.whistle`, one tag per sender-day). Home never sends class
`turn` or `app` notices and never resolves other modules' notices. It marks its own touch notices read after a
replay.

**Feed.** At most one post per local day: when I send a touch that lands live within 10 minutes after a live
touch from my partner arrived on this device, `feed.post({ kind: 'touch.exchange', moduleId: 'meta-home', line,
actors: 'raft', weight: 1, dedupeKey: 'touch-exchange:' + day })`. Bottled touches never post.

**Stats** (`bumpStat` from `@/core/keepsakes`, all member scope, never in practice mode): `meta-home.touchSent` on
every touch sent · `meta-home.touchAnswered` when I send one on a local day on which I have already received one, at
most once a day · `meta-home.touchLive` when an ack arrives. `meta-onboarding` reads `touchSent` for its "first hello"
plank and `meta-keepsakes` builds a Keystone on the first two, so the names are fixed. If the facade does not export
`bumpStat` yet, skip the call; never invent a second counter. No stat records tucked-in days, opens or time on
screen; the local `home.health` tally (5.5) is bumped once per local day opened and once per day tucked.

---

## 8. Juice and delight

- **Bob.** Each otter drifts 3 px up and down on a 4 s loop, half a cycle apart; the wave path slides 24 px
  sideways on a 9 s loop. Pure CSS transforms, no layout work.
- **Touch flight.** The glyph leaves the sender's otter on a shallow arc, 700 ms, scaling 0.8 → 1.1 → 1, and pops
  into four small sparks at the far otter. On `bottled` it drops into a tiny bottle that bobs beside the partner
  otter for 2 s. On `queued` the bottle rests on my side with a small anchor.
- **Stamps.** "Landed" is a paw-print stamp that presses in (scale 1.3 → 1, 160 ms). "Bottled" is a cork.
- **Presence.** The glow arrives with one ripple ring that widens and fades over 1.2 s.
- **Both on the Float.** A silent mutual wave and the otters slide 12 px closer.
- **Paw Hold.** Paws meet for 3 s on completion; one slow shared spin while both are pressing.
- **Tuck-in.** 1.6 s drift together, cross-fade to night water, a two-note chime, five small stars fading in.
- **Welcome back.** My otter waves; no confetti.
- **Sounds.** Four otter calls plus the tuck-in chime, all synthesized. Nothing plays before the first tap of a
  session (the audio context is locked until then); a locked context drops the sound and keeps the animation.
- **Haptics.** Patterns in 4.4 on receipt; a single 10 ms tick on send. Every haptic has a visual twin.
- Motion uses the `motion` package already in the project; springs for poses, tweens for fades.

---

## 9. Accessibility and settings

- Structure: one `h1` (visually hidden, "The Float"), each section a `section` with an `h2`; reading order is the
  visual order.
- Targets: at least 44 x 44 px everywhere; touch buttons 64 px; otters 88 px.
- Names: touch buttons "Send a chirp to {partner}" (solo: "Play a chirp"); partner otter "{partner}, napping",
  "{partner}, ashore", "{partner}'s on the Raft too"; bottle "Bottle Post, new bottles" when the dot shows.
- One polite live region announces touch captions, replay captions and at-sea changes. It never announces presence
  changes.
- Reduced motion (the `reducedMotion` pref or the system setting): no bob, drift, flight or spin; poses swap with a
  200 ms fade; the tuck-in transition is an instant palette change; captions carry the meaning.
- Colour: presence uses rings as well as colour; chip states use marks and sub-labels as well as tint; the dim is
  a palette shift that keeps 4.5:1 for text and 3:1 for icons.
- Text scaling to 200%: chips grow taller, the header wraps the wallet chips to a second line, nothing truncates
  except the Raft name.
- Sheets trap focus, return focus to the opener, and close on Escape and the back gesture. Swipe-to-dismiss on
  cards always has the close button as an equal alternative; dock reordering uses buttons.
- Sound is never the only signal. The `sound` and `haptics` prefs are obeyed everywhere.

`HomeSettingsSection` ("Float" in the Locker):

| Setting | Stored | Default |
|---|---|---|
| Show my otter napping when I rest | `me.napShare` (private) | asked on first use |
| Touch sounds everywhere in the app | `home.touchSoundAnywhere` (device) | on |
| Dim the Float when tucked in | `home.dimWhenTucked` (device) | on |
| Edit the quick dock | opens DockEditor | — |
| Bring back tucked-away cards | clears `me.dismissed` | — |

Pace, ashore, quiet tide, presence sharing and notification classes are owned by other kits; MyDaySheet only calls
their hooks.

---

## 10. Acceptance checklist

1. Route `/` renders all ten sections in the order of 3.4 on a 360 px wide viewport with no horizontal page
   scroll, and every interactive element is at least 44 px.
2. Header: Pearl chip is absent in solo float and present once paired; Bond ring appears only after the first
   level-up; the bottle shows a dot (never a number) when `unread > 0` and opens `/inbox`.
3. `sceneTint` returns the table values for each of the 16 time and season pairs; the scene switches from day to
   dusk at 17:00 without a reload.
4. `partnerView` returns the seven states in priority order, including: ashore beats napping, napping suppresses
   the glow, and a veiled partner never glows.
5. **Two phones, live.** With both phones in the app, tapping coo on phone A plays the sound and pose on A at once;
   phone B (on any screen) plays the coo and shows the caption or toast within 1 s; A shows "Landed" and B's otter
   reacts on A. No touch-day `bottled` increment and no inbox item is created.
6. **Two phones, away.** With B's app closed, two chirps from A create one inbox item for B (same tag, count 2)
   that reads "… sent 2 little hellos", and A shows "Bottled for …". When B opens the Float, A's otter chirps
   twice with one caption, the inbox item becomes read on B's side only (no shared field changes), and reopening
   the Float does not replay them.
7. **Two phones, no ack.** With B's phone showing as present but its page hidden, A's touch falls back to a bottle
   after 1.5 s; if a late ack arrives, B does not see the touch twice.
8. Offline sender: touches play locally, show "Bottled. It sets sail when signal's back.", the at-sea chip counts
   the queued writes, and the bottle reaches B after A reconnects.
9. Burst guard: the seventh touch inside 60 s is not sent and the buttons rest for 20 s with no number shown.
   From the thirteenth bottle of a day on, no further notice is sent.
10. `selectTodaySet` returns 3, 4 and 5 chips for Light, Regular and Lots, matches the worked example in 4.7,
    caps at 3 on the first day, rotates equal-order ties by day, and returns a shorter list rather than padding.
11. Chips render the three states correctly, every chip navigates, and "saved for {partner}" counts as complete.
12. `tuckDecision` matches the table in 4.8; finishing the last chip tucks in after 2 s; a partial set seen
    during startup sync does not; "That's me for today" tucks in at once.
13. Tucked in: the scene shows the otters holding paws on night water, Today becomes the calm strip, every control
    still works, "Lights up" removes the dim for the session, and the state is gone after the 04:00 rollover.
14. `orderCards` sorts by priority descending then id, hides dismissed ids, shows 4 plus up to 4 more (1 on the
    first day), and keeps at most two pinned cards. Dismiss shows an undo toast and persists across my devices
    without changing my partner's stack.
15. A `todayItem` hook, widget, block or card that throws removes only itself. A widget that renders `null` leaves
    no frame and the next card takes its place. Blocks contributed to `home.top`, `home.cards`, `home.bottom` and
    `meta-home.invite` all appear.
16. Solo float: outline otter with "Room for one more", the invite slot (or home's plain button) rendered, touch row in practice mode writing
    and sending nothing, Paw Hold hidden, tapping the outline opens the invite link.
17. Welcome back: after a gap of 3 local days the `home.top` slot sits under the greeting, the tray shows at most 3
    items, the replay is capped at 3, and no string mentions the length of the absence. Without `meta-recap` the
    fallback card shows instead; never both.
18. First day: only one coach line is visible at a time, in the order otters, touch, today; none appears on day
    two; the Tide Chart is hidden; at most 3 chips and 1 card show.
19. Quick dock always shows exactly four actions, survives a missing module by filling from built-ins, and edits
    made on one of my devices appear on my other device.
20. Privacy and copy: `me` docs are private; no shared document written by home contains a last-open time, a
    replay time, dismissals or Pace; all strings pass `lintCopy`; with reduced motion on, no looping animation runs.

---

## 11. Build notes

### 11.1 Size

L, about 2,800 lines without tests. Largest pieces: touches (about 650), OtterPair and art (about 450), the model
and probes (about 400), sheets (about 400).

### 11.2 Suggested files

```
src/kits/meta-home/
  index.ts  shell.ts  config.ts  strings.ts  port.ts  platform.ts  url.ts  wiring.ts  README.md
  blocks/  TouchHostBlock.tsx  SettingsBlock.tsx   dev/  demo.html
  HomeScreen.tsx  HomeSettingsSection.tsx
  model/   useHomeModel.ts  probes.tsx  useMe.ts  useFloat.ts
  logic/   todaySet.ts  cards.ts  tuck.ts  partnerView.ts  scene.ts  dock.ts
           touchReducer.ts  touchEngine.ts  touchLog.ts  bottleCopy.ts  hash.ts  index.ts
  touch/   sendTouch.ts  TouchHost.tsx  TouchRow.tsx  TouchWheel.tsx  TouchGlyph.tsx  touchSound.ts
  sections/ Header.tsx  AtSeaChip.tsx  OtterPair.tsx  PlainOtter.tsx  SceneBackdrop.tsx  Greeting.tsx
            Coach.tsx  PawHoldSection.tsx  WaitingSection.tsx  TodayRow.tsx  TuckedStrip.tsx
            TideSection.tsx  CardStack.tsx  WakeSection.tsx  QuickDock.tsx
  sheets/  MyDaySheet.tsx  DockEditor.tsx  TideSheet.tsx
  __tests__/ todaySet.test.ts  cards.test.ts  tuck.test.ts  partnerView.test.ts  scene.test.ts
             dock.test.ts  touchRoundTrip.test.ts  touchLog.test.ts  bottleCopy.test.ts  copy.lint.test.ts
```

### 11.3 Probes (the one non-obvious pattern)

A list of hooks cannot be called in a loop inside one component. So `probes.tsx` renders one tiny component per
`todayItem` hook, keyed by feature id, and one per `wiring.systemCards` hook, keyed by its index in that static list.
Each calls its hook and, in an effect, writes the result to a module-level store read with `useSyncExternalStore`,
only when a field changed (compare field by field; keep the latest `render` by reference). Each probe sits in an
error boundary that reports "nothing". A probe that unmounts clears its entry. The wiring hooks `useWelcomeBack`,
`useSky`, `useSeason` and `usePresenceShared` are single hooks called unconditionally at fixed places, so they need
no probe.

### 11.4 Unit tests (pure logic)

| Unit | Cases |
|---|---|
| `selectTodaySet` | the five rows of the worked example; duplicate ids; zero items; tie rotation across two day keys; stable output order |
| `orderCards` | descending priority; id tie-break; dismissed filtered; pinned cap of two; 4 + 4 split; first-day single card; clamping; duplicate ids |
| `tuckDecision` | every row of the table; `chose` wins before `settled`; an empty set never tucks |
| `partnerView` | each of the seven states; priority collisions (ashore and napping, napping and present, sky and touch reaction); expired `nap.until` |
| `sceneTint` | hour boundaries 04:59, 05:00, 07:59, 08:00, 16:59, 17:00, 19:59, 20:00; hemisphere flip; tucked forces night |
| `resolveDock` | defaults with all modules; missing modules filled; saved ids no longer available; always length four; no duplicates |
| `touchReducer` and `createTouchEngine` **two-phone round trip** | two engines joined by an in-memory channel, with fake presence, docs, notify and clock: (a) present → ack → `landed`, no doc writes; (b) not present → `bottled`, one increment, one notice with the day tag and a `titleMany`; (c) present but no ack → `bottled` at 1,500 ms; (d) late ack → receiver plays once; (e) offline → `queued`; (f) veiled receiver sends no ack; (g) burst guard; (h) thirteenth bottle sends no notice; (i) solo → `practice`, nothing written |
| `unplayedTouches` | cursor filtering; two day docs merged in id order; cap of 5 and of 3; `playedIds` dedupe; cursor never moves back |
| `bottleCopy` | a title and a `titleMany` containing `{n}` for each touch; 60-character limit; passes `lintCopy` with `nudge: true` |

Manual two-phone script: acceptance items 5 to 8, run on one iOS and one Android device.

### 11.5 Risks

- **Presence honesty on iOS.** A suspended socket can look alive for a few seconds, so a touch may be sent live to
  nobody. The ack and the 1.5 s fallback exist for exactly this; never show "landed" without an ack.
- **Hook providers.** A system card hook that returns a new object every render will thrash the store; the
  probe's shallow compare is required. A today item that is null while its data loads can shorten the set;
  `settled` and the 2 s hold guard the automatic tuck-in.
- **Audio.** The first touch of a session unlocks audio; an incoming live touch before any tap is silent. Captions
  and haptics cover it.
- **The shell's own presence line** can say where my partner is even while they are veiled. Home cannot fix that:
  file `docs/requests/meta-home--veiled-presence.md` asking the shell to pass its outgoing presence through
  `shapePresence` from `@/core/consent` and to treat a running quiet tide as not here.
- **Scroll length.** If more sections appear, hold the two-screen budget by lowering `CARDS_VISIBLE`, not by
  adding tabs.

### 11.6 Couplings other owners should know

- `meta-onboarding` contributes `InviteChip` to `meta-home.invite` and its crates and planks to `home.cards`.
- `meta-recap`, `meta-seasons`, `meta-settings`, `meta-rhythm`: use the `home.*` slots. Home never takes their hooks
  through `configureHome`. Rhythm's own `home.cards` block already steps aside for the pieces home mounts itself.
- `meta-notify`: `titleMany` and the per-tag count carry the "little hellos" line; `touch.` pushes are capped at two a
  day there. Home relies on read marks being private and never resolves touch notices.
- Features: return the day's item all day and flip its state (4.7); a `widget` renders `null` when it has nothing.
- `pet`: `pet-otter-kit` also exports a component called `OtterPair`, and `pet-cove` is titled "The Float (Cove home)"
  in the pet overview. The user-facing name "The Float" belongs to this screen; the Cove keeps "The Cove".

### 11.7 v1 and later

**v1 (must ship):** all ten sections; the four states; first-day rules; touches with the live path, the bottle
path, replay, burst guard and practice mode; `TouchHost`; `TouchWheel`; MyDaySheet; DockEditor with buttons; card
dismissal with undo; `PlainOtter` and `SceneBackdrop` fallbacks; the settings block; the unit tests in 11.4.

**Later:** scene weather and richer idle animations (grooming, juggling a pebble, a passing gull); drag to reorder
cards and dock (`@dnd-kit` is already installed); heartbeat taps replayed as a vibration pattern; a composed
partner chime; pinning a Today chip; a "both tucked in" shared night scene that both partners opt into; touch
reactions in other screens' headers; keystones for touches (for example a tier for live exchanges on 10, 50 and
200 different days); a manifest shortcut that opens the TouchWheel from the app icon.

---

## 12. Changes (after review against PLATFORM.md section 16)

- New section 0: `shell.ts` replaces `homeWiring.tsx` and edits to the shell; home renders the slots `home.top`,
  `home.cards`, `home.bottom` and its own `meta-home.invite`. `configureHome` and `HomeWiring` keep their shapes but
  are only the internal and test seam.
- 3.3 lists the real SDK names; `hydrated`, `useSyncStatus`, `presence.setHidden` and `@/core/stats` do not exist.
- The hub no longer serves `useTodayItems`, `useHomeCards` or `useQuickActions`; home reads manifests itself. The
  manifest has `widget`, not `homeCard`; widget cards get the id `widget:<feature-id>`.
- Welcome back is always decided by home's own three-day gap; only the card comes from recap.
- `'chosen'` is passed to rhythm as `'manual'`. Stats are `meta-home.touchSent`, `.touchAnswered`, `.touchLive`
  (were `meta-home.touches.*`). Icons are emoji. Planks moved to priority 40 to agree with onboarding.
