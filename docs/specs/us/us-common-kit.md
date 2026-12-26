# `us-common-kit` — Together Common

Kind: kit · Size: L · Priority: 1 · Depends on: `@/core/*` only (no domain kits) · Path: `src/kits/us-common-kit/`

Binding context: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/us/_overview.md` (sections 3, 4.1, 5, 7).
Where this spec refines the overview's API sketch, this spec wins; every refinement is listed in section 11.5.

---

## 1. Summary and fantasy

Together Common is the connective tissue of the Together domain: the small set of shared types, stores and
components that let 18 features behave like one place without importing each other. It is why a date idea can
become a calendar event and then a memory without retyping, why a thank-you given on a grocery list ends up in
the Sea-Glass Jar, and why every screen says "mine, yours, ours" in the same two colours.

For the couple there is no "kit" to see. What they feel is that the Raft remembers: a comment lives on the
thing it is about, a wave arrives the same way from anywhere, the 500th day is noticed even if nobody opened
the Almanac, and nothing they do alone is lost while the other is offline.

---

## 2. Modes and two-player model

The kit has no screen of its own. Each piece has a fixed two-phone model, and every write is a plain optimistic
document write that works offline. **The kit uses no compare-and-set at all**: wherever two phones could race,
the document id is deterministic so the two writes land on the same document and converge.

| Piece | Model | What each partner sees | Partner away / offline |
|---|---|---|---|
| Who | Shared vocabulary | The same stored value renders "Mine" on one phone and the partner's name on the other | n/a |
| Together profile | One shared doc, field patches | Either partner edits; the other phone updates within about a second | Edits queue; later field patch wins per field |
| Key dates | Shared list, one doc per date | Same list on both phones | Full offline add / edit / remove |
| Refs and handoffs | Private draft per author | Only the author ever sees a handoff draft | Fully solo |
| Keepsakes | Shared stream, id derived from the source | Kept once, visible to both; each can add their own one-line "side" | Keep offline; twin keeps converge on one doc |
| Threads | Shared, one doc per comment | Live on both phones while the sheet is open | Comments queue with the "will sync" icon; partner gets one coalesced inbox line per thread |
| Reactions | One doc per member per target | Both partners' current reaction on the object | Offline toggle; no notification |
| Thanks | Async gift, giver → receiver | Giver sees it at once; receiver sees it now, or sealed until jar day | Writing for later is the feature |
| Sky | One overwritten doc per member | Each sees the other's current sky until it expires | Set offline; an expired sky is never shown |
| Waves | Async nudge, sender → receiver | Sender's otter waves at once; receiver gets a landing and one inbox line | Queued; held silently through the receiver's quiet hours |
| Moments | Idempotent table lookup | Rewards chip on the acting phone, feed line on both | Safe to fire offline, from both phones, and twice |
| Two Skies | Pure render from the profile | Both local times, labelled from the viewer's side | Works offline (device clock corrected by `now()`) |

Not paired yet (`usePartner() === null`): everything that is shared still works for one person. `WhoChips`
hides the partner chip, `ThanksStamp` and `WaveButton` render nothing, `sendWave` resolves `'no-partner'`,
`TwoSkies` shows one sky.

---

## 3. Public API

Single entry: `src/kits/us-common-kit/index.ts`. Features import only from `@/kits/us-common-kit`.

### 3.0 Base types and context

```ts
export type MemberId = string;                 // Member.id from @/core/sdk
export type LocalDay = string;                 // 'YYYY-MM-DD', same format as day.today()
export type BlobId = string;

/** Call once in every us- feature root. Primes the kit's context so plain functions (keep, moment, sendWave,
 *  giveThanks, handoff …) know who "me" is, and runs the once-a-day housekeeping (section 4.13). */
export function useUs(): {
  me: Member; partner: Member | null; profile: TogetherProfile; today: LocalDay;
};
```

Plain kit functions called before any kit hook has mounted throw `Error('us-common-kit: call useUs() first')`
in dev and are no-ops in production. Every exported hook also primes the context, so in practice this only
guards misuse.

### 3.1 Who

```ts
export type Who = MemberId | 'both';
export function whoLabel(who: Who, me: MemberId): 'mine' | 'yours' | 'ours';
export function whoName(who: Who, me: Member, partner: Member | null): string;  // 'Mine' | "Sam's" | 'Ours'
export function whoColor(who: Who): string;      // CSS colour: a member's colour, or the blended "ours" colour
export function WhoChips(p: {
  value: Who; onChange(v: Who): void;
  allowBoth?: boolean;                           // default true
  label?: string;                                // accessible group label, default 'Whose is it?'
  size?: 'sm' | 'md';                            // default 'md'
}): JSX.Element;
export function WhoDot(p: { who: Who; size?: number /* px, default 10 */; label?: boolean }): JSX.Element;
```

`WhoChips` is a radio group of up to three chips in this order: **Mine** (my colour), **{partner name}'s**
(partner colour), **Ours** (split dot). `WhoDot` is a filled circle; for `'both'` it is a circle split
vertically, my colour on the left and the partner's on the right, so "ours" is recognisable without colour
vision. With `label` it is followed by `whoName` text.

### 3.2 Together profile

```ts
export interface PlaceInfo {
  label?: string;                               // typed by hand, ≤ 40 chars: "Lisbon", "Mum's place"
  tz: string;                                   // IANA zone, seeded from the device, never from GPS
  followDevice?: boolean;                       // default false: ask before changing tz (section 4.2)
  quiet?: { from: string; to: string };         // 'HH:mm' local; mirror of the platform quiet hours
}
export interface TogetherProfile {
  togetherSince?: LocalDay;
  apartMode: boolean;                           // "we're apart right now"; either partner can flip it
  places: Record<MemberId, PlaceInfo>;
  weekStartsOn: 0 | 1;                          // 0 Sunday, 1 Monday
  jarDay: 0 | 1 | 2 | 3 | 4 | 5 | 6;            // weekly day for the jar and Raft Check (0 Sunday)
  currency: string;                             // ISO 4217 code, display only
}
export type ProfilePatch = { [K in keyof TogetherProfile]?: K extends 'places'
  ? Record<MemberId, Partial<PlaceInfo>> : TogetherProfile[K] | null };
export function useTogetherProfile(): [TogetherProfile, (patch: ProfilePatch) => void];
export function ProfileSheet(p: { open: boolean; onClose(): void; focus?: 'since' | 'places' | 'week' }): JSX.Element;

/** Raft-wide cumulative numbers ("Our numbers"). Only ever go up. Never per person. */
export type UsNumber = 'questionsTogether' | 'ripplesSent' | 'winsShared' | 'squeezes' | 'bottlesSent'
  | 'bottlesOpened' | 'thanksGiven' | 'jarsTipped' | 'datesDone' | 'firsts' | 'picksDecided' | 'runsLanded'
  | 'itemsTicked' | 'routinesDone' | 'eventsPlanned' | 'memoriesKept' | 'doodles' | 'deckNights'
  | 'dreamsDone' | 'giftsGiven' | 'shelfFinished' | 'raftChecks' | 'messagesSent' | 'placesPinned'
  | 'dateNightsKept' | 'todosDone' | 'tripsPacked' | 'greatMinds';
export function useUsNumbers(): Record<UsNumber, number>;       // missing counters read 0
```

`ProfileSheet` (bottom `Sheet`, title "You two"): "Together since" date field with a clear button; "We're apart
right now" switch with the helper line "Shows both skies and favours ideas that work from afar"; my place label
and time zone (a `Select` of `Intl.supportedValuesOf('timeZone')`, device zone first), with "Follow my phone"
switch; the partner's place shown read-only; "Week starts on" segmented control; "Jar day" seven chips;
"Currency" select (30 common ISO codes, device guess first). Every control saves on change; there is no save
button. Offline: controls stay enabled and a `SyncWave` shows next to the title while the doc is pending.

### 3.3 Key dates and milestones

```ts
export type KeyDateKind = 'anniversary' | 'birthday' | 'countdown' | 'visit' | 'custom';
export interface KeyDate {
  id: string; kind: KeyDateKind; title: string;      // title ≤ 60 chars
  day: LocalDay; yearly: boolean;
  noYear?: boolean;                                   // yearly date whose year is unknown or unwanted
  who: Who; emoji?: string; from?: UsRef;
  createdBy: MemberId; deletedAt?: number;
  fixed?: 'together-since';                           // synthesized from the profile, not a stored doc
}
export function useKeyDates(q?: { includeRemoved?: boolean }): KeyDate[];   // sorted by next occurrence
export function saveKeyDate(d: Omit<KeyDate, 'id' | 'createdBy' | 'fixed'> & { id?: string }): Promise<string>;
export function removeKeyDate(id: string): Promise<void>;                   // soft delete
export function restoreKeyDate(id: string): Promise<void>;
export function nextOccurrence(d: KeyDate, today: LocalDay): { day: LocalDay; inDays: number; turning?: number };
export const nextKeyDate: typeof nextOccurrence;    // alias: use it when you also import us-plan-kit's nextOccurrence
export function daysTogether(since: LocalDay, today: LocalDay): number;
export interface Milestone { id: string; day: LocalDay; label: string; kind: 'days' | 'months' | 'years' | 'fun' }
export function milestones(since: LocalDay, from: LocalDay, to: LocalDay): Milestone[];
export function nextMilestone(since: LocalDay, today: LocalDay): Milestone | null;   // first one with day ≥ today
```

### 3.4 Refs and handoffs

```ts
export type UsModuleId = 'us-chat' | 'us-ripples' | 'us-tide-question' | 'us-lists' | 'us-calendar'
  | 'us-bottles' | 'us-memories' | 'us-jar' | 'us-board' | 'us-almanac' | 'us-decks' | 'us-dates'
  | 'us-picks' | 'us-wishes' | 'us-raft-check' | 'us-shelf' | 'us-chores' | 'us-tab' | 'us-common-kit'
  | (string & {});                                  // any feature id may be pointed at (a game win, a Cove item)
export interface UsRef { module: UsModuleId; kind: string; id: string; title: string; emoji?: string }
export function refKey(ref: Pick<UsRef, 'module' | 'kind' | 'id'>): string;   // stable, ≤ 56 chars, id-safe
export function refLink(ref: UsRef): string;         // '/f/<module>/<kind>/<encoded id>'
export function openRef(ref: UsRef, o?: { thread?: boolean }): void;
export function RefChip(p: { target: UsRef; size?: 'sm' | 'md'; onPress?(): void }): JSX.Element;

export type Handoff =
  | { to: 'us-calendar'; action: 'new-event';  draft: { title: string; day?: LocalDay; minutes?: number; kind?: string; from?: UsRef } }
  | { to: 'us-lists';    action: 'add-items';  draft: { listKind?: 'groceries' | 'todo' | 'packing'; items: string[]; from?: UsRef } }
  | { to: 'us-memories'; action: 'new-memory'; draft: { title: string; day: LocalDay; photos?: BlobId[]; from?: UsRef } }
  | { to: 'us-picks';    action: 'new-pick';   draft: { question: string; options: string[]; from?: UsRef } }
  | { to: 'us-chat';     action: 'compose';    draft: { text?: string; share?: UsRef } }
  | { to: 'us-bottles';  action: 'new-note';   draft: { text?: string; label?: string; from?: UsRef } }
  | { to: 'us-jar';      action: 'new-thanks'; draft: { to: MemberId; about?: UsRef; current?: CareCurrent } };
export function canHandoff(to: UsModuleId, action?: Handoff['action']): boolean;
export function handoff(h: Handoff): void;           // writes a private draft doc, then navigates
export function useHandoff<A extends Handoff['action']>(action: A):
  { draft: Extract<Handoff, { action: A }>['draft']; done(): void } | null;
```

`RefChip` is a pill: emoji (or the target feature's icon from the registry), title truncated to one line, and a
small chevron. Tap calls `onPress` or `openRef`. If the target module is not in the registry the chip renders
as plain muted text without a chevron and is not focusable.

### 3.5 Keepsakes

```ts
export type KeepsakeKind = 'memory' | 'date' | 'first' | 'laugh' | 'win' | 'letter' | 'answer'
  | 'doodle' | 'milestone' | 'gift' | 'capsule' | 'dream' | 'trip';
export interface Keepsake {
  id: string; day: LocalDay; at: number; kind: KeepsakeKind;
  title: string; body?: string; photos?: BlobId[];
  by: Who; source: UsRef;
  sides?: Partial<Record<MemberId, string>>;         // one line each
  hidden?: boolean; deletedAt?: number;
}
export type KeepInput = Omit<Keepsake, 'id' | 'at'> & {
  depth?: 1 | 2 | 3 | 4;                             // required for kind 'answer' (Splash, Wade, Swim, Dive)
  heavy?: boolean;                                   // caller's own flag: "this is not scrapbook material"
};
export type KeepResult = { ok: true; id: string } | { ok: false; reason: 'heavy' | 'invalid' };
export function keep(k: KeepInput, o?: { auto?: boolean }): Promise<KeepResult>;
export function unkeep(source: UsRef): Promise<void>;
export function isKept(source: UsRef): boolean;                       // sync, from cache
export function useIsKept(source: UsRef): boolean;
export function setMySide(source: UsRef, line: string | null): Promise<void>;
export function useKeepsakes(q?: { kinds?: KeepsakeKind[]; from?: LocalDay; to?: LocalDay; limit?: number;
  includeHidden?: boolean }): Keepsake[];                             // newest day first
export function onThisDay(all: Keepsake[], today: LocalDay): Keepsake[];
```

### 3.6 Threads and reactions

```ts
export interface Comment { id: string; key: string; by: MemberId; at: number; text?: string; sticker?: string;
  editedAt?: number; pending: boolean }
export function ThreadButton(p: { target: UsRef; compact?: boolean; onOpen?(): void }): JSX.Element;
export function ThreadSheet(p: { target: UsRef; open: boolean; onClose(): void }): JSX.Element;
export function useThread(target: UsRef): Comment[];                  // oldest first, removed ones excluded
export function useThreadCount(target: UsRef): number;
export function postComment(target: UsRef, c: { text?: string; sticker?: string }): Promise<string>;   // the id; '' if nothing was written
export function removeComment(id: string): Promise<void>;             // my own only; no-op for an unknown id or a partner's comment
export const DEFAULT_REACTIONS: string[];                             // ['❤️','😂','🥹','👏','🔥','🦦']
export function ReactionRow(p: { target: UsRef; palette?: string[]; size?: 'sm' | 'md'; align?: 'start' | 'end' }): JSX.Element;
export function useReactions(target: UsRef): { mine?: string; theirs?: string };
export function react(target: UsRef, emoji: string | null): Promise<void>;   // null clears mine
```

**`ThreadButton`**: speech-bubble icon button, accessible name "Comments on {title}, {n}". Shows the count when
n > 0 (hidden when 0; `compact` shows the icon and count without a border). A coral dot appears when the
newest comment is the partner's and newer than the last time I opened this thread. Tapping opens its own
`ThreadSheet`, unless `onOpen` is given.

**`ThreadSheet`**: bottom `Sheet` at 70% height.
- Header: `RefChip` of the target, close button.
- Body: comments oldest first; each is an `Avatar` (24 px), a bubble tinted with the author's colour at low
  opacity, the text or a 96 px sticker, and a `TimeAgo`. Own pending comments show `SyncWave`. Scrolls to the
  newest on open and when a new comment arrives while within 80 px of the bottom.
- Composer, pinned above the keyboard (`useKeyboardInset`): sticker button (opens a 4-column sticker grid in
  place of the keyboard), `TextArea` (auto-grow to 4 lines, 500-char limit, counter appears at 450), send
  `IconButton`. Send is disabled only while the trimmed text is empty and no sticker is chosen.
- Long-press (or the "⋯" button, which is always present for keyboard users) on my own comment: **Edit** (only
  within 15 minutes of posting), **Remove**. The partner's comments offer **Copy** only.
- Empty state: `EmptyState` icon 💬, title "Nothing here yet", body "Say it where the thing is."
- Loading: comments render from cache immediately; no spinner. Error: rejected writes roll back and surface
  through the platform's global toast; the text is put back in the composer.

**`ReactionRow`**: a horizontal row. First, up to two reaction chips: mine (ringed in my colour) and the
partner's (ringed in theirs); if both chose the same emoji, one chip with both rings and "×2". Then an "add
reaction" button (smiley-plus) that expands the palette inline; choosing an emoji sets my reaction and
collapses the palette; choosing my current emoji clears it. A trailing "＋" in the palette opens `EmojiPicker`.
When the partner's reaction doc appears or changes while the row is mounted, that chip pops (section 8).

### 3.7 Thanks and care currents

```ts
export type CareCurrent = 'noticed' | 'told' | 'held' | 'carried' | 'chosen'
  | 'surprised' | 'cheered' | 'played-with' | 'steadied' | 'given-room';
export const CARE_CURRENTS: Record<CareCurrent, { label: string; feeling: string; emoji: string }>;
export interface Thanks {
  id: string; from: MemberId; to: MemberId; at: number; kind: 'note' | 'stamp';
  text?: string; parts?: { did?: string; says?: string; meant?: string };
  current?: CareCurrent; about?: UsRef;
  holdForJarDay?: boolean; openDay?: LocalDay;       // set by the kit when held
  openedAt?: number;
}
export type ThanksView = Thanks & { sealed: boolean };                // sealed: body withheld from the reader
export function giveThanks(t: Omit<Thanks, 'id' | 'from' | 'at' | 'openDay' | 'openedAt'>): Promise<string>;
export function takeBackStamp(about: UsRef): Promise<void>;
export function takeBackThanks(id: string): Promise<boolean>;         // a note of mine nobody has opened yet
export function openThanks(id: string): Promise<void>;                // reader only; no-op while sealed
export function canOpenThanks(t: Thanks, today: LocalDay): boolean;
export function useThanks(q?: { to?: MemberId; from?: MemberId; since?: number; kind?: Thanks['kind'];
  about?: UsRef }): ThanksView[];                                     // newest first
export function ThanksStamp(p: { about: UsRef; to: MemberId; compact?: boolean }): JSX.Element;
export function CurrentChips(p: { value?: CareCurrent; onChange(v?: CareCurrent): void }): JSX.Element;
```

**`ThanksStamp`** renders by viewpoint:
- `to` is my partner and I have not stamped: a quiet chip "👀 I saw that" (compact: just 👀 with the same
  accessible name). One tap stamps.
- I have stamped: a filled sea-glass chip "Seen — thank you". For 4 seconds after stamping it also shows two
  inline actions: "Add a current" (expands `CurrentChips`; choosing one patches the stamp) and, if
  `canHandoff('us-jar', 'new-thanks')`, "Say more" (hands off to the Jar with `about` and the chosen current).
  Tapping the filled chip later reopens those actions plus "Take it back".
- `to` is me: nothing if the partner has not stamped; otherwise a small badge "{partner} saw that" with the
  current's emoji if one was chosen.
- No partner yet: renders nothing.

### 3.8 Sky

```ts
export type SkyKind = 'sunny' | 'breezy' | 'cloudy' | 'foggy' | 'drizzly' | 'stormy' | 'starry' | 'glowing';
export type HelpTag = 'company' | 'space' | 'distraction' | 'listening-ear' | 'snack' | 'hug' | 'cheering';
export const SKY_KINDS: Record<SkyKind, { label: string; line: string }>;
export const HELP_TAGS: Record<HelpTag, { label: string; emoji: string }>;
export interface Sky {
  by: MemberId; kind: SkyKind; help?: HelpTag; note?: string;       // note ≤ 60 chars
  away?: { label: string; backAt?: number };                        // "Open Water": proud solo time
  setAt: number; expiresAt: number;
}
export function useSky(member: MemberId): Sky | null;               // null when unset or expired
export function setSky(s: Omit<Sky, 'by' | 'setAt' | 'expiresAt'>, o?: { hours?: number; tell?: boolean }): Promise<void>;
export function clearSky(): Promise<void>;
export function skyOf(data: Sky | undefined, nowMs: number): Sky | null;   // pure expiry rule
export function SkyGlyph(p: { kind: SkyKind; size?: number }): JSX.Element;
export function SkyBadge(p: { member: MemberId; size?: 'sm' | 'md'; showEmpty?: boolean }): JSX.Element;
```

**`SkyBadge`**: `sm` is a 20 px glyph in a ring of the member's colour; `md` is a 36 px glyph plus the kind
label and, if set, a help chip ("would help: a snack"). When the sky is null it renders nothing, unless
`showEmpty` and the member is me, in which case it renders a dashed ring with "＋" (accessible name "Set your
sky"). Tapping a partner's badge opens a small popover with the label, the one-line meaning, the help tag, the
note and the Open Water line; it never shows when the sky was set. Tapping my own badge opens `us-ripples` at
`/sky` when that module exists, otherwise the same popover with a "Clear" button.

### 3.9 Waves

```ts
export type WavePreset = 'wave' | 'splash' | 'paw-tap' | 'left-you-something';
export type WaveResult = 'sent' | 'held-for-quiet-hours' | 'cap-reached' | 'too-soon' | 'no-partner';
export const WAVE_CAP = 3;
export function sendWave(preset: WavePreset, about?: UsRef): Promise<WaveResult>;
export function useWavesLeftToday(): number;                         // 0..3, mine only
export interface IncomingWave { id: string; preset: WavePreset; about?: UsRef; at: number; quiet: boolean }
export function useIncomingWaves(): { waves: IncomingWave[]; markSeen(): void };   // unseen, landed for me
export function WaveButton(p: { about?: UsRef; presets?: WavePreset[]; variant?: 'ghost' | 'secondary';
  label?: string }): JSX.Element;
export function WaveLanding(): JSX.Element | null;                   // mount once per feature root (optional)
```

**`WaveButton`**: a button "👋 Send a wave" with a three-dot meter of waves left. Tap opens a small `Sheet`
with the allowed presets as four large tiles and the line "{n} of 3 left today". Choosing one sends and closes.
Result feedback is a toast: `sent` → "Wave sent"; `held-for-quiet-hours` → "It'll land when {name} surfaces";
`too-soon` → "Already waved about this. Give it an hour"; `cap-reached` → the button itself becomes disabled
with the label "Today's three waves are out at sea".

**`WaveLanding`**: when `useIncomingWaves()` has unseen waves that are not quiet, shows one landing card at a
time at the top of the screen for 4 seconds (the partner's `OtterAvatar`, the preset line, a `RefChip` if
`about` is set), then calls `markSeen()`. Quiet waves (landed during my quiet hours) are marked seen without a
card, sound or haptic; they remain visible as the inbox line the platform delivers.

### 3.10 Moments

```ts
export type UsMomentKind = /* every kind in the table of section 4.10 */ | (string & {});
export interface MomentOpts {
  key?: string;       // idempotency key, e.g. a LocalDay, a week key, an object id. Once-only kinds (4.10) fall
                      // back to refKey(about)
  about?: UsRef;      // link target for the feed line; supplies {title}
  text?: string;      // overrides {title} in the feed template (≤ 40 chars, never private content)
  noFeed?: boolean;   // pays and counts, posts nothing in the feed
  quiet?: boolean;    // NO REWARD and no feed line; counters still count. For heavy or backdated content only.
                      // Never pass it just because a kind has no feed line: that cancels the payment
  n?: number;         // counter amount for bulk actions (default 1)
}
export function moment(kind: UsMomentKind, opts?: MomentOpts): void;
export function hasMoment(kind: UsMomentKind, key: string): boolean;   // sync, from cache (after useUs)
export const US_MOMENTS: Readonly<Record<string, MomentDef>>;          // the table, for the economy owner
```

### 3.11 Two Skies

```ts
export function TwoSkies(p: { compact?: boolean }): JSX.Element | null;
export function timeForBoth(at: number): { mine: string; theirs: string; sameDay: boolean; theirDayOffset: -1 | 0 | 1;
  theirsKnown: boolean };                                             // false: no zone stored for the partner yet
export function zoneClock(at: number, tz: string): { day: LocalDay; hour: number; minute: number; weekday: number };
export type SkyPhase = 'dawn' | 'day' | 'dusk' | 'night';
export function skyPhase(hour: number): SkyPhase;
export function isQuietAt(at: number, place: PlaceInfo | undefined): boolean;
```

**`TwoSkies`** renders `null` unless `profile.apartMode` is on or the two time zones differ right now (their
UTC offsets differ at `now()`). Full mode: two rounded panels side by side, mine on the left. Each panel has a
sky gradient for its phase, a sun or moon on a shallow arc positioned by the local hour, three to five stars at
night, the member's `OtterAvatar` (mood `sleepy` at night), the place label (or the member's name), the local
time in `font-display`, and "tomorrow" / "yesterday" under the partner's time when their calendar day differs
from mine. A `SkyBadge size="sm"` sits in each panel's top corner. Compact mode: one line, "14:05 here ·
22:05 for {name}", with two 14 px phase dots. While the partner's zone is not known, their panel has no clock, sun
or sky and says "{name}'s sky goes here"; compact mode and the accessible name leave their half out. Updates on the minute. Tapping it opens `ProfileSheet` focused on
places.

### 3.12 Art

```ts
export const STICKERS: { id: string; label: string }[];              // 12 in v1
export function Sticker(p: { id: string; size?: number /* default 96 */ }): JSX.Element;   // unknown id → '🦦' glyph
export function StickerGrid(p: { onPick(id: string): void }): JSX.Element;
export function SyncWave(p: { pending: boolean; size?: number /* default 16 */ }): JSX.Element | null;
```

### 3.13 Usage examples

```tsx
// A Date Deck card: schedule it, discuss it, keep it.
const ref: UsRef = { module: 'us-dates', kind: 'idea', id: idea.id, title: idea.title, emoji: '🕯️' };
{canHandoff('us-calendar', 'new-event') && (
  <Button onClick={() => handoff({ to: 'us-calendar', action: 'new-event',
    draft: { title: idea.title, minutes: idea.minutes, kind: 'date', from: ref } })}>Schedule it</Button>)}
<ThreadButton target={ref} /> <ReactionRow target={ref} />

// The Calendar's "/new" screen receives it.
const h = useHandoff('new-event');
useEffect(() => { if (h) setForm({ title: h.draft.title, minutes: h.draft.minutes ?? 120 }); }, [h?.draft]);
const save = async () => { await createEvent(form); h?.done(); nav.back(); };

// Both partners marked the date done (called on each phone when it sees both marks).
moment('date.done', { key: plan.id, about: ref });
await keep({ kind: 'date', day: plan.day, title: plan.title, by: 'both', source: ref });

// A ticked chore row.
<ListRow title={job.title} trailing={<><SyncWave pending={doc.pending} />
  <ThanksStamp about={jobRef} to={job.doneBy} compact /></>} />

// Tide Question star button: the kit refuses deep answers by rule.
const r = await keep({ kind: 'answer', depth: prompt.depth, day, title: prompt.text, by: 'both', source: qRef });
if (!r.ok) toast('This one stays between you two');
```

---

## 4. Rules and mechanics

### 4.0 Ids and hashing (used everywhere below)

- `clean(s)`: replace every character outside `[A-Za-z0-9_-]` with `_`.
- `fnv(s, basis)`: 32-bit FNV-1a over UTF-16 code units: `h = basis; for each unit: h ^= unit; h = Math.imul(h, 0x01000193) >>> 0`.
- `hash14(s) = fnv(s, 0x811c9dc5).toString(36).padStart(7,'0') + fnv(s, 0x01000193).toString(36).padStart(7,'0')`.
- `memberTag(id) = fnv(id, 0x811c9dc5).toString(36).padStart(7,'0')`. If the two members' tags are equal
  (practically impossible), the member with the greater id string uses the tag with its last character
  replaced by `_`.
- `refKey(ref)`: let `m, k, i` be `clean()` of module, kind, id and `plain = m + '.' + k + '.' + i`. If
  `plain.length ≤ 56` and cleaning changed none of the three parts, return `plain`. Otherwise return
  `m.slice(0,20) + '.' + k.slice(0,12) + '.h' + hash14(module + '|' + kind + '|' + id)` (raw values in the hash).
  `title` and `emoji` never affect the key. Golden values (freeze these in tests):

  | module, kind, id | refKey |
  |---|---|
  | `us-calendar`, `event`, `01JG3Z8QK4` | `us-calendar.event.01JG3Z8QK4` |
  | `us-lists`, `item`, `groceries/oat milk` | `us-lists.item.h1potg2r1wxm2h5` |
  | `us-chat`, `msg`, `2026-12.01JG3Z8QK4` | `us-chat.msg.h1mj23ew1rc24nq` |
  | `us-memories`, `page`, 60 × `x` | `us-memories.page.h1xwe6oa1m7voh4` |

  Also `hash14('otter') = '19y4dgp18wuw2z'`, `memberTag('m_alpha') = '17q8sej'`.
- All timestamps are `now()` from `@/core/sdk`; "today" is `day.today()`; nothing calls `Date.now()`.
- Local-day arithmetic is done on calendar fields through `Date.UTC(y, m-1, d)`, never by dividing local
  millisecond differences. Internal helpers (`days.ts`, not exported): `parse`, `ordinal`, `addDays`, `diff`,
  `addMonths` (clamps to the last day of the target month), `addYears` (29 February → 28 February in non-leap
  years), `weekday`, `isLeap`.

### 4.1 Who

- Stored values are a member id or `'both'`. The words mine, yours and ours exist only at render time.
- `whoLabel(who, me)`: `'ours'` if `who === 'both'`; `'mine'` if `who === me`; otherwise `'yours'` (this
  includes an id that matches neither member, which can only be stale data).
- `whoName`: "Mine", "{partner.name}'s" (or "Partner's" when not paired), "Ours".
- `whoColor`: the member's `color`; for `'both'`, `color-mix(in oklab, <mine> 50%, <partner's> 50%)`; when not
  paired, my colour.
- `WhoChips` never emits a value the caller cannot store: with no partner it shows "Mine" and (if `allowBoth`)
  "Ours" only.

### 4.2 Together profile

- One document, id `main`, in `us-common-kit.profile`. Reads return the stored fields over these defaults:
  `apartMode: false`, `places: {}`, `weekStartsOn: 1`, `jarDay: 0`, `currency: 'USD'`; on first creation the
  kit replaces the last three with device guesses where available (`Intl.Locale(navigator.language)` week
  info when supported; a 40-entry region → currency table; otherwise the defaults).
- Writes are `db.merge` patches, so two partners changing different fields at once both win; the same field
  resolves last-write-wins. `null` in a patch removes a field (`togetherSince: null`).
- **Place seeding.** The first time `useUs()` runs for a member with no `places[me.id]`, it writes
  `{ tz: <device zone> }`. `label` is only ever typed by hand.
- **Zone drift is asked, not tracked.** When the device zone differs from `places[me.id].tz`:
  if `followDevice` is true the kit patches `tz` silently; otherwise the kit exposes the drift to `TwoSkies`
  and `ProfileSheet`, which show a one-line chip "Your phone is on {city} time. Update your sky?" with
  **Update** and **Keep**. "Keep" is remembered on the device for that zone (local storage) so it is asked once.
  The partner never sees the chip.
- **Quiet hours mirror.** `places[me.id].quiet` mirrors my platform quiet hours so the partner's phone can tell
  a sender "it'll land later" without reading my private notification settings. `useUs()` refreshes it when it
  differs. If the platform exposes no readable value, the mirror is left unset and readers use the default
  `{ from: '21:30', to: '08:00' }`.
- Apart mode is a plain switch. Flipping it posts nothing and notifies nobody.
- `useUsNumbers()` reads document `numbers` in the same collection plus the keyed marks (section 4.10).

### 4.3 Key dates, days together, milestones

**Stored dates.** One document per date in `us-common-kit.dates`, id from `newId()`. `saveKeyDate` with an
`id` patches that document with only the fields that differ from the stored ones, so that a save queued offline
cannot undo what the partner changed meanwhile; without one it creates it and returns the new id. `removeKeyDate` sets
`deletedAt = now()`; `useKeyDates` hides removed rows unless asked; rows removed more than 30 days ago are
deleted for real by housekeeping (4.13).

**The together-since date** is not stored twice. When `profile.togetherSince` is set, `useKeyDates()` adds a
synthesized entry `{ id: 'together-since', fixed: 'together-since', kind: 'anniversary', title: 'Together
since', day: togetherSince, yearly: true, who: 'both', emoji: '🦦' }`. `saveKeyDate({ id: 'together-since',
day })` patches the profile instead of the collection; `removeKeyDate('together-since')` clears the field.

**`nextOccurrence(d, today)`**
- Not yearly: `{ day: d.day, inDays: diff(today, d.day) }`. `inDays` is negative once the day has passed;
  callers show past countdowns as "happened {n} days ago" or file them away.
- Yearly: take the month and day of `d.day`. Candidate = that month-day in `today`'s year; if it is before
  `today`, use the following year. **29 February** falls on 28 February in years that are not leap years. If
  `d.day` itself is after `today` (a first occurrence still to come), the candidate is `d.day`.
  `inDays = diff(today, candidate)` (0 on the day). `turning = candidateYear − year(d.day)`, omitted when
  `noYear` is set or the result is below 1.
- Required test vectors, with `d.day = '2020-02-29'`, yearly:

  | today | day | inDays | turning |
  |---|---|---|---|
  | 2026-12-25 | 2027-02-28 | 65 | 7 |
  | 2027-02-28 | 2027-02-28 | 0 | 7 |
  | 2027-03-01 | 2028-02-29 | 365 | 8 |
  | 2028-02-28 | 2028-02-29 | 1 | 8 |

**`daysTogether(since, today)`** = `max(0, diff(since, today))`: whole calendar days elapsed, 0 on the first
day. Daylight-saving changes cannot affect it. Vectors: (`2025-03-08`, `2025-03-10`) → 2;
(`2025-10-25`, `2025-10-27`) → 2; (`2024-02-29`, `2025-03-01`) → 366; a future `since` → 0. Copy uses
"{n} days together"; the first day reads "Day one".

**`milestones(since, from, to)`** returns every milestone with `from ≤ day ≤ to`, sorted by day, then by kind
priority years, months, days, fun.

| kind | Which | day | id | label |
|---|---|---|---|---|
| `days` | n = 100, 200 … 1,000; then 1,500, 2,000 … 5,000; then 6,000, 7,000 … 30,000 | `since + n` | `days-{n}` | "{n} days together" (grouped digits) |
| `months` | m = 1, 3, 6, 9; then 18, 30, 42 … (6 + 12k) up to 954 | `addMonths(since, m)` | `months-{m}` | "1 month together", "3 months together", "Half a year together", "9 months together", "A year and a half together", then "{y}½ years together" |
| `years` | y = 1 … 80 | `addYears(since, y)` | `years-{y}` | "1 year together", "{y} years together" |
| `fun` | the table in section 6.5 | `since + n` | `fun-{slug}` | from the table |

`addMonths` always starts from `since` (never chained), so a 31st start gives 30 September, 29 February
(leap year) and so on. Vectors: `since = '2024-02-29'` → `days-100` on 2024-06-08, `days-1000` on 2026-11-25,
`months-1` on 2024-03-29, `months-6` on 2024-08-29, `years-1` on 2025-02-28, `years-4` on 2028-02-29.
`since = '2023-08-31'` → `months-1` on 2023-09-30, `months-6` on 2024-02-29, `fun-10k-hours` on 2024-10-20,
`fun-million-minutes` on 2025-07-25, `fun-100m-seconds` on 2026-10-31.

**Noticing a milestone** is the kit's job, not the Almanac's (4.13): once a day, on either phone, for each
milestone whose day lies in the last 7 days including today, the kit (a) writes the keepsake
`{ kind: 'milestone', day, title: label, by: 'both', source: { module: 'us-common-kit', kind: 'milestone',
id, title: label, emoji: '🎉' } }` with `auto: true`, and (b) fires `moment('milestone.reached', { key: id })`
for kinds `days` and `years`, or `moment('milestone.small', { key: id })` for `months` and `fun`. If several
fall on one day, only the highest-priority one fires a moment; all get keepsakes. Both effects are idempotent,
so it does not matter which phone gets there first or whether both do. Setting `togetherSince` for the first
time to a date years back therefore rewards at most the milestones of the last week, not the whole past; the
Almanac can still list every past milestone because `milestones()` is pure.

A new or changed `togetherSince` is acted on from the next local day, and at least six hours after the change, so a
slip that is put right the same day pays, posts and keeps nothing. The same check moves milestone keepsakes to the
days they now fall on and deletes those that have not come yet, unless somebody has written on them. The reward
stays keyed by the milestone's id: once for the two of you, ever.

### 4.4 Refs and handoffs

**The ref route rule (contract for every `us-` feature).** `refLink(ref)` is
`link(ref.module, '/' + ref.kind + '/' + encodeURIComponent(ref.id))`. A feature that mints refs of a kind must
serve that path, either as the object's screen or as a redirect to wherever the object is shown (Chat scrolls
to the message). Unknown kinds redirect to the feature root. `openRef` calls `go(refLink(ref))`; with
`{ thread: true }` it first stores the ref key in `sessionStorage['us-common-kit.openThread']`, and the first
`ThreadButton` for that key that mounts within 10 seconds opens its sheet and clears the flag.

**Handoffs.**

| action | to | route the kit navigates to |
|---|---|---|
| `new-event` | `us-calendar` | `/new` |
| `add-items` | `us-lists` | `/add` |
| `new-memory` | `us-memories` | `/new` |
| `new-pick` | `us-picks` | `/new` |
| `compose` | `us-chat` | `/` |
| `new-note` | `us-bottles` | `/new` |
| `new-thanks` | `us-jar` | `/new` |

- `canHandoff(to, action?)` is true when `getFeature(to)` from `@/core/registry` returns a feature whose status
  is not `'hidden'` and, if `action` is given, the table maps that action to `to`. Callers hide the button when
  it is false. (The registry is loaded by the shell before any feature renders.)
- `handoff(h)`: validates limits (title, question, label ≤ 120 chars; text ≤ 2,000; `items` and `options` ≤ 100
  entries of ≤ 120 chars; `photos` ≤ 6; over-long strings are truncated, extra entries dropped), then
  `db.add('us-common-kit.handoffs', { to, action, draft, at: now(), expiresAt: now() + 10 min }, { private: true })`
  and `nav.open(to, route)`. If `canHandoff` is false it does nothing and returns.
- `useHandoff(action)` returns the newest document in my private `handoffs` with that action and
  `expiresAt > now()`, or `null`. It keeps returning the same draft across reloads until `done()` deletes the
  document. The receiving feature calls `done()` when the user saves **or cancels** the prefilled form.
- A draft is private to its author: the partner's phone never receives it, which is what makes "plan a
  surprise from a date idea" safe. Expired drafts are deleted by the next `handoff()` call and by housekeeping.
- Because drafts sync across the author's own devices, a second device opening the same route within ten
  minutes would also see the prefill. That is acceptable and harmless (the first `done()` removes it for both).

### 4.5 Keepsakes

- Document id is `'k.' + refKey(source)`, so one source object has at most one keepsake however many times
  and from however many phones it is kept.
- **Refusals (fail closed).** `keep` resolves `{ ok: false, reason: 'heavy' }` and writes nothing when any of
  these hold: `heavy === true`; `source.module === 'us-raft-check'`; `source.kind === 'talk-later'`;
  `kind === 'answer'` and `depth` is missing or ≥ 3. It resolves `{ ok: false, reason: 'invalid' }` when the
  title is empty after trimming or `day` is not a valid local day.
- **Limits.** Title is trimmed to 80 chars, body to 500, each side line to 140, photos to the first 6 ids.
- **First keep** writes the full document with `at = now()`.
- **Keeping again** (same source): `db.merge` of the provided fields except `at`. A manual keep also clears
  `deletedAt` (the person pressed the star again, so it comes back). A keep with `{ auto: true }` (milestones,
  any module's automatic keep) never touches an existing document, including a removed one, so something a
  partner threw out of the scrapbook is not resurrected by a background rule.
- `sides` merge per member key, so both partners can add their line at the same moment without overwriting.
  `setMySide(source, line)` patches only `sides[me.id]` (`null` removes it).
- `unkeep(source)` sets `deletedAt = now()`. It does not delete photos; blobs belong to the source module.
  Rows removed for 30 days are deleted for real by housekeeping.
- `hidden` means "tucked away" by either partner: kept, but out of the default stream and out of `onThisDay`.
- `useKeepsakes(q)`: excludes removed, excludes hidden unless `includeHidden`, filters by `kinds` and the
  inclusive `from`/`to` day range, sorts by `day` descending then `at` descending, then applies `limit`.
- `onThisDay(all, today)`: keepsakes whose month and day equal today's and whose year is earlier; a
  29 February keepsake also matches 28 February in a non-leap year. Removed and hidden rows are excluded.
  Sorted most recent year first.

### 4.6 Threads and reactions

**Comments.** One document per comment in `us-common-kit.comments`, id from `newId()`, carrying
`key = refKey(target)` and a snapshot of the target (`module`, `kind`, `id`, `title`, `emoji`). A comment has
`text` (1–500 chars after trimming) or a `sticker` id, not both. Edits within 15 minutes patch `text` and set
`editedAt` ("edited" shows next to the time). Remove sets `deletedAt`; removed comments disappear for both with
no placeholder and do not count. The kit keeps one in-memory index `key → comments` per collection snapshot.

**Thread notification.** After posting, if the partner exists and their presence state does not show them in
the same thread (`usePresence().state.usThread !== key`), the kit calls `notify.partner({ feature:
target.module, kind: 'info', title: "{me} wrote on {target.title}", link: refLink(target), key: 'us-thread:' +
key })`. The key coalesces a burst into one inbox line per thread, and the line carries no comment text. While
a `ThreadSheet` is open it sets `setPresence({ usThread: key })` (cleared on close) and takes the line out of my own inbox on open, never the partner's, who may not have read my comment yet. When the
removed comment was my only one left in the thread, `removeComment` also takes my line out of the partner's inbox,
once the time for Undo is over. A line waiting for me stays.

**"New" dot.** `ThreadSheet` records `now()` under the thread key in a per-member synced setting
(`useMySetting('us-common-kit.threadSeen', {})`), keeping only the 200 most recent keys. The dot shows when
the newest comment is the partner's and newer than that time. There is no unread number.

**Reactions.** One document per member per target, id `refKey(target) + '.' + memberTag(me.id)`, data
`{ key, by, emoji, at }`. `react(target, emoji)` sets it; `react(target, null)` or choosing the same emoji
again deletes it. One reaction per person per target; choosing another replaces it. Reactions never notify
and never reward.

Threads and reactions are reward-silent: the kit fires no moment for either.

### 4.7 Thanks

- **Notes** have id `newId()`. A note needs `text` (≤ 500) or at least one of `parts.did`, `parts.says`,
  `parts.meant` (each ≤ 280). `to` must be the partner.
- **Stamps** have id `'s.' + refKey(about) + '.' + memberTag(from)`, so tapping twice, or from two devices,
  yields one stamp. A stamp needs `about`. `takeBackStamp(about)` deletes it.
- `takeBackThanks(id)` deletes a note of mine while `openedAt` is unset, by compare-and-set on its revision, so it
  cannot race `openThanks`. It resolves `false` and changes nothing when the note is open, not mine or gone, or
  offline. The inbox line goes too, unless another unopened note of mine from that day remains. Rewards and
  counters stay.
- `current` is optional on both and can be patched onto a stamp later.
- **Hold for jar day.** With `holdForJarDay: true` the kit sets `openDay` to the first local day on or after
  today whose weekday equals `profile.jarDay` (so a note written on jar day before the jar is tipped is in
  that day's pour). `openDay` is fixed at write time and does not move if the couple later changes jar day.
- `canOpenThanks(t, today)` is true when the note is not held, or `today ≥ openDay`, or `openedAt` is set.
- **Courtesy seal.** `useThanks` returns held, not-yet-openable notes to their *reader* with `sealed: true`
  and `text`, `parts`, `current` and `about` removed; the giver always sees their own notes in full. The body
  is in the shared document, so this is a courtesy lock (consistent with the domain's "courtesy seal"), not a
  security boundary.
- `openThanks(id)` (reader only) sets `openedAt = now()` if `canOpenThanks`; otherwise it does nothing. The
  Jar calls it when a note is read or the jar is tipped out.
- **Effects of `giveThanks`** (the kit does these itself; callers must not repeat them): a note fires
  `moment('jar.note')` and `notify.partner({ feature: 'us-jar', kind: 'gift', title: "{me} dropped sea glass
  in the jar", link: link('us-jar'), key: 'us-thanks:' + today })`; a stamp fires `moment('thanks.stamp')` and
  `notify.partner({ feature: about.module, kind: 'gift', title: "{me} saw that: {about.title}", link:
  refLink(about), key: 'us-stamp:' + refKey(about) })`. Neither notification includes the note's words.
- **No partner yet, or nothing to say** (an empty note, a stamp without `about`): `giveThanks` writes nothing,
  fires nothing and resolves `''`. It never rejects for these.
- No per-person tallies exist anywhere. `thanksGiven` is one Raft total.

### 4.8 Sky

- One document per member in `us-common-kit.sky`, id `clean(memberId)`, written with `db.set` (whole-document
  replace). There is no log, no previous value and no history collection.
- `setSky(s, o)`: `setAt = now()`. `expiresAt` = `away.backAt` clamped to `[setAt + 1 h, setAt + 72 h]` when
  `away.backAt` is given; otherwise `setAt + clamp(o.hours ?? 8, 1, 24) h`. `note` is trimmed to 60 chars and
  `away.label` to 40.
- `skyOf(data, nowMs)` returns `null` when there is no data or `nowMs ≥ data.expiresAt`. `useSky` applies it
  and schedules one re-render at `expiresAt`, so a badge disappears on time on a phone left open.
- `clearSky()` deletes my document. Housekeeping deletes my own expired document on the next open, so stale
  moods do not linger even in storage.
- `o.tell` (default `false`): when true, also `notify.partner({ feature: 'us-ripples', kind: 'info',
  title: "{me} put up a new sky", link: link('us-ripples'), key: 'us-sky:' + me.id })`. The title never states
  the mood. `us-ripples` decides when to pass `tell` (suggested: when a help tag is chosen).
- Sky is reward-silent and stat-silent: sharing a mood is never paid, counted or posted to the feed.
- Bridge from the Cove: a `pet-` check-in saved as "weather only" may call `setSky()`; nothing else writes it.

### 4.9 Waves

- **Presets** (fixed; no free text): `wave`, `splash`, `paw-tap`, `left-you-something`. Copy is in section 6.4.
- **Cap by construction.** A wave's document id is `'w.' + memberTag(me.id) + '.' + today + '.' + slot` with
  slot 1, 2 or 3. `sendWave` picks the lowest slot with no document in the local cache. With three present it
  resolves `'cap-reached'` and writes nothing. Because only three ids exist per person per local day, the cap
  holds across every module and every device without any server check; in the rare case of two offline devices
  of the same person choosing the same slot, the later write replaces the earlier wave.
- `useWavesLeftToday()` = 3 − (my wave documents for today).
- **Same subject.** If `about` is given and I already sent a wave with the same `refKey(about)` less than
  60 minutes ago, resolve `'too-soon'` and write nothing.
- **Quiet hours.** Let `place = profile.places[partner.id]` and `q = place.quiet ?? { from: '21:30', to:
  '08:00' }`. `isQuietAt(at, place)` converts `at` to the partner's local minutes with `zoneClock` and tests
  the window, including windows that wrap past midnight (`from === to` means never quiet; a missing or invalid
  `tz` falls back to my own zone). If quiet, the wave document gets `heldUntil = at + minutesUntil(q.to) × 60 s`
  and `sendWave` resolves `'held-for-quiet-hours'`; otherwise it resolves `'sent'`.
- **Delivery.** In both cases the document is written at once and the kit calls `notify.partner({ feature:
  about?.module ?? 'us-ripples', kind: 'nudge', title: <preset line>, link: about ? refLink(about) :
  link('us-ripples'), key: 'us-wave:' + id })`. The inbox line lands at once, day or night; the platform's quiet
  hours hold back **push only**, so a sleeping phone stays dark while an open app may still show the line. The
  kit's own in-app landing honours `heldUntil` independently:
  a wave whose `heldUntil` is in the future is not surfaced by `useIncomingWaves`, and one that was held is
  reported with `quiet: true` and gets no card, sound or haptic.
- **Receiver.** `useIncomingWaves()` lists the partner's waves with `at` newer than my seen pointer
  (`useMySetting('us-common-kit.waveSeenAt', 0)`) and `heldUntil ≤ now()`. `markSeen()` advances the pointer to
  the newest `at`. The pointer is mine alone; a sender is never shown whether a wave was seen.
- A held wave still uses a slot. Waves older than 7 days are deleted by their sender's housekeeping.
- Waves are reward-silent and stat-silent. Nobody is paid for nudging.

### 4.10 Moments

`moment(kind, opts)` is the only way a Together module touches rewards, the feed and Raft numbers. It is
synchronous to call, never throws, and is safe to call offline, from both phones, and repeatedly.

```ts
interface MomentDef {
  feature: UsModuleId;                       // owner shown in the wallet history and feed
  reason: string;                            // short human words for the reward toast and wallet row (table below)
  actor?: { shells?: number; xp?: number };  // paid to the wallet for the phone that calls it
  perDay?: number;                           // un-keyed calls pay at most this often per person per local day
  needsKey?: boolean;                        // "each" kinds: the actor part is paid once per key, never without one
  raft?: { pearls?: number; xp?: number };   // paid once per Raft per key; needs a key
  feed?: string;                             // predicate template; '{title}' is opts.text ?? opts.about.title
  feedBare?: string;                         // the line to use when a '{title}' template has no title
  feedOncePerDay?: boolean;                  // "quiet line": at most one per person per day for this kind
  feedGroup?: string;                        // shared daily feed key for kinds that post the same line
  icon?: string;                             // feed icon, one emoji; falls back to about.emoji
  number?: UsNumber;                         // Raft counter to raise
  markAs?: string;                           // count under another kind's mark, so two kinds with one key count once
  silent?: boolean;                          // documented no-op: reward silence by design
}
```

**Algorithm.** Look up `US_MOMENTS[kind]`. Unknown kind: `console.warn` in dev, return. `silent`: return.
Then, with `tag = memberTag(me.id)` and `d = day.today()`:

0. **Key.** A kind is *once-only* when its def has `raft` or `needsKey`. `key = opts.key`, or for once-only kinds
   `refKey(opts.about)` when no key is given. Other kinds are keyed only by an explicit `opts.key`.
1. **Mark or number.** With a key, and `number` or a once-only kind: unless it is already cached,
   `db.set('us-common-kit.marks', markId(markAs ?? kind, key), { k: markAs ?? kind, d })` (idempotent from either
   phone). Once-only kinds leave a mark **even without a `number`**, which is what lets `hasMoment()` answer for
   `milestone.reached` or `memory.both-sides`. Without a key, if the def has `number`:
   `db.inc('us-common-kit.profile', 'numbers', number, opts.n ?? 1)`. `useUsNumbers()` adds, for every number,
   the incremented field and the count of marks whose kind maps to that number.
   `markId(kind, key) = 'm.' + clean(kind).slice(0, 24) + '.' + hash14(kind + '|' + key)`.
2. If `opts.quiet`, stop here.
3. **Actor part.** If `actor` exists: with a key, the reward key is `us:{kind}:{key}:{tag}` and `perDay` does
   **not** apply (each key pays once; the platform's daily caps bound the total). A `needsKey` kind without a key
   pays nothing (dev warning). Otherwise, when `perDay` is set, read this device's count `c` for (`kind`, `d`) from local storage; if
   `c ≥ perDay` skip the actor part; else key = `us:{kind}:{tag}:{d}:{c + 1}` and store `c + 1`. Then
   `rewards.grant({ feature, reason: def.reason, shells, xp, key })`. **Never pass the kind as `reason`**: the
   shell toasts it ("+1 Pearl …") and the wallet lists it as a row title. Always send `xp`, 0 included, or the
   platform derives some.
4. **Raft part.** If `raft` exists and there is a key:
   `rewards.grant({ feature, reason: def.reason, pearls, xp, key: 'us:{kind}:{key}' })`. Without a key: dev
   warning, skipped.
5. **Feed.** If `feed` exists (and, for a once-only kind, there is a key): `activity.post({ feature, text, icon, link: about && refLink(about),
   together: Boolean(raft), key })` where key is `us:{kind}:{key}` when keyed, `us:{feedGroup ?? kind}:{tag}:{d}` when
   `feedOncePerDay`, otherwise omitted. `{title}` is trimmed to 40 chars. If `text` already starts with the words
   before `{title}` ("packed for Lisbon"), it is used as the whole line, not nested.

The platform's reward keys pay once per Raft ever and its daily caps still apply on top; the kit only decides
what to ask for. A keyed kind may be called by each partner's phone when it observes the completed state: each
phone's actor part pays that person once, the raft part and the feed line land once.

**The table** (`moments.ts`; starting values for the economy owner to tune). "each" means each partner's phone
calls it. Dashes mean none.

| kind | feature | actor shells / xp | per day | raft pearls / xp | key | feed line | number |
|---|---|---|---|---|---|---|---|
| `question.answered` | us-tide-question | 3 / 2 | 1 | — | — | — | — |
| `question.pair` | us-tide-question | — | — | 1 / 5 | question day | "answered today's Tide Question together" | questionsTogether |
| `question.written` | us-tide-question | 1 / 1 | 3 | — | — | — | — |
| `question.together` | us-tide-question | — | — | — | same key as `question.pair` | — | questionsTogether (`markAs: 'question.pair'`) |
| `ripple.sent` | us-ripples | 1 / 1 | 3 | — | — | — | ripplesSent |
| `ripple.answered` | us-ripples | 1 / 1 | 3 | — | — | — | — |
| `win.shared` | us-ripples | 2 / 2 | 2 | — | — | "shared a win" (once a day) | winsShared |
| `win.cheered` | us-ripples | 1 / 2 | 2 | — | — | "cheered a win" (once a day) | — |
| `squeeze.together` | us-ripples | — | — | 1 / 3 | local day | — | squeezes |
| `squeeze.milestone` | us-ripples | — | — | 0 / 5 | milestone ref | "held paws for the {title} time" | — |
| `bottle.sent` | us-bottles | 1 / 1 | 3 | — | — | — | bottlesSent |
| `bottle.opened` | us-bottles | 1 / 1 | 3 | — | bottle id | — | bottlesOpened |
| `capsule.sealed` | us-bottles | — | — | 2 / 10 | capsule year | "sealed this year's time capsule" | — |
| `capsule.opened` | us-bottles | — | — | 3 / 15 | capsule year | "opened a time capsule" | — |
| `jar.note` | us-jar | 1 / 1 | 3 | — | — | — | thanksGiven |
| `thanks.stamp` | us-jar | 0 / 1 | 5 | — | — | — | thanksGiven |
| `jar.opened-together` | us-jar | — | — | 1 / 5 | week key | "tipped out the jar" | jarsTipped |
| `jar.opened-solo` | us-jar | 2 / 2 | 1 | — | — | — | — |
| `jar.pane` | us-jar | — | — | 0 / 10 | pane number | "finished a mosaic pane: {title}" | — |
| `date.matched` | us-dates | 1 / 1 (each) | — | — | idea id | — | — |
| `date.done` | us-dates | 5 / 0 (each) | — | 2 / 15 | plan id | "went on a date: {title}" | datesDone |
| `first.logged` | us-dates | 3 / 0 (each) | — | 0 / 5 | first id | "tried something new" | firsts |
| `pick.decided` | us-picks | 1 / 1 (each) | — | — | pick id | — | picksDecided |
| `list.item-ticked` | us-lists | — | — | — | — | — | itemsTicked (uses `n`) |
| `list.ticked` | us-lists | — | — | — | — | — | itemsTicked |
| `list.todo-done` | us-lists | 1 / 0 | 5 | — | — | — | todosDone |
| `list.packed` | us-lists | 3 / 0 (each) | — | 1 / 3 | list ref | "packed for {title}" | tripsPacked |
| `list.twin-add` | us-lists | — | — | — | — | — | greatMinds |
| `list.run-landed` | us-lists | 3 / 2 | 2 | — | — | "finished a shopping run" (once a day) | runsLanded |
| `routine.done.light` | us-chores | 1 / 1 | 6 | — | — | "kept things shipshape" (once a day) | routinesDone |
| `routine.done.medium` | us-chores | 2 / 1 | 6 | — | — | same line, same daily key | routinesDone |
| `routine.done.heavy` | us-chores | 3 / 1 | 6 | — | — | same line, same daily key | routinesDone |
| `event.added` | us-calendar | 1 / 0 | 3 | — | — | — | eventsPlanned |
| `event.surprise-revealed` | us-calendar | — | — | 1 / 5 | event id | "revealed a surprise" | — |
| `calendar.planned` | us-calendar | — | — | — | event ref | — | eventsPlanned |
| `calendar.date-kept` | us-calendar | — | — | — | occurrence ref | — | dateNightsKept |
| `calendar.surprise-revealed` | us-calendar | — | — | — | event ref | "revealed a surprise" | — |
| `memory.added` | us-memories | 2 / 2 | 3 | — | — | "added a memory" (once a day) | memoriesKept |
| `memory.both-sides` | us-memories | — | — | 1 / 3 | memory id | — | — |
| `laugh.banked` | us-memories | 1 / 1 | 3 | — | — | — | memoriesKept |
| `board.pinned` | us-board | 1 / 0 | 3 | — | — | — | — |
| `doodle.pinned` | us-board | 1 / 1 | 3 | — | — | — | doodles |
| `board.drew-together` | us-board | — | — | 1 / 3 | local day | "drew together on the Drift Board" | — |
| `deck.session` | us-decks | 3 / 3 | 1 | — | — | — | — |
| `deck.session-together` | us-decks | — | — | 1 / 5 | local day | "spent a Lantern Decks evening" | deckNights |
| `wish.added` | us-wishes | 1 / 0 | 3 | — | — | — | — |
| `dream.done` | us-wishes | 3 / 0 (each) | — | 1 / 10 | wish id | "made a Someday happen: {title}" | dreamsDone |
| `gift.given` | us-wishes | 2 / 5 (each) | — | — | gift id | — | giftsGiven |
| `shelf.finished` | us-shelf | 2 / 2 | 2 | — | — | — | — |
| `shelf.finished-together` | us-shelf | — | — | 1 / 5 | item id | "finished {title} together" | shelfFinished |
| `raft-check.half` | us-raft-check | 3 / 2 | 1 | — | — | — | — |
| `raft-check.together` | us-raft-check | — | — | 2 / 10 | week key | "held a Raft Check" | raftChecks |
| `raft-check.topic` | us-raft-check | silent | | | | | |
| `tab.treat` | us-tab | 1 / 1 | 2 | — | — | "made it a treat: {title}" (icon 🎀) | — |
| `tab.slip-redeemed` | us-tab | 1 / 1 (each) | — | — | slip id | — | — |
| `tab.entry`, `tab.evened` | us-tab | silent | | | | | |
| `chat.exchange` | us-chat | 0 / 2 (each) | — | — | chat-day ref | — | — |
| `chat.message` | us-chat | — | — | — | — | — | messagesSent |
| `place.pinned` | us-almanac | 1 / 0 | 3 | — | — | — | placesPinned |
| `milestone.reached` | us-almanac | — | — | 3 / 25 | milestone id | "reached {title}" | — |
| `milestone.small` | us-almanac | — | — | 1 / 10 | milestone id | "reached {title}" | — |
| `thread.comment`, `reaction.set`, `sky.set`, `wave.sent` | us-common-kit | silent | | | | | |

`(each)` kinds and the three `calendar.*` kinds and `question.together` are `needsKey`. Templates with `{title}`
have a `feedBare` (the same line without it).

**Reasons** (`MomentDef.reason`; at most 40 characters, no private content, sentence case):

| kinds | reason |
|---|---|
| `question.answered` · `question.pair` · `question.written` | "Answered a Tide Question" · "Both answered the Tide Question" · "Wrote a question" |
| `ripple.sent` · `ripple.answered` · `win.shared` · `win.cheered` | "Sent a ripple" · "Answered a ripple" · "Shared a win" · "Cheered a win" |
| `squeeze.together` · `squeeze.milestone` | "Held paws" · "A paw-holding milestone" |
| `bottle.sent` · `bottle.opened` · `capsule.sealed` · `capsule.opened` | "Sent a bottle" · "Opened a bottle" · "Sealed a time capsule" · "Opened a time capsule" |
| `jar.note` · `thanks.stamp` · `jar.opened-together` · `jar.opened-solo` · `jar.pane` | "Dropped a thank-you in the jar" · "Said I saw that" · "Tipped out the jar together" · "Read the jar" · "Finished a mosaic pane" |
| `date.matched` · `date.done` · `first.logged` · `pick.decided` | "Matched on a date idea" · "Went on a date" · "Tried something new" · "Settled a pick" |
| `list.run-landed` · `list.todo-done` · `list.packed` | "Finished a shopping run" · "Ticked off a to-do" · "Packed for a trip" |
| `routine.done.*` · `event.added` · `event.surprise-revealed` | "Kept things shipshape" · "Planned something" · "Revealed a surprise" |
| `memory.added` · `memory.both-sides` · `laugh.banked` | "Added a memory" · "Told both sides of a memory" · "Banked a laugh" |
| `board.pinned` · `doodle.pinned` · `board.drew-together` | "Pinned to the Drift Board" · "Pinned a doodle" · "Drew together" |
| `deck.session` · `deck.session-together` | "Played Lantern Decks" · "A Lantern Decks evening together" |
| `wish.added` · `dream.done` · `gift.given` | "Made a wish" · "Made a Someday happen" · "Gave a gift" |
| `shelf.finished` · `shelf.finished-together` | "Finished something on the shelf" · "Finished something together" |
| `raft-check.half` · `raft-check.together` | "Did my half of the Raft Check" · "Held a Raft Check" |
| `tab.treat` · `tab.slip-redeemed` · `chat.exchange` · `place.pinned` | "Made it a treat" · "Redeemed a treat slip" · "Chatted today" · "Pinned a place" |
| `milestone.reached`, `milestone.small` | "Reached a milestone" |

Kinds that never pay need no visible reason; give them their feed line or an empty string.

Kinds whose key is "local day" or "week key" are keyed by the calling phone's `day.today()` or
`day.weekKey(now())`; when two partners are in different time zones the two keys may differ and the raft part
can pay on both, which the platform's daily caps bound. That is accepted.

**Reward silence, in one place.** Silent kinds exist so features call `moment()` uniformly and the silence is
documented rather than accidental. In addition callers pass `quiet: true` for heavy content: Tide Question
passes `quiet: prompt.depth >= 3` on `question.answered` and `question.pair`; Raft Check never fires anything
on topic screens; the Tab fires only `tab.treat` and `tab.slip-redeemed`. Feed templates name the act, never the content: `{title}`
is only used where the title is something the couple named for sharing (a date, a Someday, a shelf item, a
milestone).

### 4.11 Two Skies and time for both

- `zoneClock(at, tz)` uses `Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year, month, day,
  hour, minute, weekday })` with `formatToParts`. An invalid `tz` (the constructor throws `RangeError`) falls
  back to the device zone. Vector: `Date.UTC(2026, 11, 25, 19, 0)` in `Pacific/Auckland` → day `2026-12-26`,
  08:00; in `Europe/Lisbon` → day `2026-12-25`, 19:00.
- `timeForBoth(at)`: `mine` and `theirs` are `formatClock`-style strings in each member's profile zone (the
  viewer's locale decides 12- or 24-hour); `theirDayOffset` is the difference of the two local days (−1, 0,
  +1); `sameDay = theirDayOffset === 0`. With no partner, or no zone stored for them, `theirs = mine` and
  `theirsKnown` is false: callers then leave the partner's time out.
- `skyPhase(hour)`: dawn 05–07, day 08–16, dusk 17–20, night 21–04. Fixed by the clock, because there is no
  location to compute a sunrise from.
- `TwoSkies` re-renders on the minute using one timer aligned to the next minute boundary of `now()`.

### 4.12 Art rules

- Stickers are inline SVG components, `viewBox="0 0 96 96"`, drawn with 3 px round-capped strokes and flat
  fills that use only semantic theme tokens (`fill-primary-soft`, `fill-accent`, `stroke-ink` …), so they work
  in both themes. No text is baked into the art; the `label` is the accessible name. Each sticker stays under
  about 1.2 KB of markup. All shapes are original: our otters, our props.
- `SyncWave`: a 16 × 10 px three-crest wave in `text-ink-3`. `pending` true: the crests shimmer left to right
  on a 1.2 s loop. When `pending` goes false it shows a small tick for 600 ms and then renders `null`.
  Accessible name "Will sync when you're back online". Reduced motion: static wave, no tick animation.
- Sky glyphs: eight original 24 × 24 SVG weather drawings with the same stroke language.

### 4.13 Housekeeping (inside `useUs`)

Runs at most once per local day per device (guard: local storage key `us-common-kit.swept = today`), after the
kit's collections have loaded, and only writes documents the current member authored or that are shared-idempotent:

1. Seed or refresh my place (`tz` per 4.2, `quiet` mirror).
2. Milestone check (4.3), with its overnight wait after a change of date.
3. Delete my expired sky document.
4. Delete my waves older than 7 days.
5. Delete my handoff drafts past `expiresAt`.
6. Hard-delete key dates and keepsakes whose `deletedAt` is more than 30 days old.

Each step is independent and idempotent; a failure in one is caught and logged and does not stop the others.

---

## 5. Data model

All collections are shared between the two partners unless marked private. Every write is `set`, `add`,
`merge`, `inc` or `del` without `ifRev` (optimistic, offline-safe). No sealed documents, no channel traffic.
The only ephemeral realtime use is one presence key, `usThread`.

```ts
// us-common-kit.profile            ids: 'main', 'numbers'
type ProfileDoc = TogetherProfile;                       // 'main'  — merge patches
type NumbersDoc = Partial<Record<UsNumber, number>>;     // 'numbers' — db.inc only

// us-common-kit.dates              id: newId()
type KeyDateDoc = Omit<KeyDate, 'id' | 'fixed'>;         // soft delete via deletedAt

// us-common-kit.keepsakes          id: 'k.' + refKey(source)
type KeepsakeDoc = Omit<Keepsake, 'id'>;                 // merge; sides merge per member key

// us-common-kit.comments           id: newId()
interface CommentDoc { key: string; target: UsRef; by: MemberId; at: number;
  text?: string; sticker?: string; editedAt?: number; deletedAt?: number }

// us-common-kit.reactions          id: refKey(target) + '.' + memberTag(by)
interface ReactionDoc { key: string; by: MemberId; emoji: string; at: number }

// us-common-kit.thanks             id: newId() for notes; 's.' + refKey(about) + '.' + memberTag(from) for stamps
type ThanksDoc = Omit<Thanks, 'id'>;

// us-common-kit.sky                id: clean(memberId) — db.set replaces the whole doc; never appended
type SkyDoc = Sky;

// us-common-kit.waves              id: 'w.' + memberTag(from) + '.' + LocalDay + '.' + (1 | 2 | 3)
interface WaveDoc { from: MemberId; to: MemberId; preset: WavePreset; about?: UsRef; aboutKey?: string;
  day: LocalDay; at: number; heldUntil?: number }

// us-common-kit.handoffs           id: newId() — PRIVATE to the author ({ private: true }), never revealed
interface HandoffDoc { to: UsModuleId; action: Handoff['action']; draft: Json; at: number; expiresAt: number }

// us-common-kit.marks              id: markId(kind, key) — one tiny doc per keyed moment (added by this spec)
interface MarkDoc { k: string; d: LocalDay }
```

| Collection | Private | Written by | Expected size after 2 years |
|---|---|---|---|
| `profile` | no | either partner | 2 docs |
| `dates` | no | either | tens |
| `keepsakes` | no | either (same id converges) | hundreds to low thousands, ≤ 0.5 KB each |
| `comments` | no | author only (edit, remove) | low thousands, ≤ 0.7 KB each |
| `reactions` | no | its member only | low thousands, ≈ 0.1 KB each |
| `thanks` | no (courtesy seal in the hook) | giver; reader sets `openedAt` | hundreds to low thousands |
| `sky` | no | its member only | 2 docs |
| `waves` | no | sender; purged after 7 days | ≤ 42 docs |
| `handoffs` | **yes** | author only | 0–3 docs |
| `marks` | no | either (identical data) | ≈ 1,000 a year, ≈ 60 bytes each |

Device-local state (local storage, never synced): per-day moment counts for `perDay`, the housekeeping guard,
"keep my zone" answers. Per-member synced settings (`useMySetting`): `us-common-kit.threadSeen`,
`us-common-kit.waveSeenAt`.

Other modules may read these collections only through the kit's exports. Only the kit writes them.

---

## 6. Content needed

All content is freshly written for Otter Half and ships as small data files in the kit (`content/*.ts`).

### 6.1 Care currents (10, complete)

Ten original ways care arrives. `feeling` completes the sentence "You …". They are optional tags, never a
quiz, a profile or a score.

| id | label | feeling | emoji |
|---|---|---|---|
| `noticed` | Noticed | saw something small about me | 👀 |
| `told` | Told | said it out loud | 💬 |
| `held` | Held | stayed close | 🤲 |
| `carried` | Carried | took a load off me | 🧺 |
| `chosen` | Chosen | made time that was just ours | ⏳ |
| `surprised` | Surprised | thought of me when I wasn't looking | 🎁 |
| `cheered` | Cheered | were loudly on my side | 📣 |
| `played-with` | Played with | made it fun | 🪁 |
| `steadied` | Steadied | were calm when I wasn't | ⚓ |
| `given-room` | Given room | let me be me | 🌬️ |

### 6.2 Sky kinds (8, complete) and help tags (7, complete)

| kind | label | line |
|---|---|---|
| `sunny` | Sunny | Bright and easy |
| `breezy` | Breezy | Light, a bit restless |
| `cloudy` | Cloudy | Flat. Not much to report |
| `foggy` | Foggy | Can't think straight |
| `drizzly` | Drizzly | A bit low |
| `stormy` | Stormy | Rough. Handle with care |
| `starry` | Starry | Calm and dreamy |
| `glowing` | Glowing | Full of love |

Help tags ("would help: …"): `company` Company 🫶 · `space` Some space 🫧 · `distraction` A distraction 🎈 ·
`listening-ear` A listening ear 👂 · `snack` A snack 🥨 · `hug` A hug 🤗 · `cheering` Cheering on 📣.

Open Water examples the editor may suggest (the label is free text): "Out with friends", "Deep in a project",
"Long run", "Family day", "Solo adventure". Display: "🌊 In open water: {label}" plus " · back around {time}".

### 6.3 Stickers (12 in v1; 32 planned)

Structure: `{ id, label }` plus one SVG component each. Tone: warm, a little silly, never sarcastic or needy.

| id | label | drawing |
|---|---|---|
| `paws-linked` | Holding paws | two otters floating on their backs, paws joined |
| `otter-wave` | Hi! | one otter, one paw up, small splash |
| `kelp-heart` | Love | a kelp frond curled into a heart |
| `clam-yes` | Yes! | an open clam with a sparkle inside |
| `sleepy-float` | Goodnight | otter asleep, wrapped in kelp, tiny moon |
| `snack-time` | Snack? | otter balancing a pretzel on its belly |
| `proud-star` | Proud of you | starfish holding a ribbon |
| `rain-kelp` | Rough day | otter under a kelp-leaf umbrella |
| `on-my-way` | On my way | otter paddling a driftwood log |
| `sorry-pebble` | Sorry | otter offering its favourite pebble |
| `ha-bubbles` | Ha! | otter laughing, bubbles rising |
| `thank-glass` | Thank you | a piece of sea glass catching light |

Later set (20 more, ids reserved): `otter-yawn`, `big-splash`, `tiny-boat`, `lantern`, `tide-clock`,
`two-mugs`, `seaweed-crown`, `nope-clam`, `thinking-pebble`, `high-paw`, `lighthouse`, `message-bottle`,
`dance-kelp`, `brave-otter`, `rain-over`, `birthday-urchin`, `miss-you-moon`, `got-this`, `pearl-wink`,
`home-raft`.

### 6.4 Waves (4 presets, complete)

| preset | tile | notification title / landing line |
|---|---|---|
| `wave` | 👋 A wave | "{name} waved" |
| `splash` | 💦 A splash | "{name} splashed you" |
| `paw-tap` | 🐾 A paw tap | "A paw tap from {name}" |
| `left-you-something` | 🎁 Left you something | "{name} left you something" (links to `about` when given) |

Sender-side confirmation lines, picked at random per send from 6: "Off it goes", "Splash delivered",
"Sent with both paws", "Riding the next ripple", "On its way across the water", "Launched". Wave copy never
contains "waiting", "still", "yet", "haven't" or a question.

### 6.5 Playful milestones (14, complete for v1)

`{ slug, n, label }`, day = `since + n`.

| slug | n | label |
|---|---|---|
| `all-ones` | 111 | Day 111: all the ones |
| `dozen-dozen` | 144 | A dozen dozen days |
| `twos` | 222 | Two-two-two |
| `pi` | 314 | 3.14 hundred days |
| `10k-hours` | 416 | 10,000 hours together |
| `million-minutes` | 694 | A million minutes together |
| `sevens` | 777 | Lucky sevens |
| `1001-nights` | 1001 | A thousand and one nights |
| `100m-seconds` | 1157 | 100 million seconds together |
| `staircase` | 1234 | One, two, three, four |
| `four-twos` | 2222 | Two-two-two-two |
| `threes` | 3333 | Threes all the way down |
| `countdown` | 4321 | Four, three, two, one |
| `fives` | 5555 | High fives all round |

### 6.6 Micro-copy

- Who: "Mine", "{name}'s", "Ours"; group label "Whose is it?".
- Threads: empty "Nothing here yet" / "Say it where the thing is."; placeholder "Add a note…".
- Thanks stamp: "I saw that" → "Seen — thank you"; received "{name} saw that".
- Zone drift chip: "Your phone is on {city} time. Update your sky?" [Update] [Keep].
- Keep refused: "This one stays between you two".
- Unavailable ref: plain title, no action.
- Default reactions: ❤️ 😂 🥹 👏 🔥 🦦.

---

## 7. Rewards, notifications, activity-feed moments, stats

**Rewards and feed.** Only through `moment()` and the table in 4.10. The kit itself fires exactly these:
`jar.note` and `thanks.stamp` (from `giveThanks`), `milestone.reached` and `milestone.small` (from
housekeeping). Everything else in the kit (waves, sky, threads, reactions, handoffs, keepsakes, profile edits)
is reward-silent.

**Notifications sent by the kit** (all through `notify.partner`, all with coalescing keys, none quoting
private content):

| Event | kind | Title | Key |
|---|---|---|---|
| Wave | `nudge` | preset line (6.4) | `us-wave:{waveId}` |
| Thank-you note | `gift` | "{name} dropped sea glass in the jar" | `us-thanks:{day}` |
| Stamp | `gift` | "{name} saw that: {title}" | `us-stamp:{refKey}` |
| Comment | `info` | "{name} wrote on {title}" | `us-thread:{refKey}` (cleared when the thread is opened) |
| Sky with `tell` | `info` | "{name} put up a new sky" | `us-sky:{memberId}` |

Reactions, keepsakes, key dates and profile changes never notify. The kit never sends a system-authored
reminder; every notification above is the direct result of something the partner just chose to do.

**Stats.** Raft-wide cumulative numbers only (`useUsNumbers`). The platform's per-member `stats.record` and
its streak helpers are deliberately not used: Together shows surplus, never one partner against the other.

---

## 8. Juice and delight

- **Reaction pop.** Setting a reaction: the chip scales 0.6 → 1.15 → 1 over 220 ms, `sfx.play('pop')`,
  `haptics.light()`. The partner's reaction arriving live pops the same way without sound.
- **Stamp.** The chip fills with a sea-glass sweep from left to right (300 ms), `sfx.play('place')`,
  `haptics.tap()`. On the receiver's phone the badge glints once when first seen.
- **Wave.** Sender: their own otter avatar in the sheet does a paw wave (two 12° rotations) and
  `sfx.play('splash', { volume: 0.5 })`, so sending is never met with silence. Receiver: the landing card
  slides down with a small bounce, the partner's otter waves, `sfx.play('notify')`, `haptics.light()`.
  A quiet-hours wave produces none of this.
- **SyncWave** shimmer and its closing tick.
- **Two Skies.** Sun and moon drift along the arc; stars twinkle on a slow 3 s loop; at the dawn and dusk
  boundaries the gradient cross-fades over 2 s if the strip is on screen.
- **Milestone.** The moment's rewards chip is the platform's; the kit adds nothing on top. The Almanac owns
  any celebration screen.
- **Thread.** New comments rise in with a 160 ms fade and 8 px slide; a sent sticker lands with a small wobble.
- Otter cameos: the partner's `OtterAvatar` appears in wave landings, Two Skies panels and thread bubbles.
- Everything goes through `@/core/fx`, so device sound, haptic and motion preferences are honoured.

---

## 9. Accessibility and settings

- All controls are real buttons with accessible names: `WhoChips` is a `radiogroup`; `ReactionRow` chips are
  toggle buttons with `aria-pressed` and names like "Your reaction: heart"; `ThreadButton` announces the count;
  `SyncWave` has `role="status"`; stickers are `role="img"` with their label.
- Colour is never the only signal: `WhoDot` for "ours" is split in two, chips carry text, the thread dot has
  the accessible name "new from {name}", sky glyphs have distinct shapes and a text label in `md`.
- Touch targets are at least 44 px, including compact variants (the hit area is padded beyond the glyph).
- Text scales to 200% without clipping: chips wrap, `TwoSkies` stacks its two panels vertically below 340 px of
  available width or above 150% text scale, and `RefChip` truncates with an ellipsis.
- Reduced motion (`useReducedMotion()`): no pops, slides, shimmer or drifting; state changes are instant
  cross-fades of at most 120 ms.
- Long-press actions always have a visible "⋯" alternative.
- Layout is verified at 360 px wide in both themes with only semantic tokens.
- **Settings** all live in `ProfileSheet`: together-since, apart mode, my place label and zone, follow my
  phone, week start, jar day, currency. There is no kit-level notification setting; waves and gifts obey the
  platform's notification classes and quiet hours. There is no setting that lets one partner see when the
  other last looked at anything.

---

## 10. Acceptance checklist

1. `index.ts` exports every type, function and component named in section 3, and
   `node scripts/check.mjs us-common-kit` is clean.
2. `refKey` returns the four golden values in 4.0, ignores `title` and `emoji`, and never exceeds 56 chars.
3. `nextOccurrence` passes the 29 February table in 4.3 and returns a negative `inDays` for a past one-off date.
4. `daysTogether` returns 2 across both daylight-saving vectors, 366 across the leap day, and 0 for a future start.
5. `milestones` reproduces every vector in 4.3, returns results sorted by day then kind priority, and returns
   nothing outside `[from, to]`.
6. Calling `keep()` twice for the same source, once on each phone while both are offline, leaves exactly one
   keepsake after sync, with both partners' `sides` intact.
7. `keep()` refuses a `kind: 'answer'` with depth 3, depth 4 or no depth, anything from `us-raft-check`, and
   anything with `heavy: true`, writing no document; an `auto` keep does not bring back a removed keepsake.
8. A fourth `sendWave` on the same local day resolves `'cap-reached'` and creates no document; the count is
   shared across all modules; a second wave about the same ref within 60 minutes resolves `'too-soon'`.
9. With the partner's zone and quiet window putting them at 23:10 local, `sendWave` resolves
   `'held-for-quiet-hours'`, the wave has `heldUntil` at their 08:00, and `useIncomingWaves` on their phone does
   not list it before then and lists it as `quiet` afterwards.
10. `skyOf` returns the sky one millisecond before `expiresAt` and `null` at it; default lifetime is 8 hours;
    `away.backAt` five days ahead is clamped to 72 hours; the sky collection never holds more than one document
    per member.
11. `moment('question.pair', { key })` called from both phones yields one mark, one feed line and one Pearl
    grant; `moment('ripple.sent')` called five times in a day asks for Shells three times and raises
    `ripplesSent` by five; a `silent` kind and an unknown kind change nothing; `quiet: true` raises the number
    but grants and posts nothing. `hasMoment('milestone.reached', id)` is true after that keyed moment fires, and
    no reward toast or wallet row ever shows a dotted kind name such as "question.pair".
12. A held thank-you note reaches its reader as `sealed: true` with no text until `openDay`, while its giver
    sees it in full; a note written on jar day is openable that day.
13. Tapping `ThanksStamp` twice (or on two devices) leaves one stamp document; "Take it back" removes it.
14. `handoff()` creates a private document that the partner's phone never receives; the target's
    `useHandoff()` returns the draft, still returns it after a reload, and returns `null` after `done()` or
    after ten minutes.
15. `canHandoff('us-picks')` is false while that feature is absent from the registry and true once it exists;
    `RefChip` for an absent module renders as non-interactive text.
16. **Two-phone scenario** (`e2e.play.mjs`): A opens a thread on a sample ref and posts "bring the blanket";
    B sees the count change to 1 on the `ThreadButton` within two seconds, opens the sheet, reads it and reacts
    with 🦦; A sees B's reaction chip appear. A taps "I saw that" on a ref addressed to B; B sees
    "{A} saw that". A sets a `foggy` sky with help `space`; B's `SkyBadge` shows it. A sends three waves; B's
    landing shows the first; A's button reads "Today's three waves are out at sea". A turns on apart mode in
    `ProfileSheet`; `TwoSkies` appears on both phones.
17. **Offline scenario:** with A's network off, A posts a comment, reacts, keeps a keepsake and edits the
    profile; every control stays enabled, pending rows show `SyncWave`; on reconnect B receives all four
    changes and the icons disappear.
18. Not paired: `WhoChips` shows no partner chip, `ThanksStamp` and `WaveButton` render nothing, `TwoSkies`
    renders one sky or nothing, and no function throws.
19. All 12 stickers and 8 sky glyphs render in light and Night Cove themes with no raw hex in the source;
    nothing scrolls horizontally at 360 px; with reduced motion on there is no looping animation.
20. No network requests other than `/api`; nothing is written outside `us-common-kit.*`; the kit imports only
    from `@/core/*`, installed packages and its own folder.

---

## 11. Build notes

### 11.1 Size and split

L, about 3,000 lines. It is on every Together feature's path, so it is built in this order:

1. **First ten minutes: the type surface.** `types.ts` (every exported type in section 3) and `index.ts`
   re-exporting from the files below. Features compile against this at once.
2. **Pure logic with tests** (`ids`, `days`, `dates`, `zones`, `who`, the moments table and planner, sky and
   wave rules, keepsake rules).
3. **Stores and hooks**, then **components**, then **art**.

If two engineers are available, split by file ownership: one takes logic, stores and hooks; the other takes
every `.tsx` component and the art. They meet only at `types.ts`.

### 11.2 Suggested files

```
index.ts            public entry (re-exports only)
types.ts            all exported types
ctx.ts              useUs, context priming, housekeeping (4.13)
platform.ts         the only file that touches assumed platform details (11.4)
ids.ts              clean, fnv, hash14, memberTag, refKey, markId          + ids.test.ts
days.ts             local-day arithmetic                                    + days.test.ts
who.tsx             whoLabel, whoName, whoColor, WhoChips, WhoDot           + who.test.ts
profile.ts          useTogetherProfile, useUsNumbers, defaults
ProfileSheet.tsx
dates.ts            key dates store, nextOccurrence, daysTogether, milestones   + dates.test.ts
refs.tsx            refLink, openRef, RefChip
handoff.ts          canHandoff, handoff, useHandoff                         + handoff.test.ts
keepsakes.ts        keep rules (pure planKeep) and store, onThisDay         + keepsakes.test.ts
threads.tsx         comments store, ThreadButton, ThreadSheet
reactions.tsx       reactions store, ReactionRow
thanks.tsx          thanks store, canOpenThanks, ThanksStamp, CurrentChips  + thanks.test.ts
sky.tsx             skyOf, setSky, clearSky, useSky, SkyGlyph, SkyBadge     + sky.test.ts
waves.tsx           slot picking, quiet rule, sendWave, hooks, WaveButton, WaveLanding   + waves.test.ts
moments.ts          US_MOMENTS, planMoment (pure), moment, hasMoment        + moments.test.ts
zones.ts            zoneClock, timeForBoth, skyPhase, isQuietAt             + zones.test.ts
TwoSkies.tsx
content/            careCurrents.ts, sky.ts, waves.ts, funMilestones.ts
art/                stickers.tsx (12), SyncWave.tsx, skyGlyphs.tsx
Playground.tsx      dev-only harness used by e2e.play.mjs
e2e.play.mjs
README.md           API with examples, deviations, later list
```

Keep the stores thin over pure planners so the rules are testable without the SDK: `planKeep(existing, input,
opts) → { write, patch } | refusal`, `pickWaveSlot(myWavesToday) → 1 | 2 | 3 | null`,
`planMoment(def, opts, ctx) → { mark?, inc?, actorGrant?, raftGrant?, feed? }`.

### 11.3 Unit tests required

- `ids`: golden `refKey` values, key stability when title and emoji change, length bound, `hash14` and
  `memberTag` goldens, distinct keys for ids that clean to the same string (`a/b` and `a_b`).
- `days` and `dates`: `nextOccurrence` including 29 February and first-occurrence-in-future; `daysTogether`
  across both daylight-saving directions and the leap day; `milestones` vectors, ordering, bounds, month
  clamping from the 31st; `nextMilestone`.
- `keepsakes`: id derivation, idempotent second keep, manual keep restores, auto keep does not, every refusal
  rule, limits, `onThisDay` including 29 February and exclusion of hidden and removed rows.
- `waves`: slot picking, cap at three, `too-soon`, quiet windows that wrap midnight, `from === to`, `heldUntil`.
- `sky`: expiry boundary, default and clamped lifetimes, `away.backAt` clamp.
- `thanks`: `openDay` for each weekday including "today is jar day", `canOpenThanks`, reader-side sealing.
- `moments`: every row has a known feature and valid shape; planner output for keyed, per-day, quiet, silent
  and unknown kinds; reward-key and mark-id formats; `perDay` roll-over at a new local day.
- `zones`: the Auckland and Lisbon vectors, invalid zone fallback, `skyPhase` boundaries, `theirDayOffset`.
- `handoff`: route table completeness, limits, expiry filter.

### 11.4 Platform assumptions (all isolated in `platform.ts`; verify against `docs/api/*.md`)

| Assumption | Used for | If it does not hold |
|---|---|---|
| A non-hook way to read the current session | plain functions before a hook mounts | The context primed by `useUs()` is the only source (already the design) |
| `db.inc` creates the document or field when missing | `numbers` | Confirmed (`docs/api/sdk.md`) |
| Quiet hours hold push only; the inbox line and in-app toast are not held (`meta-notify`) | waves | Nothing to do: 4.9 is written for this |
| `notify.clear(key)` can be called by the receiver | thread line | Confirmed: either phone may clear a key (`docs/api/services.md`) |
| My quiet hours are readable by my own client | `places[me].quiet` mirror | They are private to `meta-notify` and not exposed, so the mirror stays unset and readers use 21:30–08:00 |
| `usePresence().state` carries keys set with `setPresence` | suppressing thread notifications | Always notify; still coalesced |
| The play runner can mount a kit's `Playground` | acceptance 16–17 | Run the scenario through `us-almanac` and `us-ripples` and record that in the README |
| `nav.open(feature, sub)` and module-level `go` / `link` exist as in `src/core/nav.ts` | refs, handoffs | They do today |

### 11.5 Refinements to the overview's sketch

- Added `useUs()`, `whoName`, `ProfileSheet`, `useUsNumbers`, `restoreKeyDate`, `nextKeyDate` (alias),
  `nextMilestone`, `refLink`, `isKept` / `useIsKept`, `setMySide`, `useThread`, `postComment`, `useReactions`,
  `react`, `takeBackStamp`, `openThanks`, `canOpenThanks`, `CurrentChips`, `skyOf`, `SkyGlyph`, `SKY_KINDS`,
  `HELP_TAGS`, `useIncomingWaves`, `WaveButton`, `WaveLanding`, `hasMoment`, `US_MOMENTS`, `zoneClock`,
  `skyPhase`, `isQuietAt`, `StickerGrid`, `removeComment`. The named types behind the signatures (`UsContext`,
  `MomentDef`, `HandoffAction`, `HandoffDraft`, `Occurrence`, `ZoneClock`, `TimeForBoth`, `KeyDateInput`,
  `KeepsakeQuery`, `SkyInput`, `ThanksInput`, `ThanksQuery`) are exported too.
- `keep()` returns a result instead of `void` and takes `depth` / `heavy` so the heavy-content rule can be
  enforced without importing the prompt kit. `giveThanks()` returns the id.
- `sendWave` can also resolve `'too-soon'` and `'no-partner'`. `canHandoff` takes an optional action.
  A seventh handoff, `us-jar` / `new-thanks`, lets a stamp grow into a note.
- `PlaceInfo` gains `followDevice` and `quiet`; `KeyDate` gains `noYear` and the synthesized `fixed`;
  `Thanks` gains `openDay`; `moment` options gain `key` and `n`.
- **One extra collection, `us-common-kit.marks`**, makes keyed moments idempotent across two phones without
  compare-and-set. Raft numbers live in `profile/numbers` because the platform's stats are per member.
- `STICKERS` ships 12 in v1.

### 11.6 Risks

- **Everyone depends on this.** A late or changed signature stalls 18 features. Mitigation: publish types
  first and do not rename after that; add, never change.
- **Comment and reaction volume.** Both are single collections loaded whole and indexed in memory. That is
  fine for years one and two (see the size table); the "later" plan is hash-bucketed collections plus a small
  per-thread summary document.
- **Courtesy seals are not secrets.** Held thanks are hidden by the hook, not by the server. Do not reuse this
  for anything that must be truly private; that is the Seal Kit's strict seal.
- **Clock-based skies.** Without location, dawn and dusk are fixed hours and will be visibly off at high
  latitudes. It is decorative; the times themselves are exact.
- **Quiet-hours estimate.** `held-for-quiet-hours` is the sender's estimate from the default (or mirrored)
  window; the platform decides separately when a push may interrupt.
- **Rule 5 (deliberate presence).** Time-zone changes are asked, not auto-published, unless the member opts in.
  Reviewers should reject any change that adds "seen", "last active" or sky history.

### 11.7 v1 and later

**v1 (must ship):** Who; profile with `ProfileSheet`; key dates store, `nextOccurrence`, `daysTogether`,
`milestones` and the daily milestone check; refs, `RefChip`, handoffs for all seven actions; keepsakes with
refusals; threads (`ThreadButton`, `ThreadSheet`) and reactions; thanks store with holds, `ThanksStamp` and
care currents; sky store and `SkyBadge`; waves with cap, quiet rule, `WaveButton` and `WaveLanding`; the
complete moments table; `TwoSkies` (full and compact) and `timeForBoth`; `SyncWave`; 12 stickers; 8 sky glyphs.

**Later:** the remaining 20 stickers; a richer Two Skies day strip (their day in blocks, overlap finder,
recipient-timed good-morning notes); more handoff targets (`us-wishes` "add to Someday", `us-shelf` "queue
it", `us-dates` "plan this"); a shared `KeyDateSheet` editor; typing indicator and photo comments in threads;
month echoes in `onThisDay` ("a month ago", "half a year ago"); bucketed comment collections with summary
documents; folding old marks into `numbers`; strict server-side reveal for held thanks if the platform adds
conditional reveal.

### 11.8 Changes after the review

Already in the kit's code, written down here so the spec matches: `removeComment`; the key fallback to
`refKey(about)`; marks for every once-only kind; `needsKey`, `markAs`, `feedBare`, `feedGroup`, `icon`; the extra
moment rows and four extra numbers asked for by the features; `giveThanks` with no partner; quiet hours hold push only.

**Still to do in code:**

1. `MomentDef.reason` and the reasons table (4.10). The code sends `reason: kind`, which people see.
2. `tab.treat` gains its feed line, `feedBare` "made it a treat" and icon 🎀 (needed by `us-tab`).
3. `win.cheered` feed line becomes "cheered a win" (one person did it, so "celebrated a win together" misreads).
4. `removeComment` clears the thread notice when it removes my only comment there (4.6).

**For feature authors:** `quiet: true` cancels the reward. `us-ripples` (`ripple.sent`, `ripple.answered`), `us-lists`
(`list.todo-done`) and `us-chat` (`chat.exchange`) pass it on kinds they expect to pay; drop it there, those
kinds have no feed line anyway.
