# `pet-cove-kit` — Cove Engine

Kind: kit · Size: L · Priority 1 · Depends on: `pet-otter-kit` (plus `@/core/*`) · Folder: `src/kits/pet-cove-kit/`

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/pet/_overview.md` (sections 3.2, 3.3, 4.2, 5).
Where a platform call name here differs from `docs/api/*.md` once that exists, the platform reference wins; the
rules, shapes and ownership in this file still hold. Numbers are starting values; every one of them lives in
`constants.ts` so tuning is a one-file change.

---

## 1. Summary and fantasy

The Cove Engine is the single source of truth for self-care in Otter Half. Every pet feature reports "I looked
after myself" through one call, `logCare`, and the engine turns that into everything the couple feels: the otter's
Warmth, a tide day and growth, half a Pearl set on the raft, a drop in the shared Tide Pool, Shells, a toast.
No feature grants Warmth, Shells or Pearls for care by itself, so a one-minute stretch and a long run are
treated alike everywhere, and feedback looks the same on every screen.

For two people the fantasy is: *my care is mine, and it still warms our home.* What I did stays private unless
I turn the dial; what the two of us did shows up as shared water, a completed Pearl, two otters holding paws at
night. The engine never tells one partner what the other did not do.

---

## 2. Modes and two-player model

The kit has no screens of its own. Its two-player model is a set of shared mechanics, all additive and all
asynchronous, plus one live moment.

| Mechanic | Model | What I see | What my partner sees | Partner offline or away |
|---|---|---|---|---|
| Care log | solo, private by default | My entry, my Warmth, my toast | Nothing at `me`; a wordless glint at `sky`; the entry at `full` | Unaffected. Writes are optimistic and queue offline. |
| Warmth | solo per otter | My meter and fur loft | My otter's fur loft only (no numbers by default) | Unaffected |
| Tide days and growth | solo per otter, summed for "tides together" | My count, our total | Our total, my otter's stage | Unaffected; totals converge on next sync |
| Pearl half | async pair, compare-and-set | "Half a Pearl is on the raft" | The half glinting on the raft (no name, no time) | My half waits with no expiry. Offline: the step is deferred and settles on reconnect. |
| Tide Pool | shared weekly sum | One water level and three tide marks | The same level | One person can reach the first mark alone; Low Tide lowers the marks |
| Raft Up | async pair per night, live flourish when both hold at once | My otter wraps in kelp, or both hold paws | The same scene on their phone when they next look | Solo hold is complete in itself (kelp-solo, later "anchored") |
| Low Tide, Sheltering | solo declaration, optionally visible | Blanket deployed | "Resting" or "sheltering" only if I allow it, plus my wish chip | Unaffected |
| Shared care items | parallel / either / side-by-side | Rows in the "us" lane of Today | Their own row; my completion appears as a present | Parallel and either never wait. Side-by-side stands without confirmation after 24 h. |
| Ripples (later) | three daily invitations, each solo-completable | me / you / us | Their own copy of the same three | Unaffected |

Rules that hold for every mechanic:

- **Nothing waits on the partner.** Every call resolves and rewards the caller alone. "Both of us" is a bonus.
- **Presents, never gaps.** The public API has no value that means "partner has not done X today". `useTides()`
  returns `todayMine` only. Partner-facing hooks return presents (a glint, a shown entry, a hold) or nothing.
- **Shared counters exist for mechanics only.** Day marks, the Pearl doc and night docs are shared documents so
  both phones compute the same pool, the same Pearl and the same raft. They follow the platform's honour system:
  the kit reads them internally and never exposes a partner's side through any export. Real secrets (care
  entries at `me`, private care items, gentle-day flag, unshared Sheltering, share defaults) are private documents.
- **Each member's own local day.** Every day key is the acting member's local day (`day.today()`); partners in
  different time zones simply write different keys.
- **Not paired yet** (`usePartner() === null`): everything works solo. A Pearl half sits on the raft; Raft Up is
  kelp-solo; the Tide Pool fills from one person.
- **Realtime** is used for exactly one thing: the both-holding heartbeat in `PawHold`. All else is documents.

---

## 3. Public API (`src/kits/pet-cove-kit/index.ts`)

`MemberId` is `string` (a `Member['id']`), `LocalDay` is `'YYYY-MM-DD'`, `ServerTime` is epoch ms from `now()`,
`ModuleId` is a feature or kit id, `DeepLink` is a string produced by `link()`.

Additions to the overview sketch (section 4.2) are marked `// +`. Nothing in the sketch was removed or renamed.

### 3.1 Care log

```ts
export type CareKind =
  | 'goal' | 'checkin' | 'reflection' | 'gratitude' | 'reframe'
  | 'breath' | 'grounding' | 'release' | 'movement' | 'sound'
  | 'focus' | 'rest' | 'winddown' | 'kindness' | 'ritual';
export type ShareLevel = 'me' | 'sky' | 'full';
export type ShareCategory = 'goals' | 'checkin' | 'journal' | 'calm' | 'rituals' | 'rest';
export function categoryOf(kind: CareKind): ShareCategory;                       // + table in 4.9

export interface CareEntry {
  id: string; by: MemberId; kind: CareKind; source: ModuleId;
  refId?: string;            // care item id, exercise id, page id
  label?: string;            // stored at 'full' and at 'me' (private doc); never at 'sky'
  at: ServerTime; day: LocalDay;
  minutes?: number; tiny?: boolean; together?: boolean;
  warmth: number; share: ShareLevel;
  confirms?: string;         // + side-by-side: the partner entry this one adds a paw to
}

export interface CareResult {
  entry: CareEntry;
  warmthGained: number;      // what this entry was worth
  warmthNow: number;         // bank after the entry, 0..90
  overflow: number;          // + Warmth beyond the bank, turned into Tide Pool sparkle
  shells: number; pearls: number; bondXp: number;      // totals for this call, all sources
  firstOfDay: boolean;
  pearlHalf: 'none' | 'set' | 'completed';
  tidePool: { drops: number; level: number; tierReached?: 1 | 2 | 3 };   // drops: 0 or 1 added by this entry
  stageUp?: OtterStage;
  ripplesDone: string[];     // ripple ids completed by this entry ([] until ripples ship)
  cheer?: { from: MemberId; text: string };
  gentle: boolean;           // + own phone only; drives the "soft day" line in the toast
  undoUntil: ServerTime;
}

export function logCare(input: {
  kind: CareKind; source: ModuleId; refId?: string; label?: string;
  minutes?: number; tiny?: boolean; together?: boolean; share?: ShareLevel;
}): Promise<CareResult>;
export function undoCare(entryId: string): Promise<boolean>;             // false when too late or not mine
export function setCareShare(entryId: string, level: ShareLevel, label?: string): Promise<void>;   // +
export function useCareToday(): CareEntry[];                             // mine, today, oldest first
export function useCareRange(from: LocalDay, to: LocalDay): CareEntry[]; // mine + partner's 'full' entries
export function useGlints(day?: LocalDay): { by: MemberId; at: ServerTime }[];   // + partner 'sky' entries, no other field
export function CareToast(props: {
  result: CareResult; durationMs?: number;               // default 6000; pauses while touched
  onDone?(): void; onUndo?(undone: boolean): void;
}): JSX.Element;
export function useCareToast(): { toastNode: React.ReactNode; show(result: CareResult): void };   // +
```

### 3.2 Care items and Today

```ts
export type CareItemMode = 'mine' | 'mine-flagged' | 'parallel' | 'either' | 'side-by-side';
export interface Schedule {
  kind: 'daily' | 'weekdays' | 'times-per-week' | 'every-n-days' | 'once' | 'anytime';
  weekdays?: number[];       // 0 = Sunday .. 6 = Saturday
  times?: number;            // 1..7
  n?: number;                // 2..30
  date?: LocalDay;
  part?: 'morning' | 'afternoon' | 'evening' | 'any';
  perDay?: number;           // 1..12, default 1
}
export interface CareItem {
  id: string; owner: MemberId | 'raft'; mode: CareItemMode; module: ModuleId;
  title: string; icon: string; tiny?: string; anchor?: string;
  kind: CareKind; schedule: Schedule; areaId?: string;
  launch?: DeepLink;
  share: ShareLevel; createdAt: ServerTime; pausedUntil?: LocalDay; archivedAt?: ServerTime;
  pausedFrom?: LocalDay; pauses?: { from: LocalDay; until: LocalDay }[];   // + kept by the kit (4.11); a caller's values are ignored
  acceptedBy?: MemberId[];                                    // + raft-owned items: who has it on their list
  per?: Record<MemberId, { tiny?: string; perDay?: number; pausedUntil?: LocalDay; pausedFrom?; pauses? }>;   // + parallel sizes
  prevIds?: string[];                                         // + ids this item had before a privacy change
}
export function saveCareItem(item: Omit<CareItem, 'id' | 'createdAt'> & { id?: string }): Promise<CareItem>;
export function archiveCareItem(id: string): Promise<void>;
export function joinCareItem(id: string): Promise<void>;      // + accept a raft-owned item onto my list
export function leaveCareItem(id: string): Promise<void>;     // + take it off my list; history stays
export function useCareItems(filter?: { owner?: MemberId | 'raft'; module?: ModuleId; includeArchived?: boolean }): CareItem[];
export function isDue(item: CareItem, day: LocalDay, entries: CareEntry[]): boolean;                 // pure
export function completeCareItem(itemId: string, opts?: { tiny?: boolean; minutes?: number }): Promise<CareResult>;
export function rhythm(entries: CareEntry[], item: CareItem, day: LocalDay, restDays?: ReadonlySet<LocalDay>): number; // pure, 0..1
export type Bead = { day: LocalDay; state: 'done' | 'tiny' | 'rest' | 'open' };
export function beadsFor(item: CareItem, entries: CareEntry[], day: LocalDay, days: number, restDays?: ReadonlySet<LocalDay>): Bead[]; // + pure
export function pausedDays(item: CareItem, viewer: MemberId | undefined, from: LocalDay, to: LocalDay): Set<LocalDay>; // + pure; pass it as ctx.paused
export function rhythmBeads(itemId: string, days?: number): Bead[];       // reads the cache; days default 14
export function useRhythm(itemId: string): { score: number; label: string; beads: Bead[] };   // + loads history lazily
export function RhythmString(props: { itemId: string; days?: number; size?: 'sm' | 'md'; showLabel?: boolean }): JSX.Element; // +

export interface TodayRow {
  item: CareItem; done: number; target: number; lane: 'me' | 'us';
  due: boolean;                          // + false for done rows and 'anytime' rows
  partnerDone?: true;                    // + present only when true (parallel / either)
  doneBy?: MemberId;                     // + 'either' items: who ticked it
  awaitingMyPaw?: { entryId: string };   // + side-by-side: partner marked it, I can add my paw
}
export function useToday(opts?: { evenIfResting?: boolean }): TodayRow[];
export function attachCheer(itemId: string, text: string): Promise<boolean>;
export function TodayList(props: {
  compact?: boolean; max?: number; showLanes?: boolean;
  onOpen?(item: CareItem): void;         // row body tap; default: complete (or follow `launch`)
  onResult?(r: CareResult): void;        // default: the list shows its own CareToast
  emptyAction?: { label: string; onPress(): void };
}): JSX.Element;
```

### 3.3 Warmth, tides, pools, ripples

```ts
export function useWarmth(memberId?: MemberId): {
  now: number;               // spendable Warmth, 0..90
  bank: number;              // capacity (90)
  gentleDay: boolean;        // always false for the partner
  gainedToday: number;       // + 0 for the partner
};
export function spendWarmth(amount: number, reason: string): Promise<boolean>;   // false: not enough. Rejects OfflineError.
export function WarmthMeter(props: { memberId?: MemberId; compact?: boolean }): JSX.Element;   // +
export function markGentleDay(): Promise<void>;                                  // + pet-checkin calls it; private
export function useTides(): { mine: number; together: number; todayMine: boolean };
export function useCoveTotals(): { tidesTogether: number; pearlsFromHalves: number; nightsRafted: number }; // + "we" totals
export function usePearlHalf(): { waiting: 'mine' | 'theirs' | null; fresh: boolean };   // fresh: set today (viewer's day)
export function useTidePool(): {
  week: string; level: number; tiers: [number, number, number];
  reached: 0 | 1 | 2 | 3; carried: number; sparkle: number;                       // sparkle 0..1
  split?: { mine: number; theirs: number };                                       // only when both chose "show our colors"
};
export function TidePoolMeter(props: { compact?: boolean; onPress?(): void }): JSX.Element;
export interface Ripple { id: string; lane: 'me' | 'you' | 'us'; title: string; hint?: DeepLink; done: boolean }
export function useRipples(day?: LocalDay): Ripple[];                             // [] until ripples ship
export type RippleEvent = 'chirp-sent' | 'pocket-gift' | 'cheer-left' | 'note-left' | 'question-answered' | 'voyage-launched' | 'decor-placed';
export function noteRippleEvent(event: RippleEvent): Promise<string[]>;           // + features report non-care moments
```

### 3.4 Rest, sharing, whereabouts, presence

```ts
export type WishChip = 'listen' | 'cheer' | 'distract' | 'space' | 'hug-later' | 'one-thing' | 'nothing';
export const WISH_CHIPS: { id: WishChip; label: string; partnerLine: string }[];  // +
export function useLowTide(memberId?: MemberId): { on: boolean; until?: LocalDay; visibleToPartner: boolean; wish?: WishChip };
export function setLowTide(opts: { on: boolean; until?: LocalDay; visibleToPartner?: boolean; wish?: WishChip }): Promise<void>;
export function squeeze(): Promise<CareResult>;
export function LowTideSheet(props: { open: boolean; onClose(): void }): JSX.Element;            // +
export function SqueezeButton(props: { block?: boolean; onResult?(r: CareResult): void }): JSX.Element;   // +
export function useSheltering(memberId?: MemberId): { on: boolean; wish?: WishChip } | null;
export function setSheltering(on: boolean, opts?: { share?: boolean; wish?: WishChip }): Promise<void>;
export function useShareDefault(cat: ShareCategory): [ShareLevel, (l: ShareLevel) => Promise<void>];
export function ShareDial(props: {
  value: ShareLevel; onChange(l: ShareLevel): void; category: ShareCategory;
  compact?: boolean; allow?: ShareLevel[];                                        // + default all three
  hideUsual?: boolean;                                                            // + no "Make this my usual"
}): JSX.Element;
export function setSky(icon: SkyIcon | null): Promise<void>;                      // + shown until my local midnight
export function useSky(memberId: MemberId): SkyIcon | undefined;                  // +
export type Whereabouts =
  | { state: 'home' } | { state: 'voyage'; until: ServerTime; label: string; link?: DeepLink }   // link: only for useMyReturn
  | { state: 'resting' } | { state: 'asleep'; until?: ServerTime } | { state: 'sheltering' };
export function useWhereabouts(memberId: MemberId): Whereabouts;
export function setWhereabouts(w: Whereabouts): Promise<void>;                    // accepts home | voyage | asleep
export function useMyReturn(): { label: string; until: ServerTime; link?: DeepLink } | null;   // + my finished voyage, until unpacked
export function clearMyReturn(until: ServerTime): Promise<void>;                  // +
export function whereaboutsLine(w: Whereabouts, otterName: string, seed: string): string;   // + status sentence
export function useCovePresence(): void;
export function usePartnerInCove(): boolean;                                      // + true or false; never a "last seen"
```

### 3.5 Raft Up

```ts
export type RaftState = 'open' | 'kelp-solo' | 'anchored' | 'rafted';
export function nightKey(at: ServerTime): LocalDay;                               // + local day of (at − 5 h)
export function useRaftUp(night?: LocalDay): {
  state: RaftState; mine: boolean; bothHoldingNow: boolean;
  night: LocalDay; inWindow: boolean;                                             // + my evening has started
};
export function raftUp(): Promise<{ state: RaftState; pearl: boolean }>;
export function PawHold(props: {
  holdMs?: number;                                                                // default 3000
  onComplete(res: { state: RaftState; pearl: boolean }): void;
  size?: number; disabled?: boolean;                                              // + pad diameter, default 132
}): JSX.Element;
```

### 3.6 Scene, settings, places, engine

```ts
export function CovePeek(props: { variant: 'hero' | 'card'; onOpen?(): void }): JSX.Element;
export interface CoveSettings {
  hemisphere: 'north' | 'south'; seasonsOn: boolean;
  pearlSpending: 'open' | 'ask-first';            // effective: 'ask-first' if either vote says so; no vote counts as 'open'
  feedOptIn: Partial<Record<ShareCategory, boolean>>;
  showOurColors: boolean;                         // effective: true only when both switched it on
  quietCalls: boolean;
  myPearlVote: 'open' | 'ask-first'; myShowColors: boolean;   // + my side of the two mutual settings
  eveningHour: number;                            // + 12..23, default 20; when Raft Up is offered
  tapToHold: boolean;                             // + PawHold completes on a tap plus confirm
}
export function useCoveSettings(): [CoveSettings, (patch: Partial<CoveSettings>) => Promise<void>];
export const COVE_PLACES: { id: string; module: ModuleId; name: string; blurb: string; icon: string }[];
export function useCovePlaces(): typeof COVE_PLACES;      // + filtered to installed modules
export const COVE: Readonly<typeof import('./constants').COVE>;   // + shared numbers (3.3 of the overview)
export class CoveError extends Error { code: 'not-yours' | 'done-for-today' | 'not-resting' | 'derived-state' | 'invalid' }
export function settle(): Promise<void>;                  // + run the reconciler now (tests, pull-to-refresh)

// pure units, exported for tests and for features that preview outcomes
export function computeWarmth(i: { minutes?: number; gentle: boolean; sameKindBefore: number }): number;
export function bankWarmth(current: number, gained: number): { add: number; overflow: number };
export function pearlStep(doc: PearlDoc | undefined, by: MemberId, day: LocalDay, at: ServerTime):
  { next: PearlDoc; outcome: 'set' | 'completed' | 'spare' | 'already'; sameDay: boolean; pairKey?: string };
export function pearlWithdraw(doc: PearlDoc, by: MemberId, day: LocalDay): PearlDoc;
export function raftHold(doc: NightDoc | undefined, night: LocalDay, by: MemberId, at: ServerTime, live: boolean): NightDoc;
export function raftState(doc: NightDoc | undefined, members: MemberId[], currentNight: LocalDay): RaftState;
export function poolState(i: { marks: { by: MemberId; n: number }[]; carried: number; restDays: number; paid: 0 | 1 | 2 | 3 }):
  { drops: number; level: number; tiers: [number, number, number]; reached: 0 | 1 | 2 | 3; carryOut: number };
export function generateRipples(day: LocalDay, raftId: string, installed: (m: ModuleId) => boolean): RippleTemplate[];
```

### 3.7 Usage examples

A calm exercise finishing (in `pet-calm`):

```tsx
const { toastNode, show } = useCareToast();
async function onDone(s: { counted: boolean; minutes: number }) {   // the calm kit's summary
  if (!s.counted) return;
  const result = await logCare({
    kind: 'breath', source: 'pet-calm', refId: pattern.id,
    label: pattern.name, minutes: s.minutes, share,        // the calm kit's own rounded minutes; share from <ShareDial>
  });
  show(result);
}
return <Screen title="Even Tide">{/* … */}{toastNode}</Screen>;
```

A check-in (in `pet-checkin`):

```ts
if (sea === 'choppy' || sea === 'foggy') await markGentleDay();     // private; the next entries today are worth 7
const result = await logCare({ kind: 'checkin', source: 'pet-checkin', refId: entryId, share });
await setSky(share === 'me' ? null : sea);                          // partner sees the icon, nothing else
```

Ticking a goal from anywhere, and the Today list on the Float:

```tsx
<TodayList max={5} showLanes emptyAction={{ label: 'Add one small thing', onPress: () => nav.open('pet-goals', '/new') }} />
// or by hand:
const r = await completeCareItem(item.id, { tiny: true });
```

Spending Warmth on a voyage (in `pet-voyages`):

```ts
try {
  if (!(await spendWarmth(20, 'voyage:drift'))) return toast('Not quite warm enough for a Drift yet.');
  await setWhereabouts({ state: 'voyage', until: returnsAt, label: 'the Tall Green' });
} catch (e) { if (e instanceof OfflineError) toast('Voyages set off once you are back in signal.'); else throw e; }
```

The home dashboard card and the night ritual:

```tsx
<CovePeek variant="card" onOpen={() => nav.open('pet-cove')} />
<PawHold onComplete={({ state, pearl }) => setScene(state)} />
```

Every pet screen calls `useCovePresence()` once at its root.

---

## 4. Rules and mechanics

### 4.1 The `logCare` pipeline

`logCare` never waits for the network. Every step either writes optimistically or runs in the background and is
finished by the reconciler (4.14). Steps, in order, with `me` the signed-in member:

1. **Clock.** `t = now()`, `D = day.key(t)`, week `W = weekOf(D)`, month shard `M = D.slice(0, 7)`.
   Await `ensureCove()` (loads the kit's collections from the local cache; milliseconds after first run).
2. **Resolve the item.** If `refId` matches one of my care items (id or `prevIds`), fill gaps from it:
   `label ??= item.title`, `share` = the more private of `shareFor(item)` (4.9) and `input.share`, and reject with `CoveError('done-for-today')` when the
   item's count for `D` already equals its target (schedule `anytime` has no target). Otherwise
   `share = input.share ?? shareDefault(categoryOf(kind))`.
3. **Today so far.** From the cache: my live entries with `day === D`. `nToday` = their count,
   `sameKindBefore` = how many share this `kind`.
4. **Warmth.** `gentle = isGentleDay(D)` (4.2). `warmth = computeWarmth({ minutes, gentle, sameKindBefore })`.
   `{ add, overflow } = bankWarmth(member.warmth, warmth)`.
5. **Write** in one plain `db.batch` (optimistic, offline-safe):
   - `set` the entry in `pet-cove-kit.care.<M>` with id `newId()`; `private: true` when `share === 'me'`.
     At `sky` the stored doc has no `label`. A sidecar `g` records what was granted (5.2).
   - `merge` my day mark `pet-cove-kit.days/<D>_<me>` with `{ by, day }` (and `first: t` when new), then `inc n +1`.
   - `inc` `pet-cove-kit.members/<me>.warmth` by `add`; `inc` `weeks/<W>.sparkle` by `overflow` when above 0.
   - If my stored `asleepUntil` is in the future and this is not the Raft Up entry itself, `merge` it away
     (logging care wakes the otter).
6. **First of day.** `firstOfDay = nToday === 0`.
7. **Growth.** When `firstOfDay`: `tideDays = max(profile.tideDays, count of my day marks with n ≥ 1)`;
   `await setGrowth(me, tideDays)`; `stageUp` is set when `stageChanged`.
8. **Pearl half.** When `firstOfDay` and my day mark has no `p`: predict the outcome with
   `pearlStep(cachedPearlDoc, me, D, t)`, write `p: 'pending'` on the mark, and start `settlePearl` in the
   background (4.4). `CareResult.pearlHalf` is the prediction (`spare` and `already` map to `'none'`).
9. **Tide Pool.** `drops = nToday < 3 ? 1 : 0`. Compute `poolState` before and after; when `reached` rose, set
   `tierReached` and grant that tier's reward (4.5).
10. **Ripples and cheer** (inert until those ship): tick matching ripples (4.12); pop one waiting cheer (4.13).
11. **Rewards.** One `rewards.grant({ feature: 'pet-cove-kit', reason: 'pet.care', key: 'pet-cove-kit:care:<id>', shells, xp })`
    with `shells = nToday < 6 ? 2 : 0` and `xp = (nToday < 6 ? 2 : 0) + (firstOfDay ? 3 : 0)`. Await it for at most
    1200 ms; on timeout report the nominal amounts and patch the sidecar when it settles.
12. **Feed.** Post to the activity feed only when `share === 'full'`, my `feedOptIn[category]` is true and I have
    posted fewer than 3 care lines today: `activity.post({ feature: source, text: 'tended: ' + label, key: 'pet-cove-kit:care:<id>' })`.
13. **Return** the `CareResult` with `undoUntil = t + 600_000`.

Input validation (reject with `CoveError('invalid')`): unknown `kind`; `minutes` not finite or below 0 (values
above 600 are clamped to 600); `label` longer than 80 characters is truncated.

A partner's phone sees, within about a second: nothing at `me` except a shared day mark and (possibly) a Pearl doc
change that no screen renders as "they did something private"; a glint at `sky`; the entry at `full`.

### 4.2 Warmth

```
base   = gentle ? 7 : 5
if sameKindBefore >= 3: return 1                      // 4th and later entry of a kind that day
bonus  = minutes === undefined ? 0 : clamp(floor(minutes) - 1, 0, 10)
return base + bonus                                   // 5..15, or 7..17 on a gentle day
```

- `tiny` and `together` never change the value. A tiny version is worth exactly what the full version is.
- The repeat rule counts by `kind`, not by item: six goals of kind `goal` earn 5+5+5+1+1+1. This is deliberate
  (it narrows the gap between a partner with two goals and one with nine); the key lives in one function,
  `repeatKey(entry)`, for later tuning.
- **Gentle day** is true for local day `D` when any of: my Low Tide is on; my Sheltering is on; my private flag
  `gentle.day === D` (set by `markGentleDay()`, which `pet-checkin` calls after a choppy or foggy check-in).
  It is never exposed for the partner and never named to them. On my own phone the toast may say "Soft day:
  a little extra."
- **Bank.** `add = min(gained, max(0, 90 - current))`, `overflow = gained - add`. Overflow is added to the week's
  `sparkle` (cosmetic glitter on the Tide Pool) and the toast says so. Nothing is dropped silently.
- **Reads clamp.** `useWarmth().now = clamp(stored, 0, 90)` (two of my devices offline could overshoot).
- **Spend.** `spendWarmth(amount, reason)` uses `db.update` on my member doc: if `warmth >= amount` subtract and
  resolve `true`, else resolve `false` without writing. It needs the server: `OfflineError` propagates to the
  caller. `amount` is a positive integer; `reason` is stored in `lastSpend` for debugging only.
- Warmth never decays. Only the owner's phone writes it.

### 4.3 Tide days, tides together, growth

- A **tide day** for a member is a local day whose mark has `n ≥ 1`. `useTides().mine` is the count of my marks
  with `n ≥ 1`. `together` is the number of distinct `day` keys among both members' marks with `n ≥ 1`.
  `todayMine` is whether my mark for `day.today()` has `n ≥ 1`. There is no field for the partner's today.
- Counts only ever rise in what the user sees: growth is written as `max(profile.tideDays, computed)`, so undoing
  the only entry of a day never lowers a stage.
- Stage thresholds come from the otter kit (`STAGES`: 0, 5, 14, 30, 55, 90). On a stage change this kit
  only returns `stageUp`; the feed line is posted once, by the otter kit's `setGrowth`. Do not post another.

### 4.4 Pearl half (compare-and-set)

Document `pet-cove-kit.raft/pearl` (`PearlDoc`, 5.6). Each member takes at most one *step* per own local day,
on their first care entry of that day. `pearlStep(doc, by, day, at)`, with a missing doc read as
`{ waiting: null, made: 0, stepped: {} }`:

| # | Condition (first match wins) | Result |
|---|---|---|
| 0 | `stepped[by] >= day` | no change, outcome `already` (makes retries idempotent) |
| 1 | `waiting === null` | `waiting = { by, day, at }`, outcome `set` |
| 2 | `waiting.by === by` | no change to `waiting`, outcome `spare` |
| 3 | `waiting.by !== by` and `lastMadeDay === day` | no change to `waiting`, outcome `spare` (at most one Pearl per day key) |
| 4 | `waiting.by !== by` | `waiting = null`, `made += 1`, `lastMadeDay = day`, outcome `completed`, `sameDay = waiting.day === day`, `pairKey = waiting.day + '_' + waiting.by` |

Every outcome except `already` also sets `stepped[by] = day`.

`settlePearl(day)` runs `db.update('pet-cove-kit.raft', 'pearl', cur => pearlStep(cur, me, day, firstAt).next)`
and reads the outcome of the invocation that committed. Then:

- `set`: mark `p: 'set'`. No reward, no notification, no feed line. Halves never expire.
- `completed`: mark `p: 'completed'`; `rewards.grant({ reason: 'pet.pearl.pair', pearls: 1, xp: sameDay ? 10 : 5, key: 'pet-cove-kit:pearl:<pairKey>' })`;
  `notify.partner({ kind: 'info', title: 'Your half met its match', body: 'A Pearl for the two of you.', link: link('pet-cove'), key: 'pet-cove-kit:pearl:<pairKey>' })`;
  `activity.post({ text: 'made a Pearl together', together: true, key: same })`.
- `spare`: mark `p: 'spare'`; grant 2 Shells (`reason: 'pet.care.spare-half'`, `key: 'pet-cove-kit:spare:<day>_<me>'`).
  Extra halves quietly become Shells; the raft never shows a pile.
- `OfflineError`: leave `p: 'pending'`. The reconciler settles my pending marks of the last 30 days in ascending
  day order when the connection returns, each with its own day and first timestamp.
- If the committed outcome differs from the prediction returned in `CareResult` (a same-second race), show one
  correction `toast`: "The tide shuffled things: your half is on the raft." or "Surprise: your half met its match."

Display rule (`usePearlHalf`): `waiting` is `'mine'`, `'theirs'` or `null`; exactly one half is ever drawn.
`fresh` is true only on the viewer's local day the half was set. Screens show a text line only while `fresh`
("Half a Pearl is on the raft."); afterwards the half is a small glinting object on the raft art with no text,
no name and no age.

### 4.5 Tide Pool

- **Week** key `W = day.weekKey(ts)` of the acting member's local day (Monday start). A member's marks belong to
  the week of their own `day`.
- **Drops** for a member-day are `min(3, n)`. `drops(W)` is the sum over both members' marks in `W`.
  The level is derived, never incremented, so undo and offline writes heal automatically.
- **Level** `= carried(W) + drops(W)`.
- **Carry.** `carried(W) = floor(0.25 × level(W − 1))`, sealed once into `weeks/<W>.carried` the first time
  either phone touches week `W` (`db.set(..., { ifRev: 0 })`; a `ConflictError` means the other phone sealed it,
  re-read). If the doc for `W − 1` is missing its carry is 0. Offline: use the computed value for display and let
  the reconciler seal it later.
- **Rest scaling.** `restDays` = number of days `d` in `W`, `d ≤` viewer's today, on which at least one member
  was in Low Tide (from `lowTide` and `rests` on the member docs). `factor = 1 − 0.4 × min(7, restDays) / 7`.
  `tiers = [10, 25, 45].map(b => max(1, round(b × factor)))`. A full week of one partner resting gives 6 / 15 / 27.
- **Reached** `= max(paid, number of tiers ≤ level)`, where `paid` is the highest tier already rewarded this
  week. It never goes down within a week.
- **Tier rewards** (idempotent keys `pet-cove-kit:pool:<W>:t<k>`, granted by whichever phone notices first, then
  `weeks/<W>.paid.t<k> = now()`): tier 1 → 10 Shells and 10 Bond XP; tier 2 → 20 Shells and 20 XP; tier 3 →
  2 Pearls and 30 XP. Each tier posts one feed line ("filled the Tide Pool to its first mark", `together: true`).
  Items for tiers are granted by `pet-cove` through the goods kit using `useTidePool().reached`; this kit does
  not depend on the goods kit.
- **Sparkle** `= min(1, weeks/<W>.sparkle / 30)`.
- **Meter rule.** `TidePoolMeter` draws one water level and three tide marks at fixed positions (22%, 56%, 100%
  of the glass) and maps the level piecewise between them. It shows **no numbers** by default, so the lower
  marks of a Low Tide week are not readable as "someone is resting". The numbers in `useTidePool()` are for
  mechanics and for an optional detail sheet in `pet-cove`.
- **Split.** `split` is present only when both partners switched on "show our colors"; otherwise the water is
  one colour and no export reveals who added what.

Tuning note: 45 needs both partners at three entries a day for a week plus a small carry. That is a stretch by
design; "carry-over tuning" is on the later list.

### 4.6 Raft Up

- **Night key** `nightKey(at) = day.key(at − 5 h)`: a night runs from 05:00 local to 05:00 local and is named
  for the evening's date. Each member uses their own local clock.
- **Window.** `inWindow` is true when my local hour is `≥ eveningHour` (default 20) or `< 5`. Surfaces offer
  `PawHold` only in the window; `raftUp()` itself does not check it (shift workers set `eveningHour`).
- **Hold.** `raftUp()`:
  1. If I already hold tonight, resolve with the current state and `pearl: false`.
  2. `logCare({ kind: 'ritual', source: 'pet-cove-kit', refId: 'raft-up', label: 'Rafted up', share: 'full' })`.
  3. `db.merge('pet-cove-kit.nights', night, { night, holds: { [me]: { at, live } } })`, where `live` is
     `bothHoldingNow` at completion. Each member writes only their own key, so the two merges always both
     apply, online or offline. (The overview lists compare-and-set here; a merge of my own key plus an
     idempotent reward key gives the same exactly-once Pearl and also works with no signal.)
  4. `merge` my member doc `asleepUntil = at + 8 h`.
  5. Grant 3 Shells (`reason: 'pet.raft.kelp'`, `key: 'pet-cove-kit:kelp:<night>_<me>'`).
  6. Compute `state = raftState(doc, members, night)`; when `rafted`, run `settleNight(night)`.
- **State** `raftState(doc, members, currentNight)`:
  - no holds → `open`;
  - a hold from every member (two members) → `rafted`;
  - exactly one hold and `doc.night === currentNight` → `kelp-solo`;
  - exactly one hold and the night has passed → `anchored`. A late second hold (the partner's clock is still in
    that night) still turns it into `rafted`.
- **`settleNight(night)`** (idempotent, run by either phone on seeing two holds):
  `rewards.grant({ reason: 'pet.raft.both', pearls: 1, xp: 10, key: 'pet-cove-kit:raft:<night>' })`; feed line
  "rafted up for the night" (`together: true`, same key); `stats.record('pet-cove-kit', { result: 'done', mode: 'raft-up', vs: 'partner' })`
  by the second holder only; then `merge` `paid: true` on the night doc. Exactly one Pearl per night.
- **Return value.** `pearl` is true only for the call that made the night `rafted`.
- **The first holder** learns about a later raft from the document: `CovePeek` shows a one-time morning line
  ("You two rafted up last night. A Pearl came loose.") tracked by my private `seen.raftNight`.
- **Live heartbeat.** Channel `pet-cove-kit.paw`. While my finger is down `PawHold` sends `{ t: 'hold' }` every
  250 ms, `{ t: 'release' }` on an early lift and `{ t: 'done' }` on completion. `bothHoldingNow` is true while I
  am pressing and the partner's last `hold` is under 1200 ms old. Messages are best effort; nothing depends on
  them except the flourish and the `live` flag.

`PawHold` behaviour:

- A round paw pad (default 132 px) labelled "Hold paws". Pointer down starts a ring that fills over `holdMs`
  (default 3000); `haptics.light()` at the start and each full second. Pointer capture, `touch-action: none`,
  no text selection, context menu suppressed.
- Lifting early drains the ring over 400 ms and shows "No rush." Nothing is recorded.
- Completion calls `raftUp()`, plays `sfx.play('success')` and `haptics.success()`, then `onComplete(res)`.
- While `bothHoldingNow`: a second paw rests on the pad, both rings pulse together and both phones get
  `haptics.light()` every 900 ms.
- If the partner already holds tonight, their paw is already resting on the pad (a present).
- If I already hold tonight the component renders the result scene instead of the pad (`OtterPair` scene
  `kelp-solo` or `raft-up`).
- Keyboard: holding Space or Enter equals a press. With `tapToHold` the pad completes on a tap followed by a
  confirm button ("Raft up").

### 4.7 Low Tide and squeeze

- `setLowTide({ on: true, until?, visibleToPartner?, wish? })` writes `lowTide = { on: true, since: today, until, visible, wish }`
  on my member doc. Defaults: no end date, `visibleToPartner: false`, no wish. `until` may be at most 30 days
  ahead. No reason is asked, ever.
- Turning it off (or the reconciler noticing `today > until`) appends `{ from: since, to: min(today, until) }` to
  `rests` (keep the newest 12) and sets `on: false`.
- Effects while on: gentle day (4.2); `useToday()` returns only rows already done today unless
  `evenIfResting` is passed (items stay completable); rhythm treats the days as `rest` (frozen); the Tide Pool
  marks scale (4.5); my whereabouts read `resting` for me, and for my partner only when `visible`.
- When turned on with `visible: true`: one `notify.partner({ kind: 'info', title: '<otter> is having a Low Tide', body: <wish line or 'Blanket deployed.'>, key: 'pet-cove-kit:lowtide:<me>:<since>' })`.
  No notification when hidden, none when it ends, never a feed line.
- `useLowTide(partnerId)` returns `{ on: false, visibleToPartner: false }` unless the partner made it visible.
- **`squeeze()`** is the one-tap minimum presence while resting. Allowed when my Low Tide or Sheltering is on,
  else `CoveError('not-resting')`. It logs `{ kind: 'rest', source: 'pet-cove-kit', refId: 'squeeze', share: 'me' }`
  through the normal pipeline (so it is a tide day, a Pearl half step and a drop). Once per local day: a second
  call resolves with the first entry and zero gains.

### 4.8 Sheltering and sky

- `setSheltering(true, { share, wish })` lasts until my local midnight (`until = endOfLocalDay(now())`).
  With `share: true` it is written to my shared member doc and the partner gets one notification
  ("<name> is sheltering today", body = wish line; key per day). Without `share` it is written only to my
  private doc; the partner's phone holds nothing.
- `useSheltering(partnerId)` returns `{ on: true, wish }` while shared and current, otherwise `null`.
  `useSheltering()` (me) returns `{ on, wish }`.
- `setSky(icon)` stores `{ icon, until: endOfLocalDay(now()) }` on my member doc; `setSky(null)` removes it.
  `useSky(memberId)` returns the icon while current. `CovePeek` passes it to `<Otter sky>`.

### 4.9 Sharing

| Level | Entry document | Partner's phone |
|---|---|---|
| `me` | private, with label | nothing |
| `sky` | shared, no label | `useGlints()` returns `{ by, at }`; the kit never exposes kind, source, item or minutes |
| `full` | shared, with label | the entry, through `useCareRange` |

`categoryOf(kind)`: `goal`, `kindness` → `goals`; `checkin` → `checkin`; `reflection`, `gratitude`, `reframe` →
`journal`; `breath`, `grounding`, `release`, `movement`, `sound`, `focus` → `calm`; `winddown`, `ritual` →
`rituals`; `rest` → `rest`.

Defaults (privacy-protective, remembered per category in my private doc): `goals` me, `checkin` me, `journal` me,
`calm` me, `rest` me, `rituals` full.

`shareFor(item)`: `mine` → always `me`; `mine-flagged` → `item.share` (`sky` or `full`); raft-owned modes →
always `full`. That is the most an entry of the item gives. A caller that asks `logCare` for less gets less: an entry
at `me` still ticks my own row and leaves no trace on a raft item (not even `doneOn`), so my partner's row does not know.

`setCareShare(entryId, level, label?)` (my entries only):

- `me` → `sky` or `full`: `db.reveal` the doc, then `merge` the new level (dropping `label` at `sky`, keeping or
  setting it at `full`). Needs the server; `OfflineError` propagates.
- `sky` ↔ `full`: `merge` (label removed or added).
- `sky` or `full` → `me`: one batch that deletes the shared doc and creates a private copy with a new id.
  Counters are untouched. The entry vanishes from the partner's phone without a trace. A feed line already
  posted stays (the feed has no removal); the dial says so in that one case.

`ShareDial`: a three-stop control, each stop an icon plus a word, with one helper line underneath:

| Stop | Word | Helper line |
|---|---|---|
| `me` | Just me | "Only you. Not even a ripple." |
| `sky` | Sky | "<Partner> sees a little sky over your otter. No words." |
| `full` | Shown | "<Partner> can see this one." |

When the value differs from the category default a text button appears: "Make this my usual for <category>" (not with
`hideUsual`, for modules that share piece by piece).
Before pairing, `sky` and `full` still work and the helper reads "…once your partner joins."

### 4.10 Care items, `isDue` and Today

**Modes and privacy**

| Mode | Owner | Item document | Who completes | Entry share |
|---|---|---|---|---|
| `mine` | me | private | me | `me` |
| `mine-flagged` | me | private; at `full` also a card (below) | me | `sky` or `full` |
| `parallel` | `raft` | shared | each partner, separately, at their own size (`per[me]`) | `full` |
| `either` | `raft` | shared | one tick by either partner finishes it for both that day | `full` |
| `side-by-side` | `raft` | shared | either marks it (`together: true`); the other may add a paw | `full` |

- Only the owner edits or archives a personal item. Either accepted partner edits a raft-owned item (last write
  wins); `per[me]` is written only by me. Nobody can create, edit or tick an item on the other's personal list.
- A raft-owned item appears in a partner's Today only if they are in `acceptedBy` (the creator is added
  automatically). The other partner sees it as an invitation inside `pet-holdfasts` and calls `joinCareItem`.
  Ignoring it changes nothing and shows nothing.
- `archiveCareItem` on a raft-owned item removes me from `acceptedBy`; it sets `archivedAt` only when nobody is
  left. Entries are never deleted by archiving.
- **Cards.** A personal item is a private document at every level. At `full` the same batch writes
  `cards/<item id>` with its owner, title, icon and module (and `archivedAt`, `prevIds` when set); lowering the level
  deletes the card. The id stays, and neither direction needs the server. The tiny version, anchor, schedule, area,
  launch and pauses never reach the partner's phone. There `useCareItems()` makes a read-only item from the card: mode
  `mine-flagged`, share `full`, kind `goal`, schedule `anytime`.
- Personal → raft-owned uses `db.reveal` and removes the card. Raft-owned → personal deletes the shared doc and creates a
  private one with a new id, carrying `prevIds`.
- Versions before the cards kept a shown item as one shared document. The owner's reconciler (4.14) moves it to a private
  one with a new id and a card; until then `useCareItems()` on the partner's phone passes on no more than a card would.
- Limits: title 1–60 characters, `tiny` and `anchor` up to 80, `icon` one emoji, at most 40 unarchived items per
  member (the save rejects with `CoveError('invalid')` beyond that).

**`isDue(item, day, entries)`** (pure). `entries` are the ones that count for the viewer: for `mine`,
`mine-flagged` and `parallel` only that member's; for `either` and `side-by-side` both partners'. The function
keeps those whose `refId` is `item.id` or in `item.prevIds`. `count` = matching entries on `day`;
`target` = `item.per?.[viewer]?.perDay ?? schedule.perDay ?? 1`. A *done day* is a day with at least one
matching entry.

Return `false` when: `archivedAt` is set; `day` is before the item's creation day; `day < pausedUntil`;
`count ≥ target`. Otherwise by schedule:

| Kind | Due when |
|---|---|
| `daily` | always |
| `weekdays` | weekday of `day` is in `weekdays` |
| `times-per-week` | done days in the Monday–Sunday week of `day`, not counting `day`, are fewer than `times` |
| `every-n-days` | never done, or `diff(day, last done day before day) ≥ n` |
| `once` | never done, and (`date` unset or `day ≥ date`). It simply stays available after its date; no wording marks it late. |
| `anytime` | never (it sits on the "any time" shelf) |

`part` only sorts (morning 05:00–11:59, afternoon 12:00–16:59, evening 17:00–04:59).

**`useToday()`** returns one row per item on my list that is due today, done today, or `anytime`:

- `done` = my count today (for `either`: both partners' count), `target` as above (0 for `anytime`).
- `lane` = `'us'` for raft-owned items, else `'me'`.
- `partnerDone: true` on a `parallel` row when the partner has an entry for it today; absent otherwise.
- `doneBy` on an `either` row that is done.
- `awaitingMyPaw` on a `side-by-side` row when the partner has a `together` entry for it within the last 24 h
  that I have not confirmed and I have no entry of my own for it today.
- Order: due rows whose `part` is the current part, then later parts, then earlier parts, then `any`; ties by
  `createdAt`. Then `anytime` rows. Then done rows. With `showLanes` the list groups "Mine" then "Ours".
- In Low Tide: only done rows, unless `evenIfResting`.

**`completeCareItem(itemId, opts)`** = `logCare({ kind: item.kind, source: item.module, refId: item.id, tiny, minutes })`
after checks: the item is on my list (`CoveError('not-yours')`); not already at target (`'done-for-today'`).
For `side-by-side` the entry gets `together: true`; if `awaitingMyPaw` exists it also gets `confirms`, otherwise
the partner receives one nudge: "Did <title> together? Add your paw." (`kind: 'nudge'`, key
`pet-cove-kit:sbs:<entryId>`, cleared when confirmed). Without confirmation the completion simply stands; the
partner earns Warmth only by adding their paw. For `either`, two offline ticks on the same day both stand.

**`TodayList`**

- Row: icon, title (the tiny text in small type under it when set), a round tick target on the right (44 px).
  `perDay > 1` shows pips for my own count. Tapping the tick completes; long-press (or the small "tiny" chip)
  completes the tiny version. A row with `launch` shows a play glyph and navigates to
  `launch` with `item=<id>` and `from=<current path>` appended instead of ticking.
- A done row shows a filled shell, a 10-minute "Undo" text button and, for `us` rows, the small otter avatars of
  whoever did it. Nothing is drawn for a partner who has not.
- `awaitingMyPaw` rows read "<Partner> marked this. Add your paw?" with a paw button.
- Header (non-compact): "Today" and "<n> tended" once n ≥ 1. Never a fraction.
- `compact` hides the header and the anchor line; `max` truncates with a "More in Forage" row linking to `pet-goals`.
- Empty: `EmptyState` "Nothing on the list. Add one small thing, or just float." with `emptyAction`.
- Low Tide: one card, "Resting. Blanket deployed.", a `SqueezeButton` and a text button "Show my list anyway".
- Loading: rows render from the cache at once; no spinner. Errors from `completeCareItem` show a `toast`
  ("That one is already done for today.") and leave the list unchanged.

### 4.11 Rhythm score and beads

`rhythm(entries, item, day, restDays?)` is exponential smoothing over opportunities with a half-life of 13:
`α = 0.5^(1/13)` (about 0.948). Walk `d` from `start = max(creation day, day − 119)` to `day`, with `s = 0`:

1. `d` in `restDays`, or a paused day that is not a done day → skip (frozen).
2. `d` is a done day → `s = s·α + (1 − α)`.
3. Else if `d` was a *passed opportunity* → `s = s·α`.
4. Else skip. Today is never a passed opportunity.

Passed opportunity, for `d < day` not done:

| Schedule | Rule |
|---|---|
| `daily` | every such day |
| `weekdays` | the weekday is scheduled |
| `times-per-week` | applied at the Sunday of each finished week: `passes = max(0, min(times, activeDays) − doneDays)`, `s = s·α^passes` (`activeDays` = days of that week on or after `start` and not rest) |
| `every-n-days` | with `g` = days since the last done day (or since `start − n` if never done): when `g ≥ n` and `(g − n) % n === 0` |
| `anytime` | none; instead every undone non-rest day applies `s = s·0.5^(1/30)` |
| `once` | no smoothing: 1 if ever done, else 0 |

Return `round(clamp(s, 0, 1), 3)`. Reference values for tests: 14 done days in a row, daily → 0.526; 30 → 0.798;
one undone day anywhere in those 14 changes the result by less than 0.06.

Labels (`useRhythm().label`): below 0.2 "just starting", below 0.5 "finding its feet", below 0.8 "steady",
otherwise "second nature". There is no counter and no reset anywhere.

`beadsFor(item, entries, day, days, restDays)` returns `days` beads ending at `day`: `done` (any non-tiny entry
that day), `tiny` (only tiny entries), `rest` (rest or paused, not done), `open` (anything else). There is no
state for an undone scheduled day. `RhythmString` draws a cord with a full shell, a small shell, a blanket knot or
bare cord, and an accessible summary ("9 of the last 14 days, 2 resting").

`restDays` for my items comes from my `lowTide` and `rests`; the hooks build it.

**Pauses.** A pause covers `pausedFrom` up to, not including, `pausedUntil`. `saveCareItem` sets `pausedFrom` to today when
`pausedUntil` moves from absent or past to a later day, keeps it while the pause is extended, and moves a pause that is over
or ended early to `pauses` (the last 10; ones that touch become one). For an older item without `pausedFrom` nothing before
today counts as paused. The pure functions apply the item's current pause themselves and earlier ones only when they get
`ctx.paused = pausedDays(…)`, as `useRhythm` and `rhythmBeads` do. A pause therefore costs nothing.

### 4.12 Ripples (later; contract fixed now)

Three invitations a day, the same three for both partners, generated by
`generateRipples(day, raftId, installed)` from `rng(raftId + '|' + day + '|ripples')`: one template from each
lane pool (`me`, `you`, `us`), skipping templates whose `module` is not installed and the template used the
day before in that lane. Each partner completes their own copy; the `us` ripple completes for me when *I* do
my part.

A template triggers on a care kind (`trigger.care`) or a reported event (`trigger.event`, via
`noteRippleEvent`). Done ids for the day live in my private doc. Rewards, auto-granted: 5 Shells per ripple
(`key: 'pet-cove-kit:ripple:<day>:<me>:<id>'`) and 10 Shells plus 5 XP for all three (`…:trio`).

Until ripples ship: `useRipples()` returns `[]`, `noteRippleEvent` resolves `[]`, `ripplesDone` is `[]`.

### 4.13 Finish-line cheers (later; contract fixed now)

`attachCheer(itemId, text)` leaves a line (1–140 characters) on an item the owner shows me: `mine-flagged` at
`full`, or any raft-owned item we both hold. At most three of my cheers may be waiting at once; the call
resolves `false` when full or not allowed. The owner's phone never shows a waiting cheer. On the owner's next
completion of that item, step 10 of the pipeline takes the oldest waiting cheer, stamps `shownAt` and returns
it in `CareResult.cheer`; `CareToast` shows it with the sender's otter. No reward for sending. Until cheers
ship `attachCheer` resolves `false`.

### 4.14 The reconciler (`settle()`)

Idempotent, serialised, safe to call any time. Runs after `ensureCove()`, after each `logCare`, when
`useConnection().online` turns true, and at most every 30 s while a kit hook is mounted.

1. Close my Low Tide when `today > until`.
2. Settle my day marks with `p: 'pending'` (last 30 days, ascending).
3. Seal the current week's carry if missing.
4. Grant unpaid Tide Pool tiers for the current and previous week.
5. Run `settleNight` for the two most recent night docs that hold two paws and are not `paid`.
6. Call `setGrowth` when my computed tide days exceed the otter profile.
7. Make personal items that an older version shared whole private again (4.10), each in one batch with `ifRev`, so two
   phones of mine cannot both do it.

### 4.15 Undo

`undoCare(entryId)` within 10 minutes of `entry.at` (my own entries only; works after a reload and from any of
my devices):

- delete the entry; `inc` my day mark `n −1`; `inc` my warmth by `−min(g.w, current)`; `inc` week sparkle `−g.o`;
- reverse currency: `rewards.spend({ feature: 'pet-cove-kit', reason: 'pet.care.undo', shells: g.s })`, best
  effort (a `false` result is ignored). Bond XP is not reversed;
- Pearl: if this entry set a half that is still waiting (`waiting.by === me`, same day) and my day now has no
  entries, withdraw it with `db.update(… pearlWithdraw …)` and clear `p`. `pearlWithdraw` sets `waiting = null` **and
  removes `stepped[by]`**, so logging something else later that day can set the half again; when the waiting half is
  not mine from that day it changes nothing. A completed Pearl is never taken back;
- the Tide Pool level follows the day mark by itself; tier rewards already paid stay paid;
- growth is not lowered; ripples stay done; a shown cheer stays shown; a feed line stays.

Returns `false` after the window or when the entry is not found among my entries of this and last month.
The Raft Up entry (`refId: 'raft-up'`) is not undoable (`undoUntil = entry.at`).

### 4.16 Whereabouts and presence

Stored on my member doc: `where` (`home` or `voyage`, written through `setWhereabouts`) and `asleepUntil`.
`setWhereabouts({ state: 'asleep', until? })` sets `asleepUntil = until ?? now() + 8 h`;
`'resting'` and `'sheltering'` are derived and reject with `CoveError('derived-state')`.

`useWhereabouts(memberId)` returns the first that applies:

1. `voyage` while `where.until > now()`;
2. `asleep` while `asleepUntil > now()`;
3. `sheltering` (me: Sheltering on; partner: shared and current);
4. `resting` (me: Low Tide on; partner: on and visible);
5. `home`.

A partner whose Low Tide is hidden reads `home`; their otter simply looks cosy. Expiries are derived from
timestamps; no write is needed when a voyage or a night ends.

**Back with something.** `setWhereabouts` also notes a voyage in my private doc (`mine.back`). `useMyReturn()` gives that
note once `until` has passed, until the module that owns the voyage calls `clearMyReturn(until)`. Going `home` before
`until` drops it; going `home` afterwards keeps it. The partner's phone never has it.

`useCovePresence()` calls `setPresence({ cove: true })` while mounted and clears it on unmount.
`usePartnerInCove()` is `presence.online && (presence.state.cove === true || presence.at?.startsWith('pet-'))`.
No kit export or component reads `lastSeen` or shows a finer location. The kit's README asks the shell (via a
request file) to coarsen `at` to `'cove'` for every `pet-*` route.

### 4.17 `CovePeek`

Renders from the local cache with no spinner.

- **`card`** (home dashboard, full width, about 148 px tall): `FloatBackdrop` with the time of day from the
  local hour (dawn 5–7, day 8–16, dusk 17–19, night 20–4), `kelp = min(1, tidesTogether / 200)`, an `OtterPair`
  at size 72, one status line, a compact `WarmthMeter`, the Pearl half glint, and **one** contextual action,
  first match: Raft Up ("Raft up", when `inWindow` and I have not held; opens the hero) → "Add your paw" →
  the first due Today row ("Tick: <title>") → `SqueezeButton` when resting → "Open the Cove". Tapping elsewhere
  calls `onOpen` (default `nav.open('pet-cove')`).
- **`hero`** (top of the Float, up to 420 px): the same scene at size 150 with sky icons, a status line per
  otter, `WarmthMeter`, compact `TidePoolMeter`, the Pearl half line while fresh, `TodayList compact max={3}`,
  and `PawHold` when `inWindow`.

Pose by whereabouts: `home` → pose `float`; `voyage` → listed in `OtterPair`'s `away` (float ring with a flag);
`resting` → `nap-blanket`; `asleep` → `sleep-kelp`, or scene `raft-up` when tonight is `rafted`; `sheltering` →
pose `breathe`, face `calm` (a core pose; `peek` is not drawn in v1). Status lines come from `whereaboutsLine`. The whole scene has one text description
("Miso is napping under a blanket. Pip is out on a voyage, back around six.").

---

## 5. Data model

All collections are prefixed `pet-cove-kit.`. Only the kit writes them.

### 5.1 Overview

| Collection | Doc id | Shared or private | Written by | Write style |
|---|---|---|---|---|
| `care.<YYYY-MM>` | `newId()` | private at `me`, shared otherwise | the entry's author | batch `set`; `del` on undo; `reveal` on share change |
| `items` | `newId()` | private for personal items; raft-owned shared | owner; either partner for raft-owned | `set` / `merge`; `reveal` |
| `cards` | the item's id | shared; exists while the item is shown at `full` | the item's owner | `set`, `del`, with the item in one batch |
| `days` | `<LocalDay>_<memberId>` | shared | that member only | `merge` then `inc n` |
| `members` | `<memberId>` | shared | that member only | `merge`, `inc warmth`; `db.update` (compare-and-set) for `spendWarmth` |
| `mine` | `<memberId>` | **private** | that member only | `set` with `private: true` on first write, then `merge` |
| `weeks` | week key | shared | either | `set` with `ifRev: 0` to seal; `inc sparkle`; `merge paid` |
| `raft` | `pearl`, `settings` | shared | either | `pearl`: `db.update` (compare-and-set) only; `settings`: `merge` |
| `nights` | night key | shared | either, each their own `holds` key | `merge` |
| `cheers` (later) | `newId()` | shared, hidden by the kit until shown | sender; owner stamps `shownAt` | `set`, `merge` |

Ephemeral channel traffic: `pet-cove-kit.paw` — `{ t: 'hold' } | { t: 'release' } | { t: 'done' }`.
Presence state: `{ cove: true }`.

**Pearl mode contract.** The votes live in `pet-cove-kit.raft/settings.pearlVotes`; the effective mode is mirrored
into the space setting `pet.pearlSpending`, which is the only thing `pet-goods-kit` reads. Saving a vote writes the
vote first, then the mirror. Two votes cast in the same second can leave the mirror behind, so whenever the kit is
mounted and online, with `raft/settings` loaded, and the mirror differs from the effective value, it writes the
effective value again (idempotent, either phone; an unset mirror counts as `open`). Writing `pearlSpending` or
`myPearlVote` casts only my own vote, so going back to `open` takes both partners. No other module reads this kit's
collections; features use the exports.

### 5.2 Shapes

```ts
// care.<YYYY-MM>/<id>
interface CareDoc extends CareEntry {
  g: { w: number; o: number; s: number };   // warmth banked, overflow, shells actually granted (for undo)
}

// cards/<item id>
interface ItemCard { owner: MemberId; title: string; icon: string; module: ModuleId; archivedAt?: ServerTime; prevIds?: string[] }

// days/<day>_<memberId>
interface DayMark {
  by: MemberId; day: LocalDay;
  n: number;                                 // live care entries that day; tide day when >= 1; drops = min(3, n)
  first?: ServerTime;                        // time of the first entry
  p?: 'pending' | 'set' | 'completed' | 'spare';   // Pearl step for this member-day
}

// members/<memberId>
interface MemberState {
  warmth: number;
  where?: { state: 'home' } | { state: 'voyage'; until: ServerTime; label: string };
  asleepUntil?: ServerTime;
  lowTide?: { on: boolean; since: LocalDay; until?: LocalDay; visible: boolean; wish?: WishChip };
  rests?: { from: LocalDay; to: LocalDay }[];        // closed Low Tide periods, newest last, at most 12
  shelter?: { until: ServerTime; wish?: WishChip };  // only when shared
  sky?: { icon: SkyIcon; until: ServerTime };
  lastSpend?: { amount: number; reason: string; at: ServerTime };
}

// mine/<memberId>  (private)
interface MineState {
  gentle?: { day: LocalDay };
  shelter?: { until: ServerTime; wish?: WishChip };  // when not shared
  shareDefaults?: Partial<Record<ShareCategory, ShareLevel>>;
  feedOptIn?: Partial<Record<ShareCategory, boolean>>;
  feedPosts?: { day: LocalDay; n: number };
  quietCalls?: boolean; eveningHour?: number; tapToHold?: boolean;
  ripples?: { day: LocalDay; done: string[]; trio?: boolean };
  seen?: { raftNight?: LocalDay };
  back?: { until: ServerTime; label: string; link?: DeepLink };   // my latest voyage, until unpacked
}

// weeks/<weekKey>
interface WeekDoc { carried: number; sealedAt: ServerTime; sparkle: number; paid: { t1?: ServerTime; t2?: ServerTime; t3?: ServerTime } }

// raft/pearl
interface PearlDoc {
  waiting: { by: MemberId; day: LocalDay; at: ServerTime } | null;
  made: number;
  lastMadeDay?: LocalDay;
  stepped: Record<MemberId, LocalDay>;
}

// raft/settings
interface RaftSettings {
  hemisphere?: 'north' | 'south';            // default 'north'
  seasonsOn?: boolean;                       // default true
  pearlVotes?: Record<MemberId, 'open' | 'ask-first'>;   // effective 'ask-first' if any vote says so
  showColors?: Record<MemberId, boolean>;    // effective only when every member is true
}

// nights/<nightKey>
interface NightDoc { night: LocalDay; holds: Record<MemberId, { at: ServerTime; live?: boolean }>; paid?: boolean }

// cheers/<id>  (later)
interface CheerDoc { itemId: string; from: MemberId; to: MemberId; text: string; at: ServerTime; shownAt?: ServerTime }
```

### 5.3 Loading and size

`ensureCove()` loads `members`, `mine`, `raft`, `days`, `weeks`, `nights`, `items` and the current and previous
`care` month. `useCareRange` and `useRhythm` load further months on demand (rhythm looks back at most 119 days).
Expected growth: about 730 day marks and 365 night docs a year (roughly 110 bytes each), 52 week docs, and one
`care` month of a few hundred small docs. A yearly roll-up of old day marks is on the later list.

`db.inc` paths are always the plain field `n`, `warmth` or `sparkle` (never a dotted path containing a member
id, since ids may contain dots).

---

## 6. Content needed

All strings live in `content/copy.ts`; all original, gender-neutral, and free of the banned words in overview
section 7 (the test in 11.3 greps for them).

**6.1 Care kinds** (complete; label and icon used by `CareToast` and history):

| Kind | Label | Icon | Kind | Label | Icon |
|---|---|---|---|---|---|
| `goal` | a goal | 🐚 | `movement` | a splash of movement | 🌊 |
| `checkin` | a check-in | 🫧 | `sound` | a listen | 🎐 |
| `reflection` | a reflection | 📓 | `focus` | a focus spell | 🧶 |
| `gratitude` | a good tide | ✨ | `rest` | a rest | 🛌 |
| `reframe` | a pebble flipped | 🪨 | `winddown` | a wind-down | 🏮 |
| `breath` | a slow breath | 💨 | `kindness` | a kindness | 💛 |
| `grounding` | a grounding | 🌿 | `ritual` | a ritual | 🤝 |
| `release` | an unknotting | 🪢 | | | |

**6.2 `COVE_PLACES`** (complete):

| id | module | name | blurb | icon |
|---|---|---|---|---|
| `forage` | `pet-goals` | Forage | Your goals, at whatever size fits today. | 🐚 |
| `fluff-up` | `pet-checkin` | Fluff-Up | Twenty seconds to name the weather inside. | 🫧 |
| `voyages` | `pet-voyages` | Voyages | Spend Warmth, get a story and a find. | 🛶 |
| `still-water` | `pet-calm` | Still Water | Breath, grounding and quiet sound. | 💧 |
| `market` | `pet-market` | Tideline Market | A small stall that changes with the day. | 🧺 |
| `looking-pool` | `pet-wardrobe` | Looking Pool | Your otter, your otter's hat. | 🪞 |
| `holt` | `pet-holt` | The Holt | The den you are both furnishing. | 🏡 |
| `holdfasts` | `pet-holdfasts` | Holdfast Garden | Things you are growing together. | 🌱 |
| `pockets` | `pet-pockets` | Pockets and Chirps | Small things slipped to each other. | 🎁 |
| `tandem` | `pet-rituals` | Tandem | Rituals for two, live or in echo. | 🤝 |
| `reed-notes` | `pet-journal` | Reed Notes | A page that is only yours unless you say so. | 📓 |
| `kelp-loom` | `pet-loom` | Kelp Loom | Focus, and a blanket grows. | 🧶 |
| `field-notes` | `pet-almanac` | Field Notes | Everything the two of you have found. | 🧭 |

**6.3 Wish chips** (complete): `listen` "Just listen" · `cheer` "Cheer me on" · `distract` "Distract me" ·
`space` "A bit of space" · `hug-later` "A hug later" · `one-thing` "Help with one thing" · `nothing`
"Nothing needed". Each has a `partnerLine` shown to the partner, for example "They would like: a bit of space."

**6.4 `CareToast` lines.** Structure: `Record<lineKey, string[]>`, 4 variants per key, picked by a hash of the
entry id. Keys: `warmth`, `warmthRepeat`, `gentle`, `overflow`, `pearlSet`, `pearlCompleted`, `tier1..3`,
`stageUp`, `together`, `tiny`. Tone: one short sentence, a little dry, never a grade. Examples:

1. `warmth`: "+{n} Warmth. Fur officially fluffed."
2. `warmth`: "+{n} Warmth. {name} noticed."
3. `warmthRepeat`: "+1 Warmth. Still counts."
4. `gentle`: "Soft day: a little extra warmth."
5. `overflow`: "{name} is as warm as an otter gets. The extra went into the Tide Pool as sparkle."
6. `pearlSet`: "Half a Pearl is on the raft."
7. `pearlCompleted`: "The halves met. One Pearl, between you."
8. `tier1`: "The Tide Pool reached its first mark."
9. `stageUp`: "{name} is a {stage} now."
10. `tiny`: "The tiny version. Same warmth, same otter."

**6.5 Whereabouts lines.** `Record<state, string[]>`, 5 per state (25 total), filled with the otter's name and,
for voyages, the label and a rounded return time. Examples: "{name} is floating at home." · "{name} is out
past {label}, back around {time}." · "{name} is resting. Blanket deployed." · "{name} is wrapped in kelp for
the night." · "{name} is tucked in the lee today." · "{name} is home, doing important otter things."

**6.6 Raft Up and Low Tide lines.** About 20 strings. Examples: "Hold paws" · "No rush." · "Wrapped in kelp.
Sleep well." · "Paws held. Drift safely." · "You two rafted up last night. A Pearl came loose." ·
"The kelp kept you steady." (anchored) · "Resting. Blanket deployed." · "A squeeze. That is plenty for today."

**6.7 Ripple templates (later).** `RippleTemplate = { id; lane; title; module?; hint?; trigger: { care?: CareKind[]; event?: RippleEvent } }`.
Quantity: 12 `me`, 10 `you`, 8 `us`. Tone: an invitation, present tense, no numbers above three. Examples:

| id | lane | title | trigger |
|---|---|---|---|
| `me-slow-minute` | me | Take one slow minute | care: `breath`, `grounding`, `release` |
| `me-name-weather` | me | Name today's weather | care: `checkin` |
| `me-tiny-thing` | me | Do the tiny version of anything | care: any entry with `tiny` |
| `you-chirp` | you | Send a chirp across the water | event: `chirp-sent` |
| `you-pocket` | you | Slip something into their pocket | event: `pocket-gift` |
| `you-cheer` | you | Leave a cheer on something they are growing | event: `cheer-left` |
| `us-drop` | us | Add a drop to the Tide Pool | care: any entry |
| `us-paws` | us | Offer a paw tonight | care: `ritual` with `refId: 'raft-up'` |

**6.8 Cheer starters (later).** 8 one-tap suggestions for the composer in `pet-holdfasts`, for example
"Look at you go." · "Saw that. Proud." · "One more shell on the string."

---

## 7. Rewards, notifications, feed moments, stats

**Rewards** (all through `rewards.grant`, `feature: 'pet-cove-kit'`, idempotent keys; platform caps apply and the
toast shows what was actually granted):

| Moment | Shells | Pearls | Bond XP | Reason | Key suffix |
|---|---|---|---|---|---|
| Care entry (first 6 a day) | 2 | | 2 | `pet.care` | `care:<entryId>` |
| First entry of my day | | | +3 | (same grant) | |
| Spare half | 2 | | | `pet.care.spare-half` | `spare:<day>_<me>` |
| Pearl half pair | | 1 | 5, or 10 same day | `pet.pearl.pair` | `pearl:<pairKey>` |
| Raft Up hold | 3 | | | `pet.raft.kelp` | `kelp:<night>_<me>` |
| Raft Up by both | | 1 | 10 | `pet.raft.both` | `raft:<night>` |
| Tide Pool tier 1 / 2 / 3 | 10 / 20 / – | – / – / 2 | 10 / 20 / 30 | `pet.pool.t<k>` | `pool:<week>:t<k>` |
| Ripple, trio (later) | 5, +10 | | –, 5 | `pet.ripple` | `ripple:<day>:<me>:<id>` |

Warmth is not a currency: it is otter state inside this kit and is spent only on Voyages.

**Notifications** (`notify.partner`, all `kind: 'info'` unless noted; never about inactivity):

| Trigger | Title | Key |
|---|---|---|
| My step completed their waiting half | "Your half met its match" | `pearl:<pairKey>` |
| Low Tide switched on, visible | "<otter> is having a Low Tide" | `lowtide:<me>:<since>` |
| Sheltering switched on, shared | "<name> is sheltering today" | `shelter:<me>:<day>` |
| Side-by-side marked (`kind: 'nudge'`) | "Did <title> together? Add your paw." | `sbs:<entryId>` (cleared on confirm) |
| I rafted up first | "<otter> is wrapped in kelp for the night" — body "There is a paw free if you fancy it." | `raftsolo:<night>` (cleared when rafted or at night's end) |

A set Pearl half sends nothing. Low Tide ending sends nothing.

**Feed** (`activity.post`, keyed): Pearl pair ("made a Pearl together", together); Raft Up by both ("rafted up
for the night", together); Tide Pool tier; a care entry only at `full` with the category opted
in, at most 3 a day per member. Nothing at `me` or `sky`, ever. The stage line belongs to the otter kit (4.3).

**Stats.** Only couple events are recorded: `stats.record('pet-cove-kit', { result: 'done', mode: 'raft-up' | 'pearl-pair' | 'pool-tier', vs: 'partner' })`,
once, by the phone that completed the moment. No per-care stats, so no screen can compare partners on
self-care. "We" totals come from `useCoveTotals()` (tides together, Pearls from halves, nights rafted).

---

## 8. Juice and delight

- **CareToast**: slides up above the bottom safe area with a soft squash; the otter avatar does a one-frame
  fluff (`OtterAvatar` with a brief scale wobble); `floatText('+5')` rises from the tick that caused it;
  `sfx.play('pop')` for Warmth, `'coin'` when Shells landed, `'pearl'` plus `celebrate('pearls')` on a
  completed Pearl, `'levelup'` plus `celebrate('stars')` on a stage change. One sound per toast, the most
  notable. Haptic `light`, or `success` for Pearl and stage.
- **Pearl half**: a half shell tips onto the raft and rocks to rest; on completion the two halves click shut and
  a Pearl rolls out. `playOtterCall('coo')` unless `quietCalls`.
- **Tide Pool**: the water rises with a small slosh on each drop; crossing a mark rings it (`sfx.play('splash')`);
  sparkle drifts as slow glints in proportion to `sparkle`.
- **PawHold**: the pad's toes spread as the ring fills; the second paw slides in from the partner's side when
  they join; on completion both otters' heads tip together (`OtterPair` scene `raft-up`) or kelp wraps around
  one otter in three turns (`kelp-solo`). `playOtterCall('purr')`.
- **Warmth**: the otter's fur visibly lofts with the bank (three loft steps at 30 and 60); the meter is a small
  curl of steam, not a bar with a red zone.
- **Rhythm string**: new shells drop onto the cord with a tiny swing.
- **Low Tide**: the blanket unrolls over the otter; the Today list folds away like a tucked-in page.
- Every animation has a reduced-motion variant (a cross-fade) and every sound and haptic goes through `@/core/fx`.

---

## 9. Accessibility and settings

- All controls are real buttons with labels; touch targets are at least 44 px; visible focus.
- `PawHold`: keyboard hold, and the `tapToHold` setting for anyone who cannot press and hold. The ring has
  `role="progressbar"` with a spoken value; "both holding" is announced once ("<Partner> is holding too").
- `ShareDial` is a radio group; each stop has an icon and a word, never colour alone.
- `TidePoolMeter` label: "Tide Pool: past the first mark, about halfway to the second." No numbers needed.
- `RhythmString` has a text summary; bead states differ in shape, not just colour.
- `CovePeek` exposes one scene description; decorative SVG is `aria-hidden`.
- `CareToast` is a polite live region, stays 6 s, pauses on touch, and its Undo is reachable for the full
  10 minutes from the Today row.
- Text scales to 200% without clipping; rows wrap.
- Settings (`useCoveSettings`): hemisphere, seasons on or off, Pearl spending (mine and effective), feed opt-in
  per category (all off by default), show our colors (mine and effective), quiet calls, evening hour, tap to
  hold. The settings screen itself is built by `pet-cove`.
- Mutual settings are protective: either partner can switch Pearl spending to "ask first" or colours off at
  once; the open or shown state needs both.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs pet-cove-kit` is clean; every pure unit in 11.3 has tests and they pass.
2. `logCare` resolves in under 100 ms from a warm cache with the network disabled, and the entry, Warmth and
   day mark are visible immediately.
3. Warmth: a 12-minute breath on a normal day is worth 15; the fourth `breath` of the day is worth 1; a tiny
   goal is worth 5; with Low Tide on the base is 7.
4. The bank stops at 90, the overflow appears as Tide Pool sparkle and the toast says so.
5. An entry logged at `me` exists on phone A and is absent from phone B's `care` collection; `useGlints` and
   `useCareRange` on B return nothing for it.
6. An entry at `sky` gives B exactly `{ by, at }`; at `full` B sees the label.
7. `setCareShare(id, 'me')` on a shown entry removes it from phone B within about a second.
8. Two phones: A logs first care of the day → A's toast says half a Pearl is on the raft and B's `CovePeek`
   draws the half. B logs any care → B's toast shows the Pearl, A receives one inbox item, the wallet gains
   exactly 1 Pearl, and `usePearlHalf().waiting` is `null` on both.
9. A logs care offline: `pearlHalf` follows the cached prediction, the mark is `pending`, and after reconnecting
   the Pearl doc is updated once (no double step after an app restart mid-settle).
10. Two phones: both press `PawHold` together → each shows the second paw and feels the shared pulse; after
    both complete, both show the raft-up scene and the wallet gains exactly 1 Pearl for that night.
11. A holds alone: A's otter wraps in kelp and A's whereabouts read `asleep` on B's phone; after 05:00 local
    the state is `anchored`; B holding later that night (B's clock) still makes it `rafted`.
12. `spendWarmth(20)` with 15 banked resolves `false` and writes nothing; with 25 banked it resolves `true` and
    leaves 5; offline it rejects with `OfflineError`.
13. Low Tide on, hidden: B's `useLowTide(A)` reports off, B's `useWhereabouts(A)` is `home`, B gets no
    notification, and the pool's marks still scale. Visible: B sees `resting` and the wish chip.
14. `squeeze()` while resting logs one entry per day and counts for the Pearl half; outside rest it rejects.
15. A daily goal ticked through `TodayList` on the Float shows as done through `useToday()` in any other module,
    and Undo within 10 minutes restores the row, the Warmth and the Shells.
16. A `parallel` item: A's tick shows on B's row as A's small avatar; B's untouched row shows nothing on A's phone.
17. `useTides()` and every other export have no field or state that tells one partner the other has not acted
    today (checked by a type-level test listing the allowed keys).
18. `CovePeek variant="card"` renders from cache with no spinner at 360 px wide in both themes and its single
    action follows the priority in 4.17.
19. No copy string contains a banned word (automated test).
20. Set a half, undo it, log something else the same day: the half is set again (outcome `set`, not `already`).
21. A votes `ask-first` while B votes `open` in the same second: within a few seconds the space setting
    `pet.pearlSpending` reads `ask-first` on both phones.
22. A stage change produces exactly one feed line.
23. Not yet paired: logging, Warmth, tide days, a waiting half, a solo Raft Up and the Tide Pool all work.

---

## 11. Build notes

### 11.1 Size and file breakdown (target about 2,900 lines including tests)

```
src/kits/pet-cove-kit/
  index.ts              public entry: re-exports only                      40
  types.ts              every exported type (land this first)              170
  constants.ts          COVE numbers                                        50
  store.ts              collection names, ensureCove, typed doc getters    150
  care.ts               logCare, undoCare, setCareShare, hooks             330
  warmth.ts             computeWarmth, bankWarmth, spend, gentle day       110
  tides.ts              day marks, tides, growth sync                       90
  pearl.ts              pearlStep, pearlWithdraw, settlePearl              130
  pool.ts               poolState, week sealing, tier rewards              150
  raft.ts               nightKey, raftHold, raftState, raftUp, channel     170
  rest.ts               Low Tide, squeeze, Sheltering, sky                 160
  share.ts              categoryOf, defaults, shareFor                      70
  items.ts              care items CRUD, isDue, useToday, complete         300
  rhythm.ts             rhythm, beadsFor, hooks                            140
  whereabouts.ts        derive, set, lines, presence                       110
  settings.ts           useCoveSettings, COVE_PLACES                        90
  settle.ts             reconciler                                          90
  ripples.ts, cheers.ts later; inert exports in v1                          40
  content/copy.ts       all strings                                        160
  ui/CareToast.tsx 120 · ui/TodayList.tsx 190 · ui/ShareDial.tsx 80 · ui/TidePoolMeter.tsx 100
  ui/WarmthMeter.tsx 50 · ui/RhythmString.tsx 60 · ui/PawHold.tsx 170 · ui/CovePeek.tsx 190
  ui/LowTideSheet.tsx 110 (with SqueezeButton)
  dev/harness.tsx       dev-only page that mounts every component (not exported)   80
  e2e.play.mjs          two-phone run through the harness
  README.md
  *.test.ts             next to each logic file
```

Build order: `types.ts`, `constants.ts` and stub exports first (features compile against them in wave 0); then
`store`, `warmth`, `care`, `tides`, `pearl`; then `items` and `TodayList`; then `raft` and `PawHold`; then `rest`,
`share`, `whereabouts`, `CovePeek`; then `pool`.

The e2e has no route of its own: it loads `dev/harness.tsx` in the Vite dev server by dynamic import on both
pages and drives the components there (scenarios 8, 10 and 15 of the checklist at minimum).

### 11.2 v1 and later

- **v1 must-have:** care log with undo, share levels and `ShareDial`, care items with all five modes, `isDue`,
  rhythm and beads, `useToday` and `TodayList`, Warmth and `spendWarmth`, tide days and growth, Pearl half,
  Raft Up with `PawHold` and the live heartbeat, Low Tide with squeeze, whereabouts and presence, `CovePeek`,
  `CareToast`, settings, `COVE_PLACES`.
- **v1, built last (in this order):** Tide Pool with `TidePoolMeter`, Sheltering, sky. They are small and every
  export exists from the first commit so features compile. If one has to be cut, the module `README.md` says so
  and the export keeps its defined quiet behaviour (`tidePool` reports `{ drops, level: 0 }`, `reached` stays 0,
  `useSheltering` returns `null`, `useSky` returns `undefined`).
- **Later:** ripples; finish-line cheers; play warmth (+2 per rewarded moment in other domains, at most 10 a
  day; needs the platform to expose the day's reward events, otherwise dropped); carry-over tuning; yearly
  roll-up of day marks; a welcome-back "urchin feast" bonus after three or more days away; reward revocation
  on undo once the platform offers it.

### 11.3 Pure units that need unit tests

`computeWarmth` and `bankWarmth` (every row of 4.2, clamps, bad minutes); `isDue` (each schedule kind, `perDay`,
pause, archive, week boundary, `once` after its date); `rhythm` (reference values in 4.11, rest days frozen,
today never counted against, each schedule kind) and `beadsFor`; `pearlStep` (all five rows, idempotent retry,
cross-time-zone double Pearl blocked, `pearlWithdraw`); `raftHold` and `raftState` (open, solo, anchored,
rafted, late second hold, one-member raft, repeated hold); `nightKey` around 05:00; `poolState` (drop cap, tiers
at factor 1 and 0.6 and a three-day rest, `reached` never below `paid`, carry of 25% floored);
`generateRipples` (deterministic for a seed, one per lane, no repeat of yesterday, skips missing modules);
`categoryOf` and `shareFor`; whereabouts priority; a copy test that greps `content/copy.ts` for banned words.

### 11.4 Risks and platform assumptions to verify in `docs/api/*.md`

| Assumption | If it does not hold |
|---|---|
| A plain `db.batch` (no `ifRev`) is optimistic and can create private docs | Issue the writes one by one; order is entry, day mark, warmth |
| `db.inc` works on a field that `merge` just created in the same batch | `merge` the field to 0 first in a separate write |
| The SDK has an imperative accessor for the session (me, partner, space id) | Capture them in `ensureCove()` from a hook-mounted provider and reject calls made before it |
| `rewards.grant` resolves with granted amounts and is safe to call from both phones with the same key | Show nominal amounts; keep keys |
| No reward revocation exists | Undo returns Shells with `rewards.spend`; file `docs/requests/pet-cove-kit--reward-revoke.md` |
| The registry can answer "is module X installed" | `useCovePlaces` returns all places and `pet-cove` filters |
| Presence `at` is route-based and finer than "the Cove" | File `docs/requests/pet-cove-kit--presence-coarse.md`; the kit already ignores anything finer |
| The activity feed cannot remove a line | Documented in 4.9; request `activity.remove(key)` |

Other risks: two of my own devices offline at once can overshoot the bank or the drop cap (reads clamp, levels
are derived); the Pearl prediction can differ from the committed outcome in a same-second race (one correction
toast); honour-system shared docs mean a determined partner could inspect the local cache for day marks and
Low Tide state, which is why everything personal in content (entries, titles, moods, the gentle-day flag) is a
truly private document.

---

## Changes

Corrections made in review, for anyone who has already built from this file.

- 4.3 and 7: the kit no longer posts a stage feed line; `pet-otter-kit` posts the only one.
- 3.6 and 5.1: one Pearl mode contract. Goods reads only the space setting `pet.pearlSpending`; this kit mirrors the votes into it (`settings.ts` does) and also repairs the mirror when it differs (**new**). A missing vote counts as `open`.
- 4.15: `pearlWithdraw` also clears `stepped[by]` (already so in `pearlMath.ts`).
- 4.17: a sheltering otter uses pose `breathe`; `peek` is a later pose that renders as a plain float.
- 3.7: the example passes the calm kit's `minutes` instead of rounding down again, and logs nothing when the exercise did not count.
- Section 10: items 20 to 22 are new; the old item 20 is now 23.
- 4.1, 4.9: `logCare({ share })` with an item's `refId` may ask for less than the item gives; before, the wish was ignored.
- 4.10, 4.14, 5: personal items are always private; `cards` is new and is all a partner's phone gets of a shown one.
- 4.11: a pause has a first day (`pausedFrom`, `pauses`); before, it froze everything back to the beginning.
- 3.4, 4.16: `useMyReturn`, `clearMyReturn` and `ShareDial`'s `hideUsual` are new.
