# Cove Engine (`pet-cove-kit`)

The single source of truth for self-care. A feature reports "I looked after myself" with one call, `logCare`, and
the engine does the rest: Warmth, tide days and growth, the Pearl from two halves, the Tide Pool, Shells, Bond XP,
feed lines, notifications and the toast.

```ts
import { logCare, useCareToast } from '@/kits/pet-cove-kit';
```

Spec: `docs/specs/pet/pet-cove-kit.md`. Demo: `/src/kits/pet-cove-kit/dev/demo.html` (`?view=looks` needs no
session, `?view=live` drives the real engine when the tab is signed in, `&theme=dark`).

## Quick start

```tsx
// An activity finished. The calm kit has already decided whether it counts and how many minutes it was.
const { toastNode, show } = useCareToast();
async function onDone(s: { counted: boolean; minutes: number }) {
  if (!s.counted) return; // too short to be an entry: say something kind, log nothing
  show(await logCare({ kind: 'breath', source: 'pet-calm', refId: pattern.id, label: pattern.name, minutes: s.minutes, share }));
}
return <Screen title="Even Tide">{/* ... */}{toastNode}</Screen>;

// Today, anywhere. It shows its own toasts.
<TodayList max={5} showLanes emptyAction={{ label: 'Add one small thing', onPress: () => nav.open('pet-goals', '/new') }} />

// Tick an item by hand.
show(await completeCareItem(item.id, { tiny: true }));

// Warmth is spent on Voyages only.
if (!(await spendWarmth(20, 'voyage:drift'))) toast('Not quite warm enough for a Drift yet.');

// Every pet screen, once, at its root.
useCovePresence();
```

`TodayList` opens an item's `launch` link with two extra query parameters: `item` (the care item id) and `from`
(where to go back to). An activity that finds `item` calls `completeCareItem(item, { minutes })` **instead of**
`logCare`, otherwise the row stays open.

## Public API

Types are in `types.ts` and are all exported from `index.ts`.

### Care log

| Export | Notes |
|---|---|
| `logCare(input): Promise<CareResult>` | Answers as soon as the entry is in on this phone, also online: it waits neither for the reward receipt nor for a slow disk (50 ms at most). Rejects `CoveError('invalid')` for bad input. |
| `undoCare(entryId): Promise<boolean>` | Within 10 minutes, my own entries, also by the id an entry had before it was hidden. `false` = too late or not mine. Takes the entry's own Shells (a spare half's too), Bond XP and feed line back; Pearls and Tide Pool marks stay. |
| `setCareShare(entryId, level, label?): Promise<void>` | Changes who sees an entry. Opening a private entry needs the server (`OfflineError`). `'sky'` drops the label for good. Anything below `'full'` also removes the feed line. |
| `useCareToday(): CareEntry[]` | Mine, today, oldest first. |
| `useCareRange(from, to): CareEntry[]` | Mine, plus the partner's `'full'` entries. Loads older months itself. |
| `useGlints(day?): { by, at }[]` | Partner entries at `'sky'`: who and when, nothing else. |
| `CareToast`, `useCareToast(): { toastNode, show }` | Render `toastNode` once. A new result replaces the old toast. It corrects its Shells and stage if the receipt says otherwise, and moves up while the app shows its offline strip. |
| `categoryOf(kind)`, `useShareDefault(category)`, `ShareDial` | The dial does not save; pass its value to `logCare`. `hideUsual` drops "Make this my usual", for modules that share piece by piece. |

`share` defaults to the member's own default for the category of `kind`. With the `refId` of a care item, the more private of
the item's level and `share` counts: you can keep a completion to yourself, never open more than the item gives.

### Care items, Today, rhythm

| Export | Notes |
|---|---|
| `saveCareItem(item): Promise<CareItem>` | Without `id` it creates. With `id` it replaces the editable fields. **Use the returned `id`**: turning a raft item into a personal one gives it a new one. Showing or hiding a personal item keeps the id and works offline; giving one to the raft needs the server (`OfflineError`). `pausedFrom` and `pauses` are the kit's: set only `pausedUntil`. |
| `archiveCareItem(id)`, `joinCareItem(id)`, `leaveCareItem(id)` | A raft item is archived only once nobody has it on their list. |
| `useCareItems(filter?)` | Every item I may see, also raft items I have not joined (invitations). Of a partner's shown item only `id`, `owner`, `title`, `icon`, `module`, `createdAt`, `archivedAt` and `prevIds` are real; its schedule always reads `anytime` and its kind `goal`. |
| `completeCareItem(id, { tiny?, minutes? }?)` | Rejects `done-for-today` at the daily target and for a one-off that is done, `not-yours` for a partner's item. Adds my paw when one is awaited. |
| `useToday({ evenIfResting? }?): TodayRow[]` | Folds to what is already done while I rest. |
| `TodayList` | `compact`, `max`, `showLanes`, `onOpen`, `onResult`, `emptyAction`. A ticked row keeps its place for 1.5 s before it sinks. Only the row being saved is locked. |
| `isDue`, `rhythm`, `beadsFor`, `pausedDays` | Pure. `rhythm` and `beadsFor` know an item's current pause; for earlier ones pass `{ viewer, paused: pausedDays(item, viewer, from, to) }`. |
| `useRhythm(itemId, days?)`, `rhythmBeads(itemId, days?)`, `RhythmString` | `rhythmBeads` reads what is loaded; the hook loads the history. |

### Warmth, tides, Pearl half, Tide Pool

| Export | Notes |
|---|---|
| `useWarmth(memberId?)`, `WarmthMeter` | For the partner, `gentleDay` is always `false` and `gainedToday` is `0`. |
| `spendWarmth(amount, reason): Promise<boolean>` | `false` = not enough, nothing written. Offline it rejects `OfflineError`. |
| `markGentleDay()` | Private. Later entries today have a base of 7. |
| `useTides(): { mine, together, todayMine }`, `useCoveTotals()` | Nothing here says what a partner did or did not do today. |
| `usePearlHalf(): { waiting, fresh }` | |
| `useTidePool()`, `TidePoolMeter` | `split` only when both of us switched "show our colors" on. |

### Rest, sky, whereabouts, Raft Up

| Export | Notes |
|---|---|
| `useLowTide(memberId?)`, `setLowTide(opts)`, `LowTideSheet` | A hidden Low Tide reads as off on the partner's phone. |
| `squeeze()`, `SqueezeButton` | One entry a day while resting; `not-resting` otherwise. |
| `useVisibleRestDays(memberId): ReadonlySet<LocalDay>` | Added. My own rest days, or the ones a partner chose to show. |
| `setSheltering(on, { share?, wish? }?)`, `useSheltering(memberId?)` | Until my local midnight. |
| `setSky(icon \| null)`, `useSky(memberId)` | Until my local midnight. |
| `useWhereabouts(memberId)`, `setWhereabouts(w)`, `whereaboutsLine(w, name, seed)` | `setWhereabouts` takes `home`, `voyage`, `asleep`; the rest is derived (`derived-state`). A voyage may carry a `link` for `useMyReturn`. |
| `useMyReturn()`, `clearMyReturn(until)` | My own voyage that is over and not unpacked yet, else `null`. Whoever owns the voyage clears it. Never about the partner. |
| `useCovePresence()`, `usePartnerInCove(): boolean` | Never a "last seen". `false` for a partner who hid their presence or is on a quiet tide. |
| `nightKey(at)`, `useRaftUp(night?)`, `raftUp()`, `PawHold` | A night runs from 05:00 to 05:00 on the member's own clock. |

### Scene, settings, engine

`CovePeek` (`variant: 'hero' | 'card'`), `useCoveSettings(): [settings, save]`, `COVE_PLACES`, `useCovePlaces()`
(installed ones), `COVE` (every number), `CoveError` (`code`), `settle()`, and the pure units `computeWarmth`,
`bankWarmth`, `pearlStep`, `pearlWithdraw`, `raftHold`, `raftState`, `poolState`, `generateRipples`.

## Data

Only this kit writes these collections. Shapes: `types.ts`, "stored document shapes".

| Collection | Id | Who can read it |
|---|---|---|
| `pet-cove-kit.care.<YYYY-MM>` | new id | private at `'me'`, else both |
| `pet-cove-kit.items` | new id | private for personal items, both for raft items |
| `pet-cove-kit.cards` | item id | both: title and icon of a personal item shown at `'full'` |
| `pet-cove-kit.days` | `<day>_<member>` | both (a count per day; no export passes a partner's on) |
| `pet-cove-kit.members` | member id | both |
| `pet-cove-kit.mine` | member id | private |
| `pet-cove-kit.weeks` | ISO week | both |
| `pet-cove-kit.raft` | `pearl`, `settings` | both |
| `pet-cove-kit.nights` | night key | both |

The effective Pearl mode is mirrored into the space setting `pet.pearlSpending` (all `pet-goods-kit` reads) and
repaired whenever it differs from the votes. A missing vote counts as `'open'`. A new stage is announced in the feed by
`pet-otter-kit`; this kit only returns `stageUp`.

Who has a shared item is stored per member (`items/<id>.seats`), over the list it was created with, so one phone can
leave while the other joins. `CareItem.acceptedBy` and `archivedAt` are worked out when an item is read: a shared item
is archived when nobody has it and at least one of us put it away. `mine.owes` holds the reward keys of undone entries
until their Shells have gone back.

Channel: `pet-cove-kit.paw` (the heartbeat while both hold).

Presence: `shell.ts` loads `blocks/CoveArea` with the app. From then on every `/f/pet-…` route is published as `'cove'`, so
`usePresence().at` never names the self-care screen a partner has open. `useCovePresence` asks
`shapePresence` of `@/core/consent` first and publishes nothing for someone who shares less than the area. Read only:
`meta-settings.privacy` (my levels) and `meta-home.float` (is my partner on a quiet tide?).

## Do and don't

- Do report care through `logCare`, `completeCareItem` or `squeeze`. Don't grant Warmth, Shells or Pearls for it.
- Do render the `CareResult` you got, best with `CareToast`. Its numbers are the expected ones, after what is left of
  today's caps. In the rare case that the receipt differs, `CareToast` corrects itself; the wallet is always right.
- Do catch `OfflineError` from `spendWarmth` and from `setCareShare` / `saveCareItem` when they open something private.
- Don't log the same activity twice (once as an item, once by hand).
- Don't show a partner's absence. If a hook gives you nothing, draw nothing.
- Don't read `pet-cove-kit.*` collections yourself.
- Names for lines in feeds and notifications come from the otter profile. They are picked up as soon as one kit
  component is mounted; before that the member's own name is used.

## Repeats

The fourth entry of one `kind` in a day is worth 1 Warmth, whatever its `source` or `refId`. The first six entries a
day earn Shells and Bond XP. Three entries a day add a drop to the Tide Pool.

## Later

`useRipples()` returns `[]`, `noteRippleEvent()` resolves `[]`, `attachCheer()` resolves `false`, and
`CareResult.cheer` / `ripplesDone` stay empty. `generateRipples` and the templates are final and tested, but nothing
uses them yet. Also not in v1: play warmth, carry-over tuning, yearly roll-up, the welcome-back bonus.
Asked for by siblings and not built: a voyage tally per member (`pet-wardrobe`), a ripple for a shared breath
(`pet-rituals`). Both requests are in `docs/requests/`.

## Differences from the spec

- **Names**: `CareItem.doneOn` is new (a one-off stays done after its history is out of reach). `useRhythm` takes an
  optional `days`. `useVisibleRestDays` is new. `PearlDoc.last` and `rests[].visible` are new stored fields.
- **`saveCareItem` changes the id** when a raft item becomes personal (a shared document cannot be hidden again), and
  `settle()` does once for goals that a version before the cards had shared whole. `prevIds` keeps the old ones.
- **Sealing a week** uses a compare-and-set update rather than "create only", because sparkle may have created the
  document first. If last week has no document, nothing is carried over.
- **Adding a paw** to a side-by-side item is allowed even when the daily target is reached.
- **`logCare` does not wait for the receipt** (spec 4.1, step 11 allows it 1.2 s): ticking a list was held up by it.
  Only a day that should bring a new stage waits, at most 0.8 s, for the otter kit.
- **A paw added after midnight** counts for the day it was asked for (`CareEntry.confirmsDay`), so that person's new
  day stays open. Warmth, tide day and drop belong to the day it was done. Two marks made on the same day without
  seeing each other are a pair; both invitations are withdrawn.
- **A one-off in `parallel` mode** keeps `doneOn` per person (`per[member].doneOn`).
- **The local day** comes from the kit's own `useDayKey()` (internal, `hooks.ts`), worked out once a minute: the
  platform's `useToday()` looks the time zone up on every render. See `docs/requests/pet-cove-kit--today-hook-cost.md`.
- **Undo** takes back what the entry itself was paid (`rewards.revoke`), its spare half and its feed line. Without a
  connection the debt is kept and settled later, never for more Shells than are left. A spare half that was taken
  back is not paid again that day. Pearls and Tide Pool marks stay. Raft Up has no Undo in its toast.
- **One toast**: what a `CareResult` already tells is granted with `quiet: true`, so the app shell stays silent about
  it. That makes rendering the result a duty: without `CareToast` nobody hears of those Shells. Raft Up and rewards the
  reconciler pays later are announced by the shell.
- **`raftUp()`** rejects only when nobody is signed in.
- **The home card** offers "Raft up" by opening `onOpen`; the pad itself is in the hero.
- **The dev page** is `dev/demo.html` + `demo.tsx` instead of `dev/harness.tsx`; `e2e.play.mjs` runs against it.

## Checks

```bash
node scripts/check.mjs pet-cove-kit
node scripts/play.mjs pet-cove-kit
```

`@/kits/pet-cove-kit/testing` is an in-memory Raft of two phones (private documents, a settable clock, going offline)
for your own tests:

```ts
vi.mock('@/core/sdk', () => import('@/kits/pet-cove-kit/testing'));
import { reset, use, setOnline, world } from '@/kits/pet-cove-kit/testing';
beforeEach(() => reset(Date.UTC(2026, 2, 10, 12)));   // both phones, phone 'a' in hand; use('b') swaps
```
