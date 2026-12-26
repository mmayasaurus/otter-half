# meta-home — The Float

The home dashboard at `/`: both otters on the water, four quick touches, today's small set, and everything other
modules want to put on one calm screen. Spec: `docs/specs/meta/meta-home.md`.

Reaches the app only through `shell.ts`:

| Where | What |
|---|---|
| route `/` | `HomeScreen` |
| `app.overlay` (`touch-host`, 20) | `TouchHost`: receives live touches on every screen, keeps my float document honest, notices a gap of three days |
| `settings.sections` (`float`, 55) | `HomeSettingsSection` |

## Getting onto the Float (feature and kit authors)

Never import this kit for that. A **feature** fills its manifest:

```ts
export default defineFeature({
  id: 'us-tide-question', /* … */
  widget: () => import('./Widget'), // a card "On deck"; render null when there is nothing worth a card
  todayItem: () => {                // a hook; runs on every render of the Float, so keep it light
    const q = useTodayQuestion();
    if (!q) return null;
    return { id: 'us-tide-question.today', label: 'Tide Question', icon: '🐚', order: 20, link: '/f/us-tide-question',
             state: q.bothAnswered ? 'done' : q.mine ? 'saved-for-partner' : 'open' };
  },
  quickActions: [{ id: 'ask', label: "Today's question", icon: '🐚', link: '/f/us-tide-question' }], // the dock
});
```

A **kit** contributes blocks from its own `shell.ts`:

| Slot | Place |
|---|---|
| `home.top` | under the greeting. With a `meta-recap` block here, home's own plain welcome card stays away |
| `meta-home.invite` | above the touch row, only while there is no partner. Empty: home shows "Invite your person" |
| `home.cards` | first in "On deck", in slot order, above the features' cards |
| `home.bottom` | just above the quick dock |

Do

- return the day's `todayItem` all day and flip its `state`; `done` and `saved-for-partner` both count as complete;
- let a widget or block render `null` when it has nothing: its frame and gap disappear with it;
- keep a widget under about 320 px tall (more is cut off) and without its own card frame.

Don't

- return `null` from `todayItem` once it is done: the set would reshuffle under the reader's thumb. (A set of one never
  ends the day by itself, so the first feature with an item is safe to add it);
- put counts of what someone has not done in a card, or how long somebody was away;
- show "here" from presence alone: `at === 'unseen'` and `meta-home.float/{memberId}.veil` both mean "not here".

At most twelve widgets are mounted at a time: features with something unread first, then those opened lately on this
phone, then registry order. Do not count on a widget to do a feature's housekeeping; it may not be one of the twelve.

A hook, widget or block that throws takes away only itself and leaves a line in the console.

## Public API (`@/kits/meta-home`)

```ts
HomeScreen(): ReactElement | null          // null without a session
TouchHost(): null                          // mounted once, app-wide
HomeSettingsSection(): ReactElement | null

sendTouch(id: TouchId): Promise<void>      // 'chirp' | 'coo' | 'chuckle' | 'whistle'; resolves once its route is known
useTouchStatus(): TouchStatus              // { phase, touch?, id?, at?, stocked? } of my last touch
useIncomingTouch(): { touch, id, via: 'live' | 'bottle' } | null
TouchWheel(p: { open: boolean; onClose(): void }): ReactElement | null

OtterPair(p: { onTapMine?(): void; onTapTheirs?(): void })  // these three draw only inside HomeScreen
TodayRow()
QuickDock()

configureHome(wiring: HomeWiring): void    // before the first render; tests, the demo and platform.tsx
```

Pure logic, exported for tests: `selectTodaySet`, `orderCards`, `tuckDecision`, `partnerView`, `sceneTint`,
`resolveDock`, `bottleCopy`, `unplayedTouches`, `touchReducer`, `createTouchEngine`.

```tsx
import { sendTouch, TouchWheel, useTouchStatus } from '@/kits/meta-home';

const { phase } = useTouchStatus();              // 'sending' → 'landed' | 'bottled' | 'queued', then 'idle'
<Button onClick={() => void sendTouch('coo')}>{phase === 'landed' ? 'Landed' : 'Coo'}</Button>
<TouchWheel open={open} onClose={() => setOpen(false)} />
```

Links that open something on the Float: `/?touches=1`, `/?wheel=1`, `/?myday=1`, `/?dock=edit`. Each acts once and
is then taken out of the address.

## Data

| Collection | Id | Who sees it | Fields |
|---|---|---|---|
| `meta-home.float` | member | both; its owner writes | `memberId`, `nap: { on: true, until: number \| null } \| null`, `veil: boolean`, `updatedAt` |
| `meta-home.touchdays` | `{sender}_{day}` | both; the sender writes | `from`, `day`, `live`, `bottled` (counters), `seq: { i, t }[]` (newest 12 bottles), `updatedAt`. Own ones are deleted after 14 days |
| `meta-home.me` | member | **private** | `firstDay`, `lastOpenDay`, `coach`, `dismissed`, `dock`, `touchCursor`, `napShare`, `tuck`, `napUntil` (when the nap I chose ends), `welcomeDay` (the day of an open welcome-back moment) |

Channel `meta-home.touch`: `{ t: 'touch', id, touch, from, at }` and `{ t: 'ack', id, from }`. A touch is "landed" only
after an ack; without one it becomes a bottle after 1.5 s. A touch can be heard live and still be bottled, when its ack is
late: ids already played are kept on the device (`meta-home.played` in localStorage, newest 30), and the Float moves
`touchCursor` past them without playing them again. Device prefs: `home.dimWhenTucked`,
`home.touchSoundAnywhere`, `home.health`, `home.answeredDay`; `hemisphere` is only read.

Stats: `meta-home.touchSent`, `meta-home.touchAnswered` (once a day), `meta-home.touchLive`. Reward keys: `first.try`
(source `touch`), `ritual.note` (source `touch:{day}`).

## How it is put together

- Every section is a `memo` that follows the model, and the model keeps its identity until a fact in it changes
  (`model/useStable.ts`). Keep it that way: the Float hosts the widgets of the whole app, and drawing them again on each
  touch once blocked the page for longer than the 1.5 s a touch waits for its answer.
- `port.ts` is the seam to everything that needs a session or another kit; `platform.tsx` is the live one,
  `dev/memoryPort.tsx` the one in memory for tests and the demo.
- `logic/` is pure. `model/` is what the sections read, shared through a context. `touch/` works on any screen.
- `art/coveArt.tsx` brings the couple's own otters and voices from `pet-otter-kit`, loaded with the Float only.
  Without them (demo, tests, a failed download) `PlainOtter` and the built-in calls stand in.
- **Holding paws.** Here `hold-left` is the otter on the left, reaching right; the Otter Kit names the same pose
  `hold-right`, and `coveArt` translates. `OtterArt.holdReach` says how far apart two holding otters lie. `art/hold.ts`
  moves younger, smaller otters in, so that their paws still meet; its table of sizes copies the kit's, and
  `__tests__/hold.test.ts` fails when the two part (`docs/requests/meta-home--hold-geometry.md`).
- Demo: `/src/kits/meta-home/dev/demo.html?theme=dark&hour=22&s=tucked` (states: `solo tucked welcome offline first here
  ashore me-ashore napping held quiet quietday empty asknap bottles clean`, and `cove` for the otters of the Otter Kit;
  `q=myday%3D1` sets the address; `#poses`, `#settings`).
- Two phones: `node scripts/play.mjs meta-home`.

## Deviations from the spec

- **Presence level.** `usePresenceShared` may also answer `null`: the Locker's level reads as private until this phone
  has it, so `platform.tsx` waits for `shareLevelsReady()`. Until then my float document stays as I last published it.
- **Unseen partners.** Besides `veil`, a partner whose presence says `at: 'unseen'` (what the shell publishes for
  someone who hides) counts as not here.
- **Counters** (`live`, `bottled`) go out in one `db.batch` with the rest of the touch day, so half a bottle never lands.
- **File names.** The spec's `HomeRoute`, `TouchHostBlock` and `SettingsBlock` are `blocks/FloatRoute`,
  `blocks/Overlay` and `blocks/Settings`.
- **The address** is read with wouter's `useSearch` in `platform.tsx`, not in a `url.ts`: `useNav()` does not re-render
  when only the search part changes, as it does when a touch notice is opened from the Float itself.
- **Backdrop.** The Float keeps its own water, because it carries the season and hour tint of 4.3; only the otters
  and their calls come from the Otter Kit.
- **Otter height** is 42% of the scene, not 38%: the drawing box includes room for a raised arm.
- **Touch sounds** without the Otter Kit leave out the coo's vibrato and the chuckle's low-pass, which `sfx.tone`
  does not offer.
- **"Until I'm back"** ashore asks rhythm for its longest stay, 14 days: rhythm has no open end.
- **The nap question** is not asked while solo floating; there is nobody to show it to.
- **The dock** saves only while exactly four actions are ticked, and its editor waits for my saved dock and the features.
- **Tucking in by itself** (4.8) needs a set of at least two: one finished thing is not a finished day.
- **The at-sea chip** (4.13) lies on the scene instead of pushing it down. "At sea" appears once the signal has been gone for
  two seconds; "Back in signal" is only said to a phone that was at sea; with signal all along, a save that takes longer
  than six seconds reads "Still sending". The offline line is shorter than the spec's, to fit one row at 360 px.
- **Welcome back** (4.14) is remembered for the day in my private note, so it survives a restart until it is closed.
- **A chosen nap** (4.17) is remembered in my private note too: a longer quiet tide or a private presence level that ends
  gives it back.
- **Played touch ids** are in localStorage, not sessionStorage: an installed app starts a new session each time.
- `OtterPair`'s two handlers are optional, and `TouchStatus` has an extra `stocked`.
