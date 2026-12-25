# Together (`us-`) — domain overview

Everyday couple life and connection rituals for the two people on a Raft.
This file is the map for every `us-` spec writer and builder. `docs/BRIEF.md` is binding and wins on any conflict.
Platform names used below (`MemberId`, `LocalDay`, `BlobId`, `@/core/*`) are placeholders until `docs/PLATFORM.md`
lands; keep the shapes, rename to match.

Research behind this plan: `docs/research/us--couples-apps.md`, `us--shared-productivity.md`,
`us--relationship-science.md`.

---

## 1. Vision

Together is the part of Otter Half a couple opens ten times a day for thirty seconds: to send a ripple, tick the
oat milk, peek at a sealed answer, pin a doodle. The Cove is the world, Play is the fun, Adventure is the saga;
Together is **ordinary life made a little warmer**, and it is the reason both partners keep the app on their home
screen for years.

Seven design rules every `us-` module follows:

1. **Gifts, not debts.** Everything a partner does shows up for the other as something left for them ("Sam left
   you a bottle"), never as something they owe ("Sam is waiting"). No "you haven't…" copy anywhere.
2. **Sealed, never hostage.** Answer-then-reveal is the domain's signature mechanic, and it always has an author
   override ("send mine now") and a time-out into a letter. An absent partner never locks anything.
3. **One object travels.** An idea becomes a plan, the plan becomes a day, the day becomes a memory, without
   retyping. Modules hand objects to each other through one small contract (`UsRef` + handoffs + keepsakes).
4. **Surplus, not scores.** Counts are cumulative and only go up ("212 questions answered together"). No streaks
   that break, no per-person tallies, no relationship score, no chart of one partner against the other.
5. **Deliberate presence.** A partner appears through things they chose to send. No location, battery, sleep,
   "last seen" timestamps or activity telemetry.
6. **Tools are plain, rituals are poetic.** Utilities carry plain names (Chat, Lists, Calendar, Chores, Tab) and
   fast, boring-reliable UX. Rituals carry ocean names (Tide Question, Bottle Notes, Sea-Glass Jar).
7. **Works alone.** Every module has something worth doing with the partner away, and most solo actions are
   "preparing a gift": writing, pre-swiping, pinning, planning.

What we deliberately beat the category on: nothing is paywalled or advertised, content renews itself (the couple
writes for each other, old answers resurface as "still true?"), the utilities and the rituals share one private
place, and the whole thing feeds one economy (Shells, Pearls, Bond) instead of a separate pet-feeding loop.

---

## 2. Lineup

22 modules: 4 kits and 18 features. Every feature maps to one scope bullet; nothing is XL. The four kits exist
because each of the four big shared concerns (cross-module links, planning math, sealed content, prompt content)
would otherwise push several features over the L ceiling or make them touch each other's files.

| id | Title | Kind | Pitch | Size | Pri | Deps |
|---|---|---|---|---|---|---|
| `us-common-kit` | Together Common | kit | Refs and handoffs, keepsakes, key dates, threads, reactions, thanks, sky, waves, moments table, stickers | L | 1 | — |
| `us-plan-kit` | Plan Kit | kit | Quick-add parser, repeat engine, position keys, name ids, soft delete, money math, add bar and repeat picker | M | 1 | — |
| `us-seal-kit` | Seal Kit | kit | Sealed pairs, envelopes, blind match, swipe stack, reveal visuals, response tray, talk-later list | M | 1 | `us-common-kit` |
| `us-prompt-kit` | Prompt Kit | kit | Prompt schema and packs, depth ladder, joint topic switches, dealer with no-repeat memory, couple-written prompts | L | 1 | — |
| `us-chat` | Chat | feature | Private two-person messenger with replies, reactions, photos, stickers, quick taps and Ear Mode | L | 1 | `us-common-kit` |
| `us-ripples` | Ripples & Skies | feature | One-tap bids with one-tap answers, share-a-win, synced Squeeze, and a mood sky with "what would help" | L | 1 | `us-common-kit` |
| `us-tide-question` | Tide Question | feature | One sealed question a day; two clamshells open together; never expires, never blocks | L | 1 | `us-common-kit`, `us-seal-kit`, `us-prompt-kit` |
| `us-lists` | Lists | feature | Groceries, to-dos, checklists and packing with instant sync, Dibs and a live shopping run | L | 1 | `us-common-kit`, `us-plan-kit` |
| `us-calendar` | Calendar | feature | Mine / yours / ours calendar with event threads, Someday tray, Countdown Shelf and surprise events | L | 1 | `us-common-kit`, `us-plan-kit`, `us-seal-kit` |
| `us-bottles` | Bottle Notes | feature | Love notes that open now, on a date, or "open when…", plus a yearly time capsule | L | 1 | `us-common-kit`, `us-seal-kit` |
| `us-memories` | Driftwood (Memories) | feature | Self-filling timeline and scrapbook: photos, firsts, laughs, on-this-day, monthly recap | L | 1 | `us-common-kit`, `us-seal-kit`, `us-prompt-kit` |
| `us-jar` | Sea-Glass Jar | feature | Specific thank-yous dropped in a jar that tips out weekly and grows into a mosaic | M | 1 | `us-common-kit` |
| `us-board` | Drift Board | feature | Shared pinboard of doodles, sticky notes and photos, with live co-drawing | L | 1 | `us-common-kit` |
| `us-almanac` | Us (the Almanac) | feature | The Us page: days together, milestones, key dates, our numbers, our places | M | 1 | `us-common-kit` |
| `us-decks` | Lantern Decks | feature | Unscored conversation decks dealt as a short arc; one phone or two | M | 2 | `us-common-kit`, `us-seal-kit`, `us-prompt-kit` |
| `us-dates` | Date Deck & Uncharted | feature | Double-blind date matching, a jar to draw from, a passport of firsts | L | 2 | `us-common-kit`, `us-seal-kit` |
| `us-picks` | Fair Pick | feature | Decide anything fairly: swipe to match, strike-out, rank overlap, or let the tide decide | M | 2 | `us-common-kit`, `us-seal-kit` |
| `us-wishes` | Wishes | feature | Shared Someday list, each partner's wishlist and cheat sheet, and a truly secret gift stash | L | 2 | `us-common-kit`, `us-seal-kit`, `us-plan-kit` |
| `us-raft-check` | Raft Check | feature | The weekly check-in in three lengths: warmth first, logistics second, one ask last | L | 2 | `us-common-kit`, `us-seal-kit`, `us-prompt-kit` |
| `us-shelf` | The Shelf | feature | Watch / read / listen queue with blind "tonight?" matching and rate-then-reveal | M | 2 | `us-common-kit`, `us-seal-kit`, `us-plan-kit` |
| `us-chores` | Shipshape | feature | Freshness-based routines by area, effort tiers, pause, thanks instead of tallies | M | 3 | `us-common-kit`, `us-plan-kit` |
| `us-tab` | The Tab | feature | Opt-in two-person ledger with one headline number, "my treat", and playful IOU slips | M | 3 | `us-common-kit`, `us-plan-kit` |

Two-player model at a glance:

| Feature | Model | When the partner is away |
|---|---|---|
| `us-chat` | Shared thread; realtime typing when both online | Messages queue and sync; search, star, draft |
| `us-ripples` | Async bid and answer; realtime Squeeze when both hold | Ripples wait as gifts; Squeeze leaves a paw print; own otter reacts at once |
| `us-tide-question` | Sealed pair, async | Answer now; "send mine now"; tray never expires; write questions for later |
| `us-lists` | Shared state; realtime shopping run | Full offline editing; staples; private lists |
| `us-calendar` | Shared state | Plan, queue Someday ideas, prepare surprises |
| `us-bottles` | One writes, one opens; capsule is a sealed pair | Writing for later is the feature |
| `us-memories` | Shared scrapbook; sealed "my side" pairs | Add, annotate, browse, build pages |
| `us-jar` | Async give; jar day opened together or alone | Drop notes now; they find them later |
| `us-board` | Shared canvas; realtime co-draw | Leave doodles and notes; daily doodle prompt solo |
| `us-almanac` | Shared page | Fully usable solo |
| `us-decks` | One phone in the room, or two phones live, or async | Scout mode: heart cards, write your own, answer ahead |
| `us-dates` | Double-blind swipe; shared plan | Pre-swipe; scout a shortlist; add own ideas |
| `us-picks` | Blind match or async turns | Your half is done; it resolves when they swipe |
| `us-wishes` | Shared list, personal lists, private stash | Fully async by nature |
| `us-raft-check` | One phone passed, two phones live, or async halves | Do your half; after 72 h it becomes a letter they can open any time |
| `us-shelf` | Shared queue; blind match; synced "press play" | Add, rate, read ahead with spoiler-safe notes |
| `us-chores` | Shared state; Dibs | Solo by nature |
| `us-tab` | Shared ledger | Offline entry; nothing waits on the partner |

---

## 3. Shared concepts and who owns them

| Concept | What it is | Owner |
|---|---|---|
| `Who` | Ownership stored as `MemberId \| 'both'`, rendered as mine / yours / ours in partner colours | `us-common-kit` |
| Together profile | Together-since day, apart mode, each partner's place and time zone, jar day, week start, currency | `us-common-kit` |
| Key dates | Anniversaries, birthdays, countdowns, visits. Calendar edits them, the Almanac and Wishes read them | `us-common-kit` |
| `UsRef` and handoffs | A pointer to any Together object, and "create this over there" via a private draft plus a deep link | `us-common-kit` |
| Keepsakes | The memory stream. Any module calls `keep()`; Driftwood renders it; the Almanac counts it | `us-common-kit` |
| Threads, reactions | "Talk where the thing is": a comment sheet and emoji row attachable to any `UsRef` | `us-common-kit` |
| Thanks and care currents | Thank-you notes and one-tap "I saw that" stamps, optionally tagged with one of ten care currents | `us-common-kit` (data), `us-jar` (home) |
| Sky | A partner's current, deliberate, expiring mood signal with an optional "what would help" tag | `us-common-kit` (data and badge), `us-ripples` (editor) |
| Waves | The only nudge in the domain: partner-sent, warm presets, three a day, never deficit-framed | `us-common-kit` |
| Moments table | One table mapping Together events to Shells, Pearls, Bond XP, feed lines and stats | `us-common-kit` |
| Quick add, repeats | One grammar and one recurrence engine for lists, calendar, chores and bills | `us-plan-kit` |
| Position keys, name ids, soft delete | Conflict-safe ordering, converging duplicate adds, 30-day "recently removed" | `us-plan-kit` |
| Sealed pair | Two answers that open together, with author override | `us-seal-kit` |
| Envelope | One author, one reader, an opening rule (now, date, reader's choice, after an event) | `us-seal-kit` |
| Blind match | Private yes / no per option; only mutual yeses are ever shown | `us-seal-kit` |
| Response tray | Ask-more chips plus understand / validate / care replies, instead of a lone heart | `us-seal-kit` |
| Talk-later list | "Save for in person" and "save for Raft Check" from anywhere | `us-seal-kit` |
| Prompts and packs | Tagged, freshly written question content with depth tiers and answer forms | `us-prompt-kit` |
| Depth dial, topic switches | Effective depth is the lower of two dials; sensitive topics need both switches; private mutes | `us-prompt-kit` |
| Dealer | Picks prompts with a 400-day no-repeat memory, session arcs, swap-not-skip, echoes, custom prompts | `us-prompt-kit` |

Data rules shared by every `us-` module (from the brief and the productivity research):

- One small document per row; ids are time-sortable and client-generated, except name-derived ids where
  duplicates should converge (grocery items) and cycle-derived ids where completion must be idempotent (routines).
- After creation, edits are field patches (`merge`), counters use atomic increment, exclusive actions (Dibs,
  taking a turn, granting a one-off reward) use compare-and-set.
- Ordering is a position-key string per row. Deletes are soft (`deletedAt`) with a 30-day drawer.
- Never store `'mine'` / `'yours'`; store `Who`.
- Offline: never disable input. Unsynced rows show the small "will sync" wave icon; one quiet banner, no modal.
- Time-based behaviour (scheduled notes, reminders, "their morning" delivery, expiry) is evaluated on the client
  against **server time** when a phone is open. There is no server cron; until web push exists, a reminder is an
  inbox item that materialises on next open.

### Two strengths of "sealed"

The platform's private documents are revealed by their author. That means a strictly private answer cannot open
while its author's phone is off, which would break rule 2. The Seal Kit therefore offers two strengths behind
one API:

- **Courtesy seal** (default for pairs, timed notes, open-when letters, blind votes, dials): the document is
  shared but carries `sealed: true`; the kit refuses to hand its body to UI until the rule is met. It opens
  correctly even if the author is offline for a week. It is a courtesy lock, not a security boundary.
- **Strict seal** (drafts, secret gift ideas, surprise-event details, private topic mutes, private lists): a
  real private document. It only ever opens by an explicit action of its author.

If `PLATFORM.md` turns out to support conditional reveal on the server ("reveal at time T", "reveal when
document X exists"), the kit switches courtesy seals to strict ones without any feature changing.

---

## 4. Kit APIs

Signatures are a sketch for spec writers; each kit's own spec finalises them. Each kit commits its `index.ts`
type surface first so features can compile against it while the implementation is still being written.

### 4.1 `us-common-kit` — `src/kits/us-common-kit/`

Collections: `us-common-kit.profile`, `.dates`, `.keepsakes`, `.comments`, `.reactions`, `.thanks`, `.sky`,
`.waves`, `.handoffs` (private to author).

```ts
// ── ownership ────────────────────────────────────────────────────────────────
export type Who = MemberId | 'both';
export function whoLabel(who: Who, me: MemberId): 'mine' | 'yours' | 'ours';
export function whoColor(who: Who): string;                    // partner colour, or the blended "ours" colour
export function WhoChips(p: { value: Who; onChange(v: Who): void; allowBoth?: boolean }): JSX.Element;
export function WhoDot(p: { who: Who; size?: number }): JSX.Element;

// ── Together profile (single shared doc) ─────────────────────────────────────
export interface TogetherProfile {
  togetherSince?: LocalDay;
  apartMode: boolean;                                          // "we're apart right now", either can flip
  places: Record<MemberId, { label?: string; tz: string }>;    // typed by hand; tz from the device, never GPS
  weekStartsOn: 0 | 1;
  jarDay: 0 | 1 | 2 | 3 | 4 | 5 | 6;                           // weekly day for the jar and Raft Check
  currency: string;                                            // ISO code, display only
}
export function useTogetherProfile(): [TogetherProfile, (patch: Partial<TogetherProfile>) => void];

// ── key dates ────────────────────────────────────────────────────────────────
export type KeyDateKind = 'anniversary' | 'birthday' | 'countdown' | 'visit' | 'custom';
export interface KeyDate {
  id: string; kind: KeyDateKind; title: string; day: LocalDay; yearly: boolean;
  who: Who; emoji?: string; from?: UsRef; createdBy: MemberId; deletedAt?: number;
}
export function useKeyDates(): KeyDate[];
export function saveKeyDate(d: Omit<KeyDate, 'id' | 'createdBy'> & { id?: string }): Promise<string>;
export function removeKeyDate(id: string): Promise<void>;
export function nextOccurrence(d: KeyDate, today: LocalDay): { day: LocalDay; inDays: number; turning?: number };
export function daysTogether(since: LocalDay, today: LocalDay): number;
export interface Milestone { id: string; day: LocalDay; label: string; kind: 'days' | 'months' | 'years' | 'fun' }
export function milestones(since: LocalDay, from: LocalDay, to: LocalDay): Milestone[];  // 100s of days, halves, years

// ── refs and handoffs ────────────────────────────────────────────────────────
export type UsModuleId = 'us-chat' | 'us-lists' | 'us-calendar' | /* … every us- feature id */ string;
export interface UsRef { module: UsModuleId; kind: string; id: string; title: string; emoji?: string }
export function refKey(ref: UsRef): string;                    // stable string for ids and lookups
export function openRef(ref: UsRef): void;                     // deep link to the object
export function RefChip(p: { target: UsRef }): JSX.Element;    // tappable pill used in chat, threads, memories

export type Handoff =
  | { to: 'us-calendar'; action: 'new-event'; draft: { title: string; day?: LocalDay; minutes?: number; kind?: string; from?: UsRef } }
  | { to: 'us-lists'; action: 'add-items'; draft: { listKind?: 'groceries' | 'todo' | 'packing'; items: string[]; from?: UsRef } }
  | { to: 'us-memories'; action: 'new-memory'; draft: { title: string; day: LocalDay; photos?: BlobId[]; from?: UsRef } }
  | { to: 'us-picks'; action: 'new-pick'; draft: { question: string; options: string[]; from?: UsRef } }
  | { to: 'us-chat'; action: 'compose'; draft: { text?: string; share?: UsRef } }
  | { to: 'us-bottles'; action: 'new-note'; draft: { text?: string; label?: string; from?: UsRef } };
export function canHandoff(to: UsModuleId): boolean;           // false until that module ships: hide the button
export function handoff(h: Handoff): void;                     // writes a private draft doc, then navigates
export function useHandoff<A extends Handoff['action']>(action: A):
  { draft: Extract<Handoff, { action: A }>['draft']; done(): void } | null;   // called by the receiving feature

// ── keepsakes (the memory stream) ────────────────────────────────────────────
export type KeepsakeKind = 'memory' | 'date' | 'first' | 'laugh' | 'win' | 'letter' | 'answer'
  | 'doodle' | 'milestone' | 'gift' | 'capsule' | 'dream' | 'trip';
export interface Keepsake {
  id: string; day: LocalDay; at: number; kind: KeepsakeKind; title: string; body?: string;
  photos?: BlobId[]; by: Who; source: UsRef; sides?: Partial<Record<MemberId, string>>;   // one line each
  hidden?: boolean; deletedAt?: number;
}
export function keep(k: Omit<Keepsake, 'id' | 'at'>): Promise<void>;   // idempotent: id derives from source
export function unkeep(source: UsRef): Promise<void>;
export function useKeepsakes(q?: { kinds?: KeepsakeKind[]; from?: LocalDay; to?: LocalDay; limit?: number }): Keepsake[];
export function onThisDay(all: Keepsake[], today: LocalDay): Keepsake[];
// Rule enforced inside keep(): never accept Swim/Dive answers, Raft Check content, or anything flagged heavy.

// ── talk where the thing is ──────────────────────────────────────────────────
export function ThreadButton(p: { target: UsRef; compact?: boolean }): JSX.Element;   // bubble with count
export function ThreadSheet(p: { target: UsRef; open: boolean; onClose(): void }): JSX.Element;
export function useThreadCount(target: UsRef): number;
export function ReactionRow(p: { target: UsRef; palette?: string[] }): JSX.Element;   // one doc per member per target

// ── thanks and care currents ─────────────────────────────────────────────────
export type CareCurrent = 'noticed' | 'told' | 'held' | 'carried' | 'chosen'
  | 'surprised' | 'cheered' | 'played-with' | 'steadied' | 'given-room';
export const CARE_CURRENTS: Record<CareCurrent, { label: string; feeling: string; emoji: string }>;
export interface Thanks {
  id: string; from: MemberId; to: MemberId; at: number; kind: 'note' | 'stamp';
  text?: string; parts?: { did?: string; says?: string; meant?: string };
  current?: CareCurrent; about?: UsRef; holdForJarDay?: boolean; openedAt?: number;
}
export function giveThanks(t: Omit<Thanks, 'id' | 'from' | 'at'>): Promise<void>;
export function useThanks(q?: { to?: MemberId; since?: number; kind?: Thanks['kind'] }): Thanks[];
export function ThanksStamp(p: { about: UsRef; to: MemberId }): JSX.Element;          // one-tap "I saw that"

// ── sky (deliberate, expiring mood signal) ───────────────────────────────────
export type SkyKind = 'sunny' | 'breezy' | 'cloudy' | 'foggy' | 'drizzly' | 'stormy' | 'starry' | 'glowing';
export type HelpTag = 'company' | 'space' | 'distraction' | 'listening-ear' | 'snack' | 'hug' | 'cheering';
export interface Sky { by: MemberId; kind: SkyKind; help?: HelpTag; note?: string;
  away?: { label: string; backAt?: number };                   // "Open Water": proud solo time
  setAt: number; expiresAt: number }                           // overwritten, never logged
export function useSky(member: MemberId): Sky | null;          // null once expired
export function setSky(s: Omit<Sky, 'by' | 'setAt' | 'expiresAt'>): Promise<void>;
export function clearSky(): Promise<void>;
export function SkyBadge(p: { member: MemberId; size?: 'sm' | 'md' }): JSX.Element;

// ── waves (the only nudge) ───────────────────────────────────────────────────
export type WavePreset = 'wave' | 'splash' | 'paw-tap' | 'left-you-something';
export function sendWave(preset: WavePreset, about?: UsRef): Promise<'sent' | 'cap-reached' | 'held-for-quiet-hours'>;
export function useWavesLeftToday(): number;                    // 3 per person per local day, domain-wide

// ── moments: the one place Together talks to rewards, feed and stats ─────────
export type UsMomentKind = 'question.answered' | 'question.pair' | 'ripple.sent' | 'squeeze.together'
  | 'bottle.sent' | 'bottle.opened' | 'jar.note' | 'jar.opened-together' | 'date.done' | 'pick.decided'
  | 'list.run-landed' | 'routine.done' | 'raft-check.together' | 'milestone.reached' | /* … */ string;
export function moment(kind: UsMomentKind, opts?: { about?: UsRef; text?: string; quiet?: boolean }): void;

// ── two skies (apart mode) ───────────────────────────────────────────────────
export function TwoSkies(p: { compact?: boolean }): JSX.Element;   // both local times and day/night skies
export function timeForBoth(at: number): { mine: string; theirs: string; sameDay: boolean };

// ── art ──────────────────────────────────────────────────────────────────────
export const STICKERS: { id: string; label: string }[];           // ~32 original SVG stickers
export function Sticker(p: { id: string; size?: number }): JSX.Element;
export function SyncWave(p: { pending: boolean }): JSX.Element;    // the "will sync" row icon
```

### 4.2 `us-plan-kit` — `src/kits/us-plan-kit/`

Pure logic plus two components. No collections of its own. Heavily unit-tested.

```ts
// ── quick add ("otter-speak") ────────────────────────────────────────────────
export interface QuickAddToken { kind: 'qty' | 'day' | 'time' | 'repeat' | 'who' | 'list' | 'note'; start: number; end: number; text: string }
export interface QuickAddResult {
  title: string; qty?: number; unit?: string; day?: LocalDay; time?: string;   // 'HH:mm'
  repeat?: RepeatRule; who?: Who; listHint?: string; note?: string; tokens: QuickAddToken[];
}
export interface QuickAddContext { today: LocalDay; me: MemberId; partner: MemberId; mode: 'item' | 'todo' | 'event'; weekStartsOn: 0 | 1 }
export function parseQuickAdd(input: string, ctx: QuickAddContext): QuickAddResult;
export function splitQuickAdd(input: string): string[];          // commas, newlines, pasted blocks
export function QuickAddBar(p: {
  mode: QuickAddContext['mode']; placeholder?: string; stayOpen?: boolean;
  suggest?(prefix: string): { label: string; hint?: string }[];
  onAdd(results: QuickAddResult[]): void;
}): JSX.Element;                                                 // sticky, thumb-zone, live tappable chips

// ── repeats ──────────────────────────────────────────────────────────────────
export type RepeatRule =
  | { mode: 'schedule'; every: number; unit: 'day' | 'week' | 'month' | 'year'; weekdays?: number[];
      monthDay?: number | 'last'; anchor: LocalDay; until?: LocalDay }
  | { mode: 'after-done'; every: number; unit: 'day' | 'week' | 'month' };
export function nextOccurrence(rule: RepeatRule, after: LocalDay, lastDone?: LocalDay): LocalDay;   // never yields a second overdue
export function occurrencesBetween(rule: RepeatRule, from: LocalDay, to: LocalDay, cap?: number): LocalDay[];
export function cycleKey(rule: RepeatRule, day: LocalDay): string;    // stable per cycle → idempotent completion ids
export function describeRepeat(rule: RepeatRule): string;            // "every 2 weeks on Thu", "14 days after done"
export function RepeatPicker(p: { value?: RepeatRule; onChange(r?: RepeatRule): void; allowAfterDone?: boolean }): JSX.Element;
export function freshness(lastDone: LocalDay | null, intervalDays: number, today: LocalDay, pausedDays?: number): number; // 0 fresh … 1 due … >1

// ── local days (only what @/core does not already provide) ───────────────────
export function addDays(d: LocalDay, n: number): LocalDay;
export function diffDays(a: LocalDay, b: LocalDay): number;
export function startOfWeek(d: LocalDay, weekStartsOn: 0 | 1): LocalDay;
export function clampMonthDay(year: number, month: number, day: number | 'last'): LocalDay;   // 31st → last day

// ── ordering, ids, deletes, text conflicts ───────────────────────────────────
export function keyBetween(a: string | null, b: string | null): string;
export function keysBetween(a: string | null, b: string | null, n: number): string[];
export function normalizeName(s: string): string;                    // case, accents, plurals, spacing
export function nameId(scope: string, name: string): string;         // deterministic doc id → twin adds converge
export function softDelete(collection: string, id: string): Promise<void>;
export function restore(collection: string, id: string): Promise<void>;
export function useRecentlyRemoved<T>(collection: string): T[];      // 30-day drawer
export function patchKeepingPrev<T>(collection: string, id: string, field: keyof T, value: string): Promise<void>; // keeps loser in prev

// ── money (integer minor units, never floats) ────────────────────────────────
export type SplitMode = 'even' | 'usual' | 'all-payer' | 'all-other' | 'exact' | 'treat';
export function splitShares(amount: number, mode: SplitMode, opts?: { usualPayerPct?: number; otherExact?: number }):
  { payer: number; other: number };                                  // payer absorbs the odd unit
export function balanceOf(entries: { paidBy: MemberId; otherShare: number; kind: 'expense' | 'payment' | 'even-out' }[], me: MemberId): number;
export function formatMoney(minor: number, currency: string): string;
```

### 4.3 `us-seal-kit` — `src/kits/us-seal-kit/`

Collections: `us-seal-kit.talkLater`. Sealed content itself lives in the calling feature's collections.

```ts
export type SealStrength = 'courtesy' | 'strict';
export type RevealRule =
  | { type: 'both-in' }                               // pair: opens when both parts are sealed
  | { type: 'at'; when: number }                      // server time
  | { type: 'on-day'; day: LocalDay }                 // the reader's local day
  | { type: 'reader-choice'; label: string }          // "open when you can't sleep"
  | { type: 'after'; ref: UsRef }                     // after a linked thing is marked done
  | { type: 'author' };                               // only the author can unseal (strict)

// ── sealed pair (two answers, one reveal) ────────────────────────────────────
export interface PairState<T> {
  status: 'empty' | 'mine-only' | 'theirs-only' | 'both' | 'revealed';
  mine?: { body: T; sealedAt: number; teaser?: string };
  theirs?: { exists: true; teaser?: string; body?: T; releasedEarly?: boolean };   // body only once revealed
  revealedAt?: number;
}
export function useSealedPair<T>(collection: string, pairId: string, opts?: { rule?: RevealRule; lapseHours?: number }): {
  state: PairState<T>;
  saveDraft(body: T): void;                           // strict private doc, device-synced
  seal(body: T, o?: { teaser?: string }): Promise<void>;
  editBeforeReveal(body: T): Promise<void>;
  unsend(): Promise<void>;
  sendMineNow(): Promise<void>;                       // author override: partner can read at once
  markSeen(): void;
};
export function SealedPairView<T>(p: {
  state: PairState<T>; renderBody(body: T, by: MemberId): React.ReactNode;
  onRevealed?(): void; labels?: { waiting?: string; sendNow?: string };
}): JSX.Element;                                      // two clamshells; open together with sound and haptics

// ── envelope (one author → one reader) ───────────────────────────────────────
export interface Envelope<T> {
  id: string; from: MemberId; to: MemberId; label: string; rule: RevealRule;
  body?: T;                                           // undefined until openable and opened
  createdAt: number; openedAt?: number; tellSender: boolean;
}
export function useEnvelopes<T>(collection: string, q?: { box: 'inbox' | 'sent' | 'opened' }): Envelope<T>[];
export function sealEnvelope<T>(collection: string, e: { to: MemberId; label: string; rule: RevealRule; body: T; strength?: SealStrength }): Promise<string>;
export function canOpen(e: Envelope<unknown>, now: number, today: LocalDay): boolean;
export function openEnvelope(collection: string, id: string, o?: { tellSender?: boolean }): Promise<void>;
export function EnvelopeCard(p: { envelope: Envelope<unknown>; look: 'bottle' | 'letter' | 'capsule'; onOpen(): void }): JSX.Element;

// ── blind match (only mutual yeses are ever shown) ───────────────────────────
export type Vote = 'yes' | 'no' | 'later';
export function useBlindMatch(collection: string, deckId: string, optionIds: string[]): {
  vote(optionId: string, v: Vote): void;
  myVotes: Record<string, Vote>;
  matches: string[];                                  // mutual yes, newest first
  mineLeft: number;                                   // never exposes the partner's count or their noes
};
export function SwipeStack<T>(p: {
  cards: T[]; keyOf(c: T): string; renderCard(c: T): React.ReactNode;
  onVote(c: T, v: Vote): void; onEmpty?(): void;
}): JSX.Element;                                      // drag or buttons; reduced-motion and screen-reader safe
export function overlapRank(a: string[], b: string[]): { id: string; score: number }[];   // best mutual from two private rankings

// ── responses and talk-later ─────────────────────────────────────────────────
export function ResponseTray(p: { target: UsRef; askMore?: string[]; quiet?: boolean }): JSX.Element;
//   ask-more chips first, then "I get it" / "that makes sense" / "I'm with you"; posts into the target's thread
export function SaveForLaterButton(p: { target: UsRef; text: string }): JSX.Element;
export function saveForLater(target: UsRef, text: string, where: 'in-person' | 'raft-check'): Promise<void>;
export function useTalkLater(where?: 'in-person' | 'raft-check'): { id: string; target: UsRef; text: string; by: MemberId; doneAt?: number }[];
```

### 4.4 `us-prompt-kit` — `src/kits/us-prompt-kit/`

Collections: `us-prompt-kit.dials`, `.switches`, `.mutes` (strict private), `.seen`, `.custom`, `.retired`.
Content ships as bundled data files, every line freshly written.

```ts
export type Depth = 1 | 2 | 3 | 4;                      // Splash, Wade, Swim, Dive
export type AnswerForm = 'text' | 'pick-one' | 'pick-many' | 'this-or-that' | 'slider' | 'emoji' | 'finish' | 'photo';
export type TopicTag = 'family' | 'money' | 'kids' | 'faith' | 'health' | 'intimacy' | 'work' | 'future' | 'home';
export type PackKind = 'daily' | 'deck' | 'check-in' | 'memory';
export interface Prompt {
  id: string; text: string; why?: string; depth: Depth; form: AnswerForm;
  options?: string[]; slider?: { left: string; right: string };
  topics: TopicTag[]; pack: string; secs: number;
  apartOk: boolean; sameRoomOk: boolean; askMore: string[];      // 2–3 follow-up chips for the reader
  guessable?: boolean;                                           // partner may predict the answer first
  echoable?: boolean;                                            // may resurface as "still true?" (never depth ≥ 3)
}
export interface Pack { id: string; kind: PackKind; title: string; blurb: string; emoji: string; depths: [Depth, Depth]; count: number; needs?: TopicTag }
export function listPacks(kind?: PackKind): Pack[];
export function getPrompt(id: string): Prompt | undefined;

// ── consent ──────────────────────────────────────────────────────────────────
export function useDepthDial(): { mine: Depth; setMine(d: Depth): void; effective: Depth };   // lower of the two; never says whose
export function useTopicSwitches(): {
  isOn(tag: TopicTag): boolean;                       // true only when both switched it on
  mine(tag: TopicTag): boolean; setMine(tag: TopicTag, on: boolean): void;
  muteQuietly(tag: TopicTag, on: boolean): void;      // strict private; never announced
};
export function DepthDial(p: { compact?: boolean }): JSX.Element;

// ── dealing ──────────────────────────────────────────────────────────────────
export interface DealOptions { packs?: string[]; kind?: PackKind; maxDepth: Depth; apart?: boolean; forms?: AnswerForm[]; seed: string }
export function dealOne(opts: DealOptions): Prompt;                               // respects seen log, switches, my mutes
export function dealSession(opts: DealOptions & { minutes: 5 | 10 | 15 | 25 }): Prompt[];   // warm-up → deeper → surfacing
export function swap(current: Prompt, opts: DealOptions): Prompt;                 // swap, don't skip; no record of who
export function allowedForMe(p: Prompt): boolean;                                 // my private mutes; caller swaps silently if false
export function markSeen(promptId: string, scope: string): void;                  // 400-day no-repeat window per Raft
export function retire(promptId: string): void;                                   // "not for us", unattributed

// ── couple-written and echoes ────────────────────────────────────────────────
export interface CustomPrompt { id: string; text: string; by: MemberId; for: Who; depth: Depth; usedAt?: number }
export function useCustomPrompts(): { all: CustomPrompt[]; add(text: string, o: { for: Who; depth: Depth }): Promise<void>; remove(id: string): Promise<void> };
export function pickEcho<T extends { promptId: string; day: LocalDay }>(answered: T[], today: LocalDay, seed: string): T | null;

// ── components ───────────────────────────────────────────────────────────────
export function PromptCard(p: { prompt: Prompt | CustomPrompt; showWhy?: boolean; onSwap?(): void }): JSX.Element;
export function AnswerInput(p: { prompt: Prompt; value: unknown; onChange(v: unknown): void }): JSX.Element;
export function AnswerView(p: { prompt: Prompt; value: unknown; by: MemberId }): JSX.Element;
```

Content volumes for v1: 420 daily prompts (about 55% Splash, 35% Wade, 10% Swim), 12 decks of 36–48 cards,
40 check-in prompts, 80 memory prompts. With echoes and couple-written questions that covers well over two years.

---

## 5. How the modules connect

### 5.1 To each other

Features never import each other. They connect in four ways, all through `us-common-kit`:

1. **Handoff** (create over there): Date Deck → Calendar "schedule it"; Calendar trip → Lists packing list;
   Shelf / Lists / Dates → Fair Pick "decide for us"; anything → Chat "share"; anything → Bottle Notes.
   The button is hidden while `canHandoff(to)` is false, so modules can ship in any order.
2. **Keepsake** (remember this): starred Tide Question answers, completed dates, opened letters the reader chooses
   to keep, wins, archived boards, reached milestones, gifts given, ticked Someday dreams, trips.
3. **Shared kit data**: key dates (Calendar edits; Almanac, Wishes and Bottle Notes read), thanks (Lists, Chores,
   Raft Check and the Jar all write and read), sky (Ripples sets; Chat header and Almanac show), talk-later list
   (Tide Question and Decks add; Raft Check drains).
4. **Thread and reactions** on any object: an event, an expense, a list, a memory, a pick.

The main loops:

```
Date Deck / Someday / Shelf ──handoff──▶ Calendar ──"did it happen?"──▶ Driftwood keepsake ──▶ Almanac numbers
Tide Question ──star──▶ keepsake        Tide Question ──save for later──▶ Raft Check
Lists / Chores done ──ThanksStamp──▶ Sea-Glass Jar ──jar day──▶ Raft Check step 1
Anything ──moment()──▶ Shells / Pearls / Bond XP / feed ──▶ the Cove grows
```

### 5.2 To platform services

**Rewards.** Features call `moment(kind)` and never the rewards service directly, so the whole domain's economy
sits in one table (`us-common-kit/moments.ts`) that the meta economy owner can tune. Principles: Shells for an
individual act, small and capped; Pearls only when both partners did the thing (same local day or one shared
session); Bond XP for milestones. Suggested starting values:

| Moment | Shells (actor) | Pearls (Raft) | Bond XP | Feed line |
|---|---|---|---|---|
| Answered today's Tide Question | 3 | — | 2 | no |
| Both answered on the same local day | — | 1 | 5 | "Answered today's Tide Question together" |
| Sent a ripple or bottle (first 3 a day) | 1 | — | 1 | no |
| Squeeze completed together (first of the day) | — | 1 | 3 | no |
| Jar opened together on jar day | — | 1 | 5 | "Tipped out the jar" |
| Date marked done by both | 5 each | 2 | 15 | "Went on a date: {title}" |
| Fair Pick decided | 1 each | — | 1 | no |
| Shopping run landed | 3 | — | 2 | quiet line |
| Routine done (effort 1 / 2 / 3) | 1 / 2 / 3 | — | 1 | quiet line |
| Raft Check completed by both in one week | — | 2 | 10 | "Held a Raft Check" |
| Day milestone reached (100s, years) | — | 3 | 25 | "{n} days together" |

Reward silence: Raft Check topics, Swim and Dive answers, the Tab (except "my treat"), anything in a thread.
Nobody is ever paid for arguing well, and the content of an answer or note never appears in the feed.

**Notifications and inbox.** Five classes, each with a fixed tone:

| Class | Example | Delivery |
|---|---|---|
| Gift | "Sam left you a bottle" | Immediate, deep link |
| Your move | "Your turn to strike two" | Immediate (Match-kit style) |
| Ping | "Heading out, last call for the list" · one-item flare | Immediate, rate-limited by the sender's daily cap |
| Digest | "Sam added 4 things to Groceries" | Batched per burst (2 minutes of quiet) |
| Invitation | "A new question washed up" | At most one per person per day, at their chosen time, can be set to zero |

Never: "you haven't…", "X is waiting", unread counters that grow with a partner's absence, or one partner being
shown the other's inactivity. Quiet hours are the platform's; waves and pings queue until they end.

**Activity feed.** Posted only through `moment()`. Lines name the act, not the content. Private and strict-sealed
things post nothing until revealed.

**Stats.** Cumulative counters per feature (`questionsTogether`, `bottlesSent`, `datesDone`, `itemsTicked`,
`thanksGiven` as a Raft total, never per person). The Almanac reads them for "Our numbers". The platform's
streak helpers are deliberately unused in this domain.

**Presence and realtime.** Typing in Chat, live reactions to ripples, Squeeze, co-drawing on the Board, the
shopping-run progress bar, two-phone Decks and Raft Check. Presence shows "in Together" at most; screens holding
drafts or private writing ask the platform to hide the exact location.

**Deep links.** Every object a `UsRef` can point at has a stable route under `/f/<module-id>/…`.

**Core kits.** Match kit: Fair Pick's strike-out turns. Live kit: Raft Check and Decks two-phone sessions, the
Shelf's synced "press play" countdown. Game kit: Board canvas and touch input, seeded randomness for Fair Pick's
wheel, synthesized sound and haptics for reveals.

---

## 6. Recommended build order

Wave 0 (parallel, start first): the four kits. Each publishes its typed `index.ts` within the first minutes,
then fills in. `us-common-kit` is on everyone's path; `us-seal-kit` needs only its types.

Wave 1 (priority 1, all parallel once kit types exist): `us-chat`, `us-ripples`, `us-tide-question`,
`us-lists`, `us-calendar`, `us-bottles`, `us-memories`, `us-jar`, `us-board`, `us-almanac`.

Wave 2 (priority 2, parallel): `us-decks`, `us-dates`, `us-picks`, `us-wishes`, `us-raft-check`, `us-shelf`.

Wave 3 (priority 3): `us-chores`, `us-tab`.

If capacity is short, the smallest lovable Together is: the four kits, `us-chat`, `us-ripples`,
`us-tide-question`, `us-lists`, `us-bottles`, `us-almanac`.

No feature blocks another: every cross-feature button checks `canHandoff`, and keepsakes written before
`us-memories` ships simply appear when it does.

---

## 7. Naming and tone

Names:

- Tools: **Chat, Lists, Calendar, The Tab, The Shelf**. Rituals: **Tide Question, Ripples, Squeeze, Bottle Notes,
  Sea-Glass Jar, Drift Board, Driftwood, Lantern Decks, Raft Check, Fair Pick, Uncharted, Shipshape**.
- The thank-you jar holds **sea glass**, not shells, so it is never confused with the Shells currency. The sealed
  pair is drawn as two **clamshells**. Copy never says "shells" for anything but the currency.
- Depth tiers: **Splash, Wade, Swim, Dive**. Care currents: Noticed, Told, Held, Carried, Chosen, Surprised,
  Cheered, Played with, Steadied, Given room.
- Say "partner", "you two", or the partner's display name. Never husband, wife, boyfriend, girlfriend.
- All names above are ours. No deck, pack, sticker or feature borrows a name from an existing product.

Voice: a friendly host, not a coach, judge or therapist.

| Do | Don't |
|---|---|
| "Fancy a question?" | "You should talk more" |
| "A new question washed up" | "You haven't answered in 3 days" |
| "Saved for when they surface" | "Waiting on Sam" |
| "You two made that happen" | "Great communication! 8/10" |
| "30 seconds?" | Demand the full ritual |
| Hedge any science in an optional "why this one" line | Promise outcomes or quote statistics |
| Otter humour for levity | Humour, confetti or rewards on Raft Check topic screens |

Content rules for every writer: PG-13 by default; no assumptions about marriage, children, living together,
religion, alcohol, income, gender roles or physical ability; ask for a story or a specific, not a rating; bound
the time frame ("lately", "this week"); turn complaints into wishes; never fish for criticism, rankings or
comparisons; no minimum answer length. A spicier tier exists only behind the `intimacy` topic switch that both
partners turn on, and ships no content in v1.

A calm, static "Bigger than an app" page (no quiz, no diagnosis) is linked from Raft Check and Together settings:
if conversations here leave either person feeling unsafe, controlled or afraid, a qualified professional or a
local support service is the right next step.

---

## 8. Boundaries with other domains

- **Cove (`pet-`)** owns mood *tracking*, check-ins, journals, self-care goals, calm exercises and anything that
  feeds or decorates otters. Together owns mood *sharing*: the Sky is a current, expiring signal with no history.
  If a Cove check-in is saved as "weather only", it may call `setSky()`; that is the single bridge.
- **Party (`party-`)** owns scored and game-shaped conversation: would-you-rather, know-me quizzes, bluffing,
  trivia. Together's Tide Question and Lantern Decks are unscored and have no winners. The guess-first layer in
  Tide Question is a one-tap prediction with no score kept.
- **Meta (`meta-`)** owns the home dashboard, onboarding, the inbox and the economy. Together offers it three
  ready-made surfaces: `SkyBadge`, `TwoSkies`, and the feed lines from `moment()`. A "Left for you" tray and a
  gentle catch-up card ("3 added to Groceries · Saturday moved to 6 pm") are recommended for the home dashboard,
  built from the feed and inbox rather than inside this domain.
- **Synced touch** lives in `us-ripples` (Squeeze). A Cove bedtime ritual, if any, should use its own name and
  not duplicate it.

---

## 9. Explicitly deferred

- Voice notes, video, GIFs (blobs are images only); native home-screen widgets; web push.
- Location, live distance, battery, sleep or any ambient telemetry: never.
- External calendar sync, bank links, receipt scanning, recipe import, weather: no third-party APIs.
- Meal planning board (`us-meals`), a full Care Menu module, an Inner Atlas of partner facts, a ritual builder,
  side-by-side focus timers, visit planning and a "closing the gap" board.
- Repair tools (soft opener, mutual breather, the 21-minute "wise friend" rewrite, patch-up exchange). They are
  well evidenced and belong in a later calm, reward-free `us-repair` set.
- Character-level collaborative text editing; multi-currency ledgers; per-store aisle learning and staple-rhythm
  predictions in Lists (designed, v1.1); the both-free finder in Calendar (v1.1).
- An agenda-marker contract so dated to-dos and routines can appear on the Calendar and inside Raft Check's
  week-ahead step. v1 uses deep links instead.
- Spicy-tier content; exporting or printing scrapbook pages.

---

## 10. Open questions for the platform

1. Can a module choose its own document ids (needed for name-derived and cycle-derived ids)? Fallback:
   de-duplicate on read and merge the younger row into the older.
2. Is there server-side conditional reveal for private documents? Decides courtesy versus strict seals (section 3).
3. Is "both members have synced past revision N" exposed, for purging soft-deleted rows? Fallback: purge at 90 days.
4. Can a blob be deleted, and are thumbnails generated, or should features store a second small blob?
5. Does `@/core/ui` export the otter avatar, or only the Cove's art kit? Together needs both otters in headers,
   reveals and the Squeeze.
6. Can a screen ask presence to report a coarser location ("in Together")?
7. Is there `isModuleAvailable(id)` for `canHandoff`, or should the kit keep a static registry?
8. Are quiet hours and per-person delivery times a platform setting? Together assumes yes.
