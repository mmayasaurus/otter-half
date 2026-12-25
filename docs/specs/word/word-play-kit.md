# `word-play-kit` — Play Surface

Kind: kit · Size: L · Priority 1 · Depends on: `word-kit` (types, `checkWord`, lexicon, deep finds) and the
platform (`@/core/ui`, `@/core/fx`, `@/core/sdk`, `@/core/services`, `@/core/nav`, `@/core/registry`).
Lives in `src/kits/word-play-kit/`, public entry `index.tsx`. No manifest, no route.

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/word/_overview.md` (sections 3.1, 3.2, 3.8,
3.9, 4.3, 6.2, 8). Where the overview's sketch in 4.3 and this file differ, this file is the refined contract:
every prop in the sketch is kept with the same name and meaning; everything added here is optional, except
`moduleId` on `useWordEntry` (needed for deep finds and vouching).

Alignment notes for the builder:

- The architect's "sound and haptics through the Game kit" means the platform FX layer, `sfx` and `haptics`
  from `@/core/fx` (PLATFORM section 10). The kit never touches WebAudio or `navigator.vibrate` directly.
- `word-kit` is built in parallel. Code against overview 4.1; re-check `src/kits/word-kit/index.ts` and its
  `README.md` before finishing, and adapt names if they were refined.
- Read `docs/api/ui.md` and `docs/api/fx.md` (when present) for exact props of `Sheet`, `Button`,
  `OtterAvatar`, `Avatar`, `toast`, `useReducedMotion`.

---

## 1. Summary and fantasy

The Play Surface is the feel of letters on the Word Shore: smooth pebble tiles you press, a rope you drag
through a tide pool, a net that says "Already in the net" instead of buzzing at you. Every word game is built
from these parts, so a tile, a mark, a key and a "found by" badge mean the same thing in all thirteen games,
and either partner can pick up any game without relearning it.

It also carries the domain's most couple-shaped moment: when the app says "not a word", one tap asks your
partner to vouch, and their verdict arrives in whatever word game they open next. Because the ask and the
inbox live in this kit, that loop works from day one in every lobby, before The Pocket exists.

---

## 2. Modes and two-player model

A kit has no modes of its own. It supplies the pieces each two-player model needs, and it owns one small
two-phone flow end to end (vouching).

| Need | What the kit provides | Who supplies the data |
|------|-----------------------|-----------------------|
| Local input (typing, rack, trace) | `LetterKeyboard`, `LetterRack`, `TraceGrid`, `useWordEntry`, `useRack` | Local React state; nothing synced by the kit |
| "Who found it" on both phones | `owner` on tiles, `highlights[].owner` on `TraceGrid`, `by` on `FoundWordList`, `OwnerBadge`, `useOwnerStyle` | The feature's synced documents |
| Partner's in-progress trace (optional, realtime) | `TraceGrid` draws a `tone: 'live'` highlight; `TraceEcho` message type | The feature's channel (`useChannel`), throttled by the feature |
| Fair clocks | `RoundTimer`, `useServerCountdown` read `now()` (server-synchronised), so both phones show the same second | `endsAt` from the feature's document or Live kit countdown |
| Calm play | `calm` on `RoundTimer`, `useCalmMode()` | Per-member setting; the feature decides where calm is allowed (never in versus) |
| Vouching, async | `VouchPrompt`, `VouchInbox`, vouch toasts in `WordToastHost` | `word-kit.lexicon` through `useLexicon()` |
| Spoiler-free comparison | `ResultGlyphs`, `resultGlyphText` | Marks from the feature |

### 2.1 The vouch loop on two phones (owned by this kit)

Partners are Sam (asker) and Robin (decider).

1. Sam types `snorfle` in any word game. `useWordEntry` gets `{ ok: false, reason: 'unknown', canVouch: true }`
   and shows the unknown-word toast with a **That's a word!** button.
2. Sam taps it. `WordToastHost` opens `VouchPrompt` in a bottom sheet. Sam taps **Ask Robin to vouch**. The kit
   calls `useLexicon().ask('snorfle', moduleId)` (a plain optimistic write, so it works offline and is
   delivered later), sends at most one inbox notification per 30 minutes (section 7), and confirms with a toast.
   Sam keeps playing; nothing blocks.
3. Robin, now or days later, opens any word game lobby. `VouchInbox` shows "Sam thinks these are words" with
   SNORFLE, the game it was asked in, and two buttons: **Vouch** and **Not this time**. If both phones are
   online the row appears on Robin's phone within about a second of Sam asking.
4. Robin taps **Vouch**. The row shows "Vouched · Undo" for 4 seconds, then the kit calls
   `decide('snorfle', 'vouched')`. From that moment `dict.has('snorfle')` is true on both phones.
5. Sam's phone, if a `WordToastHost` is mounted, shows "Robin vouched for SNORFLE. It's a word on this Raft
   now." once. If Sam is not in a word game, the toast appears the next time one is opened (tracked by
   `lastSeenDecisionAt`, section 5). The activity feed gets one post.
6. A vouched word is never applied retroactively inside a finished round: the kit only changes what
   `checkWord` accepts from now on; features never re-score old rounds.

### 2.2 When the partner is away

- Asks queue as documents; the inbox is patient and never expires an ask.
- Decisions need the server if `decide` uses compare-and-set (it does in the overview). Offline, the row
  returns to its undecided state with the line "You're offline. This will keep." and nothing is lost.
- Not yet paired (`usePartner() === null`): `VouchPrompt` explains that a partner can vouch once they join and
  offers no ask button; `VouchInbox` renders nothing; all other components work with one member.
- Everything else in the kit is local and works offline once the dictionary is cached.

---

## 3. Public API

Import everything from `@/kits/word-play-kit`. Nothing else in the folder is public.

### 3.1 Shared types and small helpers

```ts
import type { Word, MemberId, Mark, CheckRules, CheckResult, Dictionary } from '@/kits/word-kit';

export type TileSize = 'sm' | 'md' | 'lg' | 'fill';   // 32, 44, 56 px squares; 'fill' = fill the parent grid cell
export type TileState = 'idle' | 'picked' | 'locked' | 'ghost';
export type TraceMode = 'adjacent' | 'line';
export type TraceOutcome = 'ok' | 'repeat' | 'bad';
export type ToastKind = 'unknown' | 'repeat' | 'short' | 'rule' | 'deep-find' | 'nice';
export type KeyboardLayout = 'qwerty' | 'abc';

export const MARK_RANK: Readonly<Record<Mark, number>>;            // gone 1, adrift 2, anchored 3
export function strongerMark(a: Mark | undefined, b: Mark | undefined): Mark | undefined;
export function mergeKeyMarks(guesses: readonly string[], marks: readonly Mark[][]): Record<string, Mark>;
export function resultGlyphText(rows: readonly Mark[][]): string;  // '■' anchored, '≈' adrift, '·' gone; rows joined by '\n'
export function tileLabel(p: { letter?: string; mark?: Mark; state?: TileState; ownerName?: string;
  value?: number }): string;                                        // "letter A, anchored, placed by Sam, worth 3"

// Attribution: colour + initial + pattern, never colour alone
export interface OwnerStyle { memberId: MemberId; name: string; color: string; initial: string;
  pattern: 'solid' | 'dashed'; isMe: boolean }
export function useOwnerStyle(): (memberId: MemberId) => OwnerStyle;
export function ownerStyles(members: { id: string; name: string; color: string; joinedAt: number }[],
  meId: string): Record<MemberId, OwnerStyle>;                      // pure; used by the hook and by tests
<OwnerBadge owner={MemberId} size?: 'xs' | 'sm' | 'md' />           // ring in member colour, initial in ink

// Per-member preferences (backed by useMySetting)
export function useWordPrefs(): {
  keyboard: KeyboardLayout; setKeyboard(v: KeyboardLayout): void;
  calm: boolean; setCalm(v: boolean): void;
  confirmTrace: boolean; setConfirmTrace(v: boolean): void;        // true = swipes also wait for a confirm tap
};
export function useCalmMode(): [boolean, (v: boolean) => void];
<WordPrefsSection />   // three labelled controls for a feature's settings sheet (layout, calm, confirm trace)

// One place that maps word events to sound and haptics (all through @/core/fx)
export const wordFx: {
  key(): void; backspace(): void; pick(): void; unpick(): void; shuffle(): void;
  traceStep(stepIndex: number): void; accept(length: number): void;
  reject(reason: 'unknown' | 'repeat' | 'short' | 'rule' | 'bump'): void;
  deepFind(): void; reveal(mark: Mark, index: number): void; vouched(): void;
};
```

`ownerStyles` rules: `initial` is the first letter of the display name, uppercased. If both initials match,
each uses its first two letters ("Sa", "So"); if the names are identical, "1" and "2" by `joinedAt`. `pattern`
is `'solid'` for the member who joined first and `'dashed'` for the second. An unknown member id returns a
neutral style (`color` = the `ink-3` token value, `initial: '?'`, `pattern: 'solid'`).

`mergeKeyMarks` rule: for each letter of each guess take `strongerMark` of what it had and what it gets;
anchored beats adrift beats gone; a later weaker mark never downgrades a key.

### 3.2 Letters and marks

```tsx
<LetterTile letter={string}            // one lowercase letter, 'qu', or '' for an empty slot; shown uppercase ('Qu')
            size?: TileSize             // default 'md'
            mark?: Mark state?: TileState owner?: MemberId value?: number
            onPress?: () => void        // present → renders a <button>; absent → role="img"
            disabled?: boolean index?: number   // index picks one of four pebble outlines; default from the letter
            label?: string />           // overrides the generated aria-label

<WordRow length={number} letters={string[]}   // letters.length <= length; the rest are empty slots
         marks?: Mark[]                 // same length as `length`; when set the row is a finished guess
         active?: boolean               // shows the cursor slot (first empty) with a soft pulse
         shake?: boolean | number       // true, or a counter that re-triggers the wobble each time it changes
         size?: 'sm' | 'md' | 'lg'      // cap; default 'lg'. The row always shrinks to fit its container
         reveal?: boolean               // play the tide-wash when `marks` first appears; default true
         onRevealDone?: () => void
         locked?: number[]              // slot indices drawn in the locked state (given or hinted letters)
         owner?: MemberId label?: string />

<MarkGlyph mark={Mark} size?: 12 | 16 | 20 | 24 />        // default 16; aria-hidden unless `title` is passed
<MarkLegend variant?: 'full' | 'compact' />                // full: glyph + name + meaning; compact: glyph + name
<ResultGlyphs rows={Mark[][]} size?: 12 | 16 maxRows?: number owner?: MemberId caption?: string />
```

`ResultGlyphs` is a picture of a solve with no letters: one row of `MarkGlyph`s per guess. Its aria-label is
generated: "4 guesses. Guess 1: 1 anchored, 2 adrift. Guess 2: … Guess 4: all anchored." With `maxRows`, extra
rows collapse into "+N more". It does not handle hiding or revealing; `word-duo-kit` wraps it for that.

### 3.3 Input components

```tsx
<LetterKeyboard onKey={(ch: string) => void} onEnter={() => void} onBackspace={() => void}
                keyMarks?: Record<string, Mark> dimmed?: string[]      // dimmed = visual only, still pressable
                disabledKeys?: string[]                                 // not pressable (already guessed letters)
                layout?: KeyboardLayout                                 // default: the member's preference
                enterLabel?: string enterDisabled?: boolean             // default label 'Enter'
                onClear?: () => void                                    // long-press on backspace (500 ms)
                disabled?: boolean captureHardware?: boolean />         // physical keys; default true

<LetterRack letters={string[]} picked={number[]}                       // picked = rack indices in pick order
            onPick={(i: number) => void} onUnpick={(i: number) => void}
            onShuffle={() => void} onSubmit={() => void}
            onClear?: () => void values?: number[] minLength?: number  // submit disabled below minLength (default 3)
            submitLabel?: string disabled?: boolean shake?: boolean | number />

export function useRack(letters: readonly string[], random?: () => number): {
  order: string[];                    // letters in display order (pass to LetterRack)
  picked: number[]; word: string;
  pick(i: number): void; unpick(i: number): void; backspace(): void; clear(): void;
  shuffle(): void;                    // permutes only unpicked positions; picked letters keep their slots
};

<TraceGrid size={4 | 5 | 8 | 9 | 10} cells={string[]}                  // size*size entries; 'qu' is one cell
           mode={TraceMode}
           onCommit={(path: number[]) => TraceOutcome | void}          // return value drives the result flash
           highlights?: TraceHighlight[] dimmed?: number[] disabled?: boolean
           minCells?: number                                           // default 3 in 'adjacent', 2 in 'line'
           onPathChange?: (path: number[]) => void                     // every change incl. clear (empty array)
           pathTone?: 'neutral' | 'good' | 'repeat'                    // tint for the path being traced
           concealed?: boolean                                         // stones without letters (pre-round)
           confirmLabel?: (word: string) => string                     // tap-mode confirm button; default 'Catch it'
           label?: string />
export interface TraceHighlight { path: number[]; owner: MemberId; id?: string;
  tone?: 'found' | 'live' | 'hint' }                                   // default 'found'
export interface TraceEcho { path: number[]; done?: TraceOutcome }     // suggested channel message for live paths

// Pure trace logic (also the unit-test surface)
export function isAdjacent(size: number, a: number, b: number): boolean;            // 8 neighbours, a !== b
export function isLegalPath(size: number, mode: TraceMode, path: readonly number[]): boolean;
export function extendPath(size: number, path: readonly number[], cell: number): number[];   // adjacent swipe step
export function linePath(size: number, start: number, end: number): number[] | null;         // exact alignment
export function snapLine(size: number, start: number, dxCells: number, dyCells: number,
  prevDir?: number): { path: number[]; dir: number | null };
export function cellAtPoint(size: number, pitch: number, x: number, y: number, radius?: number): number | null;
export function tapStep(size: number, mode: TraceMode, minCells: number, path: readonly number[], cell: number):
  { path: number[]; commit: number[] | null; bump: boolean };
export function pathLetters(cells: readonly string[], path: readonly number[]): string;
```

### 3.4 Round furniture

```tsx
<FoundWordList items={FoundItem[]} layout={'chips' | 'columns'}
               sort?: 'given' | 'recent' | 'alpha' | 'length'          // default 'given'; 'recent' = reversed
               emptyText?: string max?: number                          // beyond max: one "+N more" chip that expands
               freshWord?: Word                                         // this chip pops in and is scrolled into view
               onWordPress?: (word: Word) => void />
export interface FoundItem { word: Word; by: MemberId; score?: number; deep?: boolean; shared?: boolean }

<RoundTimer endsAt={number}                                             // server ms
            warnAt?: number                                             // seconds left when warning starts; default 10
            onExpire={() => void}                                       // exactly once per endsAt value
            calm?: boolean onFinish?: () => void                        // calm: no clock, a "Done" button instead
            totalMs?: number                                            // enables the tide bar (fraction left)
            paused?: boolean size?: 'sm' | 'md' label?: string />
export function useServerCountdown(endsAt: number | null, opts?: { paused?: boolean }):
  { remainingMs: number; seconds: number; expired: boolean };
export const ROUND_GRACE_MS = 3000;                                     // overview 3.8
export function withinRound(endsAt: number, atMs: number): boolean;     // atMs <= endsAt + ROUND_GRACE_MS

<WordToastHost placement?: 'inline' | 'top' />                          // default 'inline': fills its positioned parent
export function useWordToast(): {
  say(kind: ToastKind, text?: string, opts?: { word?: Word; moduleId?: string; silent?: boolean }): void;
  clear(): void;
};

<VouchPrompt word={Word} moduleId={string} onDone?: () => void compact?: boolean />
<VouchInbox variant?: 'banner' | 'list'                                 // default 'banner' (collapsed until tapped)
            showEmpty?: boolean />                                      // default false: renders nothing when empty
export function useVouchCount(): number;                                // pending asks for me (for lobby badges)

<HowToSheet title={string} steps={{ art?: ReactNode; text: string }[]}
            open={boolean} onClose={() => void}
            legend?: boolean                                            // append <MarkLegend variant="full" />
            footer?: ReactNode />
export function useHowTo(moduleId: string): { open: boolean; show(): void; hide(): void; firstVisit: boolean };
```

### 3.5 `useWordEntry`

```ts
export type FailReason = 'not-letters' | 'too-short' | 'too-long' | 'rule' | 'repeat' | 'unknown';
export type EntryResult = CheckResult
  | { ok: false; word: null; canVouch: false; reason: 'not-ready' | 'empty' };

export interface WordEntryOptions {
  moduleId: string;                                   // for recordFind and vouch asks
  maxLength?: number;                                 // cap for type(); default rules.maxLength ?? 8
  clearOn?: 'ok' | 'always' | 'never';                // default 'ok'
  toasts?: boolean;                                   // default true; false = no toasts (fx still play)
  praise?: boolean;                                   // say('nice') on an accepted word; default false
  recordFinds?: boolean;                              // default true
  messages?: Partial<Record<FailReason, string | ((word: Word | null) => string)>>;   // copy overrides
  onAccept?: (r: Extract<CheckResult, { ok: true }>) => void;
  onReject?: (r: EntryResult) => void;
}

export function useWordEntry(dict: Dictionary | null, rules: CheckRules, opts: WordEntryOptions): {
  value: string; ready: boolean;                      // ready = dict !== null
  type(ch: string): void; backspace(): void; clear(): void; setValue(v: string): void;
  submit(): EntryResult;                              // checks `value`
  submitWord(raw: string): EntryResult;               // checks any string (rack word, traced letters); ignores `value`
  shakeKey: number;                                   // +1 on every rejection; pass to WordRow / LetterRack `shake`
  last: EntryResult | null;
};

// Pure cores, exported for tests
export function typeInto(value: string, ch: string, maxLength: number): { value: string; bumped: boolean };
export function planFeedback(result: EntryResult, ctx: { minLength: number; maxLength: number;
  hasPartner: boolean; opts: WordEntryOptions }):
  { toast: { kind: ToastKind; text: string; vouch: boolean } | null;
    fx: 'accept' | 'reject-unknown' | 'reject-repeat' | 'reject-short' | 'reject-rule' | 'bump';
    clear: boolean; record: boolean };
```

### 3.6 Usage examples

Letter-feedback board (Tide Table, Kelp Code):

```tsx
const { dict } = useDictionary('five');
const entry = useWordEntry(dict, { minLength: 5, maxLength: 5 }, { moduleId: 'word-kelp-code', clearOn: 'ok',
  onAccept: (r) => addGuess(r.word) });
const keyMarks = useMemo(() => mergeKeyMarks(guesses, marks), [guesses, marks]);
return (
  <div className="relative flex h-full flex-col">
    {rows.map((g, i) => <WordRow key={i} length={5} letters={[...g]} marks={marks[i]} />)}
    {!solved && <WordRow length={5} letters={[...entry.value]} active shake={entry.shakeKey} />}
    <WordToastHost />
    <LetterKeyboard onKey={entry.type} onBackspace={entry.backspace} onEnter={entry.submit}
                    onClear={entry.clear} keyMarks={keyMarks} enterDisabled={entry.value.length < 5} />
  </div>
);
```

Trace hunt (Tidepool):

```tsx
const entry = useWordEntry(dict, { minLength: 3, seen: foundSet }, { moduleId: 'word-tidepool', praise: true });
<RoundTimer endsAt={round.endsAt} totalMs={120_000} onExpire={finish} calm={calm && mode !== 'versus'} onFinish={finish} />
<TraceGrid size={4} cells={grid.cells} mode="adjacent" disabled={over} concealed={phase === 'countdown'}
  onCommit={(path) => {
    const r = entry.submitWord(pathLetters(grid.cells, path));
    if (r.ok) { claim(r.word, path); return 'ok'; }
    return r.reason === 'repeat' ? 'repeat' : 'bad';
  }} />
<WordToastHost />
<FoundWordList layout="chips" sort="recent" freshWord={lastWord}
  items={found.map((f) => ({ word: f.word, by: f.by, score: TRACE_SCORE(f.word.length), deep: f.deep }))} />
```

Rack (Flotsam):

```tsx
const rack = useRack(puzzle.letters);
const entry = useWordEntry(dict, { minLength: 3, multiset: puzzle.letters.join(''), seen }, { moduleId: 'word-flotsam' });
<LetterRack letters={rack.order} picked={rack.picked} onPick={rack.pick} onUnpick={rack.unpick}
  onShuffle={rack.shuffle} onClear={rack.clear} shake={entry.shakeKey}
  onSubmit={() => { const r = entry.submitWord(rack.word); if (r.ok) { add(r.word); rack.clear(); } }} />
```

Any lobby:

```tsx
<Screen title="Tidepool" actions={<IconButton label="How to play" icon={HelpCircle} onClick={howTo.show} />}>
  <VouchInbox />
  {/* lobby content */}
  <HowToSheet title="How Tidepool works" steps={STEPS} open={howTo.open} onClose={howTo.hide} />
</Screen>
```

---

## 4. Rules and mechanics

### 4.1 Visual identity (binding)

The look is **shore pebbles and rope**, not a grid of coloured squares and not hexagons.

- **Pebble outline.** Every tile, key cap and pool stone is a soft asymmetric pebble: `border-radius` from one
  of four presets, chosen by `index % 4` (or the letter's char code when no index):
  `34% 30% 36% 28% / 30% 36% 28% 34%`, `30% 36% 28% 34% / 36% 28% 34% 30%`,
  `36% 28% 34% 30% / 28% 34% 30% 36%`, `28% 34% 30% 36% / 34% 30% 36% 28%`.
  Tiles have a 2 px `line` border with a 4 px bottom edge so they look like they sit on sand.
- **Letters** are uppercase Fraunces (`font-display`, weight 600), sized 52% of the tile; `qu` renders "Qu".
- **No hexagons, no honeycomb packing, no row of flat same-size squares in three fills.** Pool stones in
  `TraceGrid` adjacent mode are circles on a square lattice; line-mode cells are borderless letters on a sand
  panel.
- **Colour comes from semantic tokens only**, and each mark differs in fill, outline and an extra shape, so
  the three marks are distinguishable in greyscale and by touch-exploration labels:

| Mark | Fill | Outline | Extra shape | Letter |
|------|------|---------|-------------|--------|
| `anchored` | `primary` (solid) | none | a semicircular **notch** cut from the bottom edge centre (radius 14% of the tile) | `primary-ink` |
| `adrift` | `accent-soft` | 2 px `accent`, all sides | a three-crest **wave** stroke under the letter (2 px, `accent`) | `ink` |
| `gone` | `surface-2` at 70% opacity | none, no bottom edge | a 4 px **dot** under the letter (`ink-3`) | `ink-3` |

  Implementation: notch via `mask-image: radial-gradient(circle at 50% 100%, transparent 0 14%, #000 14.5%)`;
  wave and dot as inline SVG positioned at 78% of the tile height. `MarkGlyph` draws the same three shapes
  without a letter.

- **Tile states** (independent of marks; a mark wins the fill, the state adds its cue):

| State | Look | Label suffix |
|-------|------|--------------|
| `idle` | `surface` fill, `line` border | — |
| `picked` | lifted 4 px, scale 1.05, 2 px `primary` ring, `shadow-pop` | "picked" |
| `locked` | `surface-2` fill with a diagonal hatch (CSS repeating gradient, 12% `ink`), small knot dot top-left | "locked" |
| `ghost` | transparent fill, 2 px dashed `line` border, letter at 35% opacity (or empty) | "empty" or "hidden" |

- **Owner cue** (`owner` set): a 3 px bar along the tile's bottom inside edge in the member's colour, drawn
  solid or dashed per `OwnerStyle.pattern`; at `md`, `lg` and `fill` ≥ 40 px also a corner `OwnerBadge` (`xs`)
  top-right. Text is never placed on a member colour: badges are a `surface` disc, a 2 px ring in the member
  colour (dashed ring for `pattern: 'dashed'`) and the initial in `ink`.
- **Value** (`value` set): the number at bottom-right, Nunito 700, 22% of the tile, `ink-2` (or `primary-ink`
  on an anchored tile).

### 4.2 `LetterTile` and `WordRow`

- Sizes: `sm` 32 px, `md` 44 px, `lg` 56 px, `fill` = 100% of the parent cell with `aspect-ratio: 1`.
- A tile with `onPress` is a `<button>`; when the tile is under 44 px its hit area is extended to 44 × 44 with
  an invisible inset (`::after { inset: -6px }`). `disabled` stops presses and drops opacity to 50%.
- Press feedback: scale 0.94 for 80 ms; `wordFx.pick()` is the caller's job (rack and grid call it), so a bare
  tile makes no sound.
- `WordRow` lays out `length` slots in a CSS grid: `grid-template-columns: repeat(length, minmax(0, cap))`
  where `cap` is the `size` in px; gap 6 px when the resulting tile is ≥ 40 px, else 4 px; the row is centred
  and never overflows (minimum tile 20 px). At 328 px content width: 5 letters → 56 px tiles, 6 → 49, 7 → 42,
  8 → 37. Supported `length`: 2 to 15.
- `active`: the first empty slot pulses its border between `line` and `primary` (1.2 s loop; static `primary`
  border under reduced motion). Only one row should be active per screen.
- `shake`: a horizontal wobble, 3 cycles of ±6 px in 320 ms; under reduced motion the row border flashes `bad`
  for 300 ms instead. A number re-triggers on each change; `true` triggers on mount and on false → true.
- **Tide-wash reveal** (our reveal; no card flip): when `marks` goes from undefined to defined and `reveal`
  is not false, tiles change one by one left to right, 110 ms apart; each dips 6 px with scale 0.94, takes its
  mark at the low point, and returns over 260 ms total. `wordFx.reveal(mark, i)` plays per tile. `onRevealDone`
  fires `(length − 1) × 110 + 260` ms after the start. Reduced motion: all marks crossfade in 120 ms, one
  sound, `onRevealDone` after 120 ms. Rows that mount with `marks` already set do not animate.
- While a reveal is running the row has `aria-busy`; afterwards its label reads the whole guess:
  "Guess: C anchored, R gone, A adrift, N gone, E anchored."

### 4.3 `LetterKeyboard`

Layouts (both fit 360 px; the keyboard spans the full screen width with 6 px side padding and `pb-safe`):

| Layout | Rows | Key size at 360 px | Height |
|--------|------|--------------------|--------|
| `qwerty` | `qwertyuiop` / `asdfghjkl` (centred) / Enter + `zxcvbnm` + Backspace | pitch 34.8 px, visible cap 30.8 × 52 px; Enter and Backspace 1.5 pitches (48.2 px) | 3 × 52 + 2 × 6 + 12 = 180 px |
| `abc` | a–g / h–n / o–u / v–z + Backspace + Enter (a clean 7 × 4 grid) | pitch 49.7 px, visible cap 45.7 × 50 px | 4 × 50 + 3 × 6 + 12 = 230 px |

Pitch is `(width − 12) / columns` and scales up to a maximum keyboard width of 430 px.

Touch-target rule: every key is at least 44 px tall. In `abc` every key is also at least 44 px wide, so `abc`
is the full-size option and is one tap away in settings. `qwerty` keys are narrower than 44 px by necessity
(ten columns in 360 px); this is the kit's one documented exception, mitigated three ways: there are no dead
gaps (a touch resolves to the **nearest key centre** within the keyboard box, rows resolved first by y), a
pop-up balloon shows the pressed letter above the finger for 90 ms (skipped under reduced motion), and
Backspace is always adjacent.

Behaviour:

- Letter keys fire `onKey(ch)` on `pointerdown` (fast typing). Enter and Backspace fire on `pointerup` inside
  the key. A `click` with `event.detail === 0` (screen reader or switch activation) also fires; pointer-caused
  clicks are ignored so nothing fires twice.
- Backspace long-press: after 500 ms calls `onClear` once (if provided) with `haptics.medium()`; without
  `onClear` it repeats `onBackspace` every 90 ms.
- `keyMarks`: a marked key takes the same fill, outline and extra shape as a tile (table in 4.1) at key scale.
  Precedence is the caller's `mergeKeyMarks`; the keyboard renders exactly what it is given.
- `dimmed`: key at 40% opacity, still pressable. If a key is both marked and dimmed the mark wins.
  `disabledKeys`: 30% opacity, struck with a thin diagonal line, not pressable, `aria-disabled`.
- `enterDisabled`: Enter at 50% opacity; pressing it calls nothing and plays `wordFx.reject('bump')`.
- `captureHardware` (default true): a `keydown` listener on `window` maps a–z, Enter and Backspace to the same
  callbacks unless focus is inside an `input`, `textarea`, `select` or `[contenteditable]`, a modifier key is
  held, or the keyboard is `disabled`. Only one mounted keyboard captures (the most recently mounted).
- Sounds: `wordFx.key()` per letter, `wordFx.backspace()` on backspace; Enter is silent (the result speaks).
- Labels: "A", "A, anchored", "A, adrift", "A, gone", "A, not available"; "Enter" (or `enterLabel`);
  "Delete letter".

### 4.4 `LetterRack` and `useRack`

Layout, top to bottom, all inside the lower two thirds of the screen:

1. **Entry line**: `picked.length` tiles in pick order followed by one cursor slot, laid out like `WordRow`
   (cap `md`). Empty state: ghost text "Tap letters to build a word".
2. **The rack**: all letters as pressable `lg`-capped tiles. With 6 or fewer letters: one row. With 7 or 8
   letters at widths under 400 px: two rows (`ceil(n/2)` on top, the rest below, lower row offset by half a
   tile) so every rack tile stays ≥ 44 px (7 letters → 4 + 3 at 56 px; 8 → 4 + 4). A picked letter leaves a
   `ghost` slot in the rack so positions never jump.
3. **Controls** (each ≥ 48 px tall): Shuffle (icon button, "Shuffle letters"), Backspace (icon button,
   "Remove last letter"; long-press = `onClear`), Submit (wide primary button, `submitLabel` default "Catch",
   disabled until `picked.length ≥ minLength`).

Rules:

- Tap a rack tile → `onPick(i)`, `wordFx.pick()`. Tap a tile in the entry line → `onUnpick(i)` for that rack
  index, `wordFx.unpick()`. Backspace → `onUnpick(last picked)`.
- The rack is controlled: it never changes `picked` itself. `useRack` is the standard state holder:
  `pick(i)` ignores an index already picked or out of range; `unpick(i)` removes it wherever it is in the
  order; `backspace()` removes the last; `shuffle()` permutes the letters at unpicked positions among those
  positions (Fisher–Yates with `random`, default `Math.random`; this is display order only, never game state)
  and re-draws if the order is unchanged and at least two distinct unpicked letters exist (up to 5 tries);
  when `letters` changes identity or content the hook resets `order` and `picked`.
- `values[i]` (optional) shows a tile value for rack index `i`, in both the rack and the entry line.
- `shake` wobbles the entry line (same motion as `WordRow`).
- Shuffle animation: tiles slide to their new slots in 180 ms; `wordFx.shuffle()`.

### 4.5 `TraceGrid`

Geometry. The grid is a square as wide as its container (maximum 400 px). `pitch = floor(width / size)`.

| Mode | Sizes | Pitch at 360 px phone | Cell look | Letter size |
|------|-------|-----------------------|-----------|-------------|
| `adjacent` | 4, 5 | 82 px (4×4), 65 px (5×5) inside a 328 px padded column | circular pool stone, diameter 84% of pitch, `surface` fill, 2 px `line` border | 42% of pitch |
| `line` | 8, 9, 10 | 43, 38, 34 px in a full-bleed container (features give it 8 px side margins: 344 px) | no cell border; letters on one `surface` panel with `rounded-card` | 56% of pitch |

Line-mode cells are below 44 px by design (overview 3.9: no pinch-zoom, word search at most 10×10). This is
mitigated by direction snapping, the preview strip, cancel-by-returning, and the two-tap alternative.

Below the grid sits a **preview strip** of fixed height 52 px (so nothing shifts): it shows the letters of
the current path in uppercase (so a finger never hides what is being traced), and in tap mode the buttons
**Clear** and **Catch it**. With no path it shows a tip until the member has committed 12 traces in total
(`traceRounds` in section 5, incremented on every commit): "Swipe through letters, or tap them one by one."
(adjacent) or "Drag along a word, or tap its first and last letter." (line). After that the idle strip is empty.

Pointer handling: one `pointerdown` handler on the grid element with `touch-action: none` and pointer capture;
only the primary pointer is tracked; a second finger is ignored. `pointercancel` clears a swipe path.
Movement samples are interpolated between events every 0.15 pitch (use `getCoalescedEvents()` when present)
so fast swipes do not skip cells.

**Adjacent mode, swipe.**

- `pointerdown` on any cell square starts a candidate path `[c0]`.
- While moving, a cell is *entered* only when the pointer is within `0.36 × pitch` of its centre
  (`cellAtPoint(size, pitch, x, y, 0.36 * pitch)`), which makes diagonals easy: sliding from a stone to its
  diagonal neighbour never clips the stones beside it.
- Each entered cell goes through `extendPath(size, path, cell)`:
  1. same as the last cell → unchanged;
  2. equal to the second-to-last cell → the last cell is removed (backtrack);
  3. already elsewhere in the path → unchanged;
  4. not one of the 8 neighbours of the last cell → unchanged;
  5. otherwise appended. A cell can be used once per path; the maximum length is `size²`.
- `pointerup`: if the gesture entered a second cell it is a swipe: with `path.length ≥ minCells` it commits
  (unless `confirmTrace` is on, in which case the path stays selected with the confirm buttons, exactly like
  a tap path); shorter paths are dropped silently. If no second cell was entered it is a **tap** on `c0`.

**Adjacent mode, tap-by-tap** (`tapStep`; also what button activation by assistive tech runs):

1. No path → path is `[c]`.
2. `c` is the last cell → if `path.length ≥ minCells`, **commit** (this is the confirm tap); if the path is
   one cell, clear it; otherwise bump.
3. `c` is earlier in the path → truncate so `c` becomes the last cell.
4. `c` is a free neighbour of the last cell → append.
5. Otherwise → if the path has one cell, move the start to `c`; if longer, bump (ignored, `wordFx.reject('bump')`)
   so a long path is never lost to a stray tap.

The **Catch it** button commits the same way as rule 2; **Clear** empties the path. A swipe that starts on
the last cell of a tap path continues that path; a swipe that starts anywhere else replaces it.

**Line mode, swipe.**

- `pointerdown` on a cell sets the start. While moving, with `(vx, vy)` the vector from the start cell's
  centre to the pointer in cell units, `snapLine` returns:
  - `hypot(vx, vy) < 0.5` → `[start]`, `dir: null`;
  - otherwise `k = round(atan2(vy, vx) / 45°) mod 8` over directions E, SE, S, SW, W, NW, N, NE
    `(dx, dy) = (1,0) (1,1) (0,1) (−1,1) (−1,0) (−1,−1) (0,−1) (1,−1)`; with **hysteresis**: if `prevDir`
    is set and the current path has 3 or more cells, keep `prevDir` unless the pointer angle is more than
    30° away from it;
  - `steps = round((vx·dx + vy·dy) / (dx² + dy²))`, clamped to `0 … stepsToEdge(start, dir)`;
  - `path = start + i·dir` for `i = 0 … steps`.
- `pointerup`: `path.length ≥ minCells` → commit; a path of one cell counts as a tap. Dragging back onto the
  start cell and lifting cancels.

**Line mode, tap-by-tap.** First tap marks the start (ring plus a small flag glyph). Second tap: the start
again → cancel; a cell where `linePath(size, start, c)` exists with at least `minCells` cells → **commit at
once** (the end tap is the confirm); any other cell → bump, the start stays, and the live region says "Not in
a straight line." `linePath` requires the same row, the same column, or `|Δrow| = |Δcol|`.

**Committing.** `onCommit(path)` is called synchronously with a legal path (`isLegalPath` is always true for
what the grid emits). Its return value drives the flash, after which the path clears:

| Outcome | Flash | Sound |
|---------|-------|-------|
| `'ok'` | rope turns `good`, stones hop in sequence 40 ms apart (220 ms total) | the caller's `useWordEntry` already played accept |
| `'repeat'` | rope turns `ink-3` and wiggles once (200 ms) | already played |
| `'bad'` | rope turns `bad`, shakes and fades (260 ms) | already played |
| nothing returned | rope fades (160 ms) | none |

The grid itself plays only `wordFx.traceStep(n)` as a path grows (rising five-note scale, section 8) and the
bump. Input stays live during a flash; a new `pointerdown` ends the flash early.

**The rope.** The current path is an SVG polyline through cell centres under the letters: round caps and
joins, width 46% of pitch (adjacent) or 78% (line), in `primary` at 35% opacity for `pathTone: 'neutral'`,
`good` for `'good'`, `ink-3` for `'repeat'`. Path cells take the `picked` look.

**Highlights.** Each highlight is a rope in the owner's colour at 28% opacity with a 2 px outline at full
strength; `pattern: 'dashed'` owners get a dashed outline (6 px dash, 5 px gap). An `OwnerBadge` (`xs`) sits
at the outer corner of the highlight's last cell. Tones: `found` as described; `live` (partner tracing right
now) is outline only, no fill, no badge until done; `hint` is a dotted `ink-3` outline with no owner cue.
In line mode highlights are capsules around the straight run. At most 40 highlights are drawn (newest win).
Overlapping highlights simply layer; badges offset by 10 px when two end on the same cell.

**Dimmed cells** render at 40% opacity with an `ink-3` letter and remain selectable ("spent" in the label).
`disabled` stops all input and drops the grid to 70% opacity. `concealed` draws every stone without its
letter and implies `disabled`; letters fade in over 200 ms when it turns off.

`minCells` counts cells, so a `qu` stone counts once here; word length rules belong to `checkWord`.

### 4.6 `FoundWordList`

- **Chips** (shared and co-op lists): wrapping row of pills, 32 px tall, 6 px gaps. Each pill, left to right:
  `OwnerBadge` (`xs`) of the finder, the word (Nunito 700, lowercase, letter-spacing 0.02 em), then optional
  badges and `score` (`ink-2`, tabular numbers). Chips are 32 px tall for density; when `onWordPress` is set
  each chip is a button whose hit area is padded to 44 px tall.
- **Columns** (versus results): two columns, me on the left, partner on the right; header = `Avatar`, name,
  word count and score total (if any item has a score). Rows are plain words with right-aligned scores. A
  `shared` word appears in both columns. With no partner the right column is omitted.
- **Badges.** `deep`: a small droplet-with-ring glyph in `accent`, label "deep find". `shared`: two
  overlapping rings in the two member colours (one solid, one dashed), label "found by both". Neither badge
  uses currency imagery.
- Sorting: `given` keeps the caller's order; `recent` shows the caller's last item first; `alpha` a → z;
  `length` longest first, ties a → z. Duplicate words are the caller's responsibility; the component keys by
  `word + by`.
- `freshWord`: that chip scales 0.6 → 1.08 → 1 in 240 ms and the list scrolls it into view. Reduced motion:
  a 300 ms `primary-soft` background flash.
- Empty: `emptyText` in `ink-3` (default "Nothing in the net yet."). Lists longer than `max` (default 60)
  end with a "+N more" chip that expands the rest in place.
- The list is a `<ul>`; each item's label reads "kelp, found by Sam, 2 points, deep find".

### 4.7 `RoundTimer` and `useServerCountdown`

- `remainingMs = max(0, endsAt − now())` using `now()` from `@/core/sdk`; recomputed every 200 ms, on
  `visibilitychange` and on window focus. `seconds = ceil(remainingMs / 1000)`. Display format `m:ss`.
- `onExpire` fires exactly once for a given `endsAt`, the first time `remainingMs` is 0, including right at
  mount if the time has already passed. Changing `endsAt` to a later value re-arms it. It never fires while
  `calm` or `paused` is true (if `paused` turns off after the end time, it fires then).
- The timer does not pause when the app is backgrounded (overview 3.8). `ROUND_GRACE_MS` and `withinRound`
  let features accept an entry whose timestamp is up to 3 seconds past `endsAt`.
- Look: a **tide line**, a capsule 36 px tall (`md`) or 28 px (`sm`) with the time in Fraunces on the left
  and, when `totalMs` is given, water filling `remainingMs / totalMs` of the capsule with a wavy leading edge
  (`primary-soft`). Without `totalMs` only the time shows.
- Warning phase (`seconds ≤ warnAt`): fill and text switch to `warn`, a small hourglass icon appears (so the
  state is not colour-only), `sfx.play('tick', { volume: 0.4 })` once per second, `haptics.light()` at 3, 2, 1.
  At zero: `sfx.play('whoosh')`.
- `calm`: no time, no fill, no ticks. Shows a floating-otter glyph and "No clock", and, when `onFinish` is
  given, a **Done** pill button (44 px tall) that calls it.
- `paused`: the display freezes with a pause glyph; the feature is responsible for shifting `endsAt`.
- Semantics: `role="timer"`, `aria-label` = `label` or "Time left". A polite live region announces "1 minute
  left", "30 seconds left", "10 seconds left" and "Time" once each.

### 4.8 Toasts

`useWordToast()` works anywhere; it writes to a module-level store. Every mounted `WordToastHost` renders the
store's current toast. With no host mounted, `say` falls back to the platform `toast()` (text only).

- One toast at a time; a new toast replaces the current one, except that a `deep-find` toast cannot be
  replaced by `nice`, `repeat` or `short` during its first 1200 ms (those are dropped).
- Durations: `nice` 1000 ms · `repeat` 1200 · `short` 1200 · `rule` 1600 · `unknown` 1600, or 3500 when it
  carries the vouch button · `deep-find` 2400.
- `say(kind, text?, opts?)`: `text` overrides the default copy (section 6). For `unknown`, passing both
  `opts.word` and `opts.moduleId` adds the **That's a word!** button when the member has a partner and the
  word is not already pending or recently declined (4.9); tapping it opens `VouchPrompt` in a `Sheet` owned
  by the host. `opts.silent` skips the toast's own sound and haptic.
- Sound and haptics per kind (played by `say` unless `silent`): `unknown` → `wordFx.reject('unknown')`;
  `repeat` → `reject('repeat')`; `short` → `reject('short')`; `rule` → `reject('rule')`; `deep-find` →
  `wordFx.deepFind()`; `nice` → nothing (the accept sound already played).
- Placement `inline` (default): the host is `position: absolute; inset-inline: 0; bottom: 8px` inside the
  nearest positioned ancestor, toasts centred, `pointer-events: none` except the button. Features put it in
  the play area just above the keyboard, rack or preview strip. `top`: fixed under the screen header.
- Look: a pill on `surface` with `shadow-pop`, a leading glyph per kind (question-mark pebble, net, short
  ruler, crossed pebble, droplet-with-ring, sparkle) and the text; `deep-find` also shows the member's own
  `OtterAvatar` (24 px). Enter: rise 8 px and fade in 140 ms; exit: fade 120 ms. Reduced motion: fades only.
- The host is an `aria-live="polite"` region (`assertive` for `unknown`), so every toast is announced.
- The host also runs two background jobs while mounted: the vouch-decision watcher (4.9) and the deep-find
  retry queue (4.10).

### 4.9 Vouching

A word is **askable** when all hold: `CheckResult.canVouch` was true; the member has a partner; there is no
lexicon entry for it with status `asked` or `vouched`; if there is a `declined` entry, its `decidedAt` is at
least 7 days old; and the member has fewer than 5 entries with status `asked` of their own.

`VouchPrompt` states (sheet content, or inline card with `compact`):

| State | Shows | Action |
|-------|-------|--------|
| askable | the word in `sm` tiles; "Not in our dictionary. Think it should be?" | **Ask Robin to vouch** (primary) |
| just asked | "Asked. Robin will see it next time they're on the Word Shore." | **Done** → `onDone` |
| already asked | "Robin hasn't decided on this one yet." | **Done** |
| declined under 7 days ago | "Robin passed on this one for now. You can ask again in N days." | **Done** |
| queue full | "Five words are already waiting for Robin. One verdict at a time." | **Done** |
| no partner | "Once your partner joins the Raft, they can vouch for words like this." | **Done** |
| vouched (race) | "It's already a word on this Raft. Try it again." | **Done** |

Asking calls `ask(word, moduleId)`, then the notification step in section 7, then `say`-style confirmation
"Asked Robin to vouch for SNORFLE." Asking is a plain write: it succeeds offline.

`VouchInbox` lists `pendingForMe`, oldest first.

- `banner` (default): one tappable row, "Sam thinks N of these are words" with Sam's `OtterAvatar` holding a
  pebble; tapping expands the list in place. `list`: always expanded.
- Row: the word in `sm` tiles (words over 8 letters shrink like `WordRow`), "asked in Tidepool · 2 h ago"
  (game title from the registry by `askedIn`; if the module is unknown, just the time), and two buttons,
  **Vouch** (primary) and **Not this time** (ghost), each ≥ 44 px tall.
- **Deferred commit with undo.** Tapping either button puts the row in a decided state ("Vouched · Undo" or
  "Not this time · Undo") for 4000 ms. **Undo** restores the row. When the 4 seconds pass, or the component
  unmounts, or the page is hidden, the kit calls `decide(word, status)` once. On `OfflineError` or any other
  rejection the row returns to undecided with "You're offline. This will keep." (or "That didn't save. Try
  again in a moment."). On `ConflictError` the row is simply dropped (the entry changed elsewhere).
- After a successful **Vouch**: `wordFx.vouched()`, a small `celebrate('stars')`, the toast "SNORFLE is now a
  word on this Raft.", and the feed post in section 7. After **Not this time**: no sound, no toast, no feed.
- Empty: renders `null`, or with `showEmpty` a one-line "No words waiting for your verdict."
- `useVouchCount()` returns `pendingForMe.length` for lobby badges.

**Decision watcher** (in `WordToastHost`): for lexicon entries with `askedBy === me`, `decidedAt` set and
`decidedAt > lastSeenDecisionAt` (from the kit's meta document, section 5), show one toast and then merge
`lastSeenDecisionAt = max(decidedAt)`. One entry: "Robin vouched for SNORFLE. It's a word on this Raft now."
or "Robin passed on SNORFLE this time." Several at once: "Robin vouched for 3 of your words." (and, if any
were declined, "… and passed on 1."). This runs at most once per mount plus on live changes.

Ownership note: `word-kit` owns the lexicon documents; this kit calls only `useLexicon()` and never writes
`word-kit.lexicon` directly. The notification and feed side effects are specified here because the overview
gives `word-kit` no UI. If `word-kit`'s final `ask` / `decide` already perform them, remove them here; the
idempotency keys in section 7 are shared so doing both would still post and notify once.

### 4.10 `useWordEntry`

- `type(ch)`: lowercases; accepts exactly one a–z letter, or the two letters `qu` (for `qu` stones and keys);
  anything else is ignored. If the value would exceed `maxLength`, nothing is added and
  `wordFx.reject('bump')` plays (no toast). `setValue(v)` normalises the same way and truncates to `maxLength`.
- `backspace()` removes the last letter (silent at empty). `clear()` empties the value.
- `submit()` is `submitWord(value)`. `submitWord(raw)`:
  1. `dict === null` → `{ ok: false, word: null, canVouch: false, reason: 'not-ready' }`, toast "The dictionary
     is still washing in. One moment." No shake.
  2. `raw` is empty after trimming → `reason: 'empty'`; bump only, no toast.
  3. Otherwise `const r = checkWord(dict, raw, rules)`; the hook adds no rules of its own and applies
     `checkWord`'s own order of precedence. `planFeedback` decides the rest:

| Result | Toast (default copy in section 6) | FX | Clears value (`clearOn: 'ok'`) | Other |
|--------|-----------------------------------|----|--------------------------------|-------|
| `ok` | none, or `nice` when `praise` | `accept(length)` | yes | `onAccept(r)`; deep-find step below |
| `not-letters` | `rule`: "Letters only, a to z." | `reject('rule')` | no | shake |
| `too-short` | `short`, with `rules.minLength` | `reject('short')` | no | shake |
| `too-long` | `rule`: "At most N letters here." | `reject('rule')` | no | shake |
| `rule` | `rule`: `messages.rule` or "That doesn't fit this puzzle." | `reject('rule')` | no | shake |
| `repeat` | `repeat` | `reject('repeat')` | no | shake |
| `unknown` | `unknown`, with the vouch button when `r.canVouch` and the word is askable | `reject('unknown')` | no | shake |

   `clearOn: 'always'` clears after every result (trace and fast rack games); `'never'` leaves clearing to
   the feature. Every rejection increments `shakeKey` and calls `onReject`. `last` holds the latest result.
- The hook does not track found words. `rules.seen` comes from the feature's own state (synced documents
  apply optimistically, so a double tap is rejected as `repeat` by the second check).
- **Deep finds.** When `r.ok && r.deepFind && recordFinds !== false`, the hook calls
  `recordFind(r.word, moduleId)` without awaiting it. When it resolves `{ first: true }`: toast `deep-find`
  ("Deep find! SNORFLE goes in the Pocket."), `wordFx.deepFind()`, the 1-Shell reward and the milestone check
  in section 7. `{ first: false }` → nothing. If it rejects (offline), the pair `{ word, moduleId }` is added
  to a retry queue (memory plus `idb-keyval` key `word-play-kit:pending-finds`, at most 50 entries, duplicates
  ignored); a mounted `WordToastHost` retries the queue whenever `useConnection().online` becomes true and on
  mount, removing entries that resolve (either value) and showing the toast only for `first: true`.
- Rules or dictionary changing between renders take effect on the next submit; the current value is kept.
- The returned functions are stable across renders (safe as props and effect dependencies).

### 4.11 `HowToSheet` and `useHowTo`

- A UI-kit `Sheet` with the title, a numbered vertical list of steps (number in a small pebble, optional
  `art` up to 96 px tall above the text), an optional full `MarkLegend`, the optional `footer`, and a **Got
  it** button. A list, not a carousel: everything is readable by scrolling. 3 to 5 steps recommended.
- `useHowTo(moduleId)`: `firstVisit` is true until the member closes the sheet once; on a first visit `open`
  starts true 400 ms after mount. Stored with `useMySetting('word-play-kit.howto.' + moduleId, false)`.

### 4.12 `wordFx` mapping (all volumes relative to the platform default)

| Call | Sound | Haptic |
|------|-------|--------|
| `key()` | `sfx.play('tap', { volume: 0.5 })` | `haptics.tap()` |
| `backspace()` | `sfx.play('tap', { volume: 0.4, pitch: 0.8 })` | `haptics.tap()` |
| `pick()` / `unpick()` | `sfx.play('place')` / `sfx.play('slide', { volume: 0.5 })` | `haptics.tap()` |
| `shuffle()` | `sfx.play('whoosh', { volume: 0.5 })` | `haptics.light()` |
| `traceStep(n)` | `sfx.tone(f, 0.06)` with `f` = n-th note of 392, 440, 494, 587, 659 Hz, then the same an octave up, capped at the 10th | `haptics.tap()` |
| `accept(len)` | `sfx.play('pop', { pitch: 1 + 0.08 × min(len − 3, 6) })`; `len ≥ 7` → `sfx.play('combo')` instead | `haptics.light()`; `len ≥ 6` → `haptics.success()` |
| `reject('unknown')` | `sfx.play('error', { volume: 0.5 })` | `haptics.error()` |
| `reject('repeat' \| 'short' \| 'rule')` | `sfx.play('tick')` | `haptics.light()` |
| `reject('bump')` | none | `haptics.light()` |
| `deepFind()` | `sfx.play('levelup', { volume: 0.7 })` | `haptics.success()` |
| `reveal(mark, i)` | `sfx.tone(f, 0.08)`: anchored 660 Hz, adrift 520 Hz, gone 330 Hz, each + 12 Hz × i | `haptics.tap()` on anchored only |
| `vouched()` | `sfx.play('success')` | `haptics.success()` |

Currency sounds (`coin`, `pearl`) are never used by the kit.

---

## 5. Data model

The kit holds no game state. Everything a component shows arrives through props; features own their
collections.

Collections this kit writes:

```ts
// word-play-kit.meta/<memberId>   one small document per member, plain merges (optimistic, offline-safe)
interface PlayMeta {
  lastVouchNotifyAt?: number;      // server ms of my last "vouch for this word?" notification (30-minute coalescing)
  lastSeenDecisionAt?: number;     // newest lexicon decidedAt I have been shown a toast for
  traceRounds?: number;            // trace commits I have made, via db.inc; the preview-strip tip hides at 12
}

// word-play-kit.demo/<newId>      written only by the Gallery harness (section 11); never by features
interface DemoEvent { kind: 'word' | 'trace'; word?: string; path?: number[]; by: MemberId; at: number }
```

Shared collections reached only through `word-kit` functions (this kit never calls `db` on them):

| Collection | Access | Through |
|------------|--------|---------|
| `word-kit.lexicon/<word>` | read, ask, decide | `useLexicon()` |
| `word-kit.finds/<word>` | create-if-absent, read count | `recordFind()`, `useFinds()` |

Per-member settings (`useMySetting`): `word-play-kit.keyboard` (`'qwerty'` default), `word-play-kit.calm`
(`false`), `word-play-kit.confirmTrace` (`false`), `word-play-kit.howto.<moduleId>` (`false`). The overview
calls calm mode per device; a member setting follows the person across their devices, which is the closest
platform primitive and is listed as a deviation in the kit README.

Device-local only: the deep-find retry queue in `idb-keyval` (`word-play-kit:pending-finds`).

Privacy and concurrency: no private documents, no sealed documents, and no compare-and-set written by this
kit. The only server-confirmed writes it triggers are `word-kit`'s `decide` and `recordFind`. No channel
traffic is sent by the kit; `TraceEcho` is a type for features that relay a live path on their own channel
(recommended at most 10 messages per second, plus one with `done` on commit or clear).

---

## 6. Content needed

All copy lives in `copy.ts` as one typed object (about 70 strings, written fresh by the builder). Voice:
warm, brief, a little dry, on the couple's side; no exclamation marks except deep finds and big words; never
a scolding. `{partner}` is the partner's display name, words appear in uppercase.

| Group | Quantity | Examples (original; the builder writes the rest in this tone) |
|-------|----------|-----------------------------------------------------------------|
| `unknown` | 3 variants + 1 without vouch | "Not in our dictionary. Think it should be?" · "The dictionary shrugs. Want a second opinion?" · no partner: "Not in our dictionary." |
| `repeat` | 4 | "Already in the net." · "Caught that one earlier." · "That one's already drying on the line." |
| `short` | 2, with `{n}` | "A bit short. {n} letters or more." · "Needs at least {n} letters." |
| `rule` | 4 fixed | "Letters only, a to z." · "At most {n} letters here." · "That doesn't fit this puzzle." |
| `nice`, by length | 2 each for 3, 4, 5, 6, 7, 8+ | 3: "Got it." · 4: "Nice." · 5: "Lovely catch." · 6: "Now that's a word." · 7: "Big one!" · 8+: "What a haul!" |
| `deep-find` | 3 | "Deep find! {WORD} goes in the Pocket." · "{WORD}! Rare one. Pocketed." |
| not ready | 1 | "The dictionary is still washing in. One moment." |
| Vouch prompt and inbox | every string in the 4.9 tables, plus 2 header variants | "Sam thinks these are words" · "Verdicts wanted" |
| Vouch results | 5 | "Robin vouched for SNORFLE. It's a word on this Raft now." · "Robin passed on SNORFLE this time." · "SNORFLE is now a word on this Raft." |
| Mark legend | 3 names + 3 meanings | "Anchored: right letter, right spot." · "Adrift: in the word, wrong spot." · "Gone: not in the word." |
| Trace tips and bumps | 4 | "Swipe through letters, or tap them one by one." · "Not in a straight line." |
| Timer | 6 | "No clock" · "Done" · "30 seconds left" · "Time" |
| Screen-reader templates | about 15 | "letter {L}, {mark}" · "row {r}, column {c}, letter {L}, {n} of {m} in path" · "{word}, found by {name}, {score} points" |
| Empty states | 3 | "Nothing in the net yet." · "Tap letters to build a word" · "No words waiting for your verdict." |

Variant choice: for groups with several variants pick by `hashSeed(word ?? '', kind) % variants.length` so
the same word gets the same line on both phones and tests are deterministic. Never use currency words
(shell, pearl) or the words bee, hive, comb, honey, green, yellow or grey in copy.

Art needed (all inline SVG in `glyphs.tsx`, `currentColor`-driven, original): the three mark glyphs; six
toast glyphs; droplet-with-ring (deep find); twin rings (shared); flag (line start); knot dot (locked);
hourglass and pause; floating otter silhouette (calm); shuffle, backspace and enter may use `lucide-react`.

No word lists, levels or puzzles ship in this kit.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

The kit reports only what belongs to the lexicon and deep finds. Round rewards, stats and "together" moments
are the features' job through `word-duo-kit`'s `wordMoment`.

| Moment | Call | Idempotency key |
|--------|------|-----------------|
| First time the Raft records a deep find (`recordFind` → `first: true`) | `rewards.grant({ feature: moduleId, reason: 'deep find', shells: 1, key })` | `word-kit:find:<word>` |
| Deep-find count reaches 25, 50, 100, 250 or 500 (checked right after a `first: true`, using `useFinds().length`) | `activity.post({ feature: moduleId, text: 'tucked deep find number 50 into the Pocket', icon: '🫧', together: true, key })` | `word-kit:finds:<count>` |
| A word is vouched | `activity.post({ feature: entry.askedIn, text: "vouched for 'snorfle'. It's a word on this Raft now", icon: '🤝', key })` posted from the decider's phone | `word-kit:vouched:<word>` |
| A vouch is asked | `notify.partner({ feature: moduleId, kind: 'nudge', title: 'Vouch for a word?', body, link: link(moduleId, '/'), key })` | `word-kit:vouch-ask:<askerId>` |

Notification rules (overview 6.2: one per 30 minutes, batched):

- On ask, read `lastVouchNotifyAt` from my meta document. If `now() − lastVouchNotifyAt ≥ 30 × 60 000` (or it
  is unset), send the notification and merge the new time; otherwise send nothing (the existing inbox item
  already points at the lobby, and `VouchInbox` is live).
- `body` reflects my pending asks at send time: one → "Sam says SNORFLE is a word."; several → "Sam has 3
  words waiting for your verdict."
- When my `pendingForMe` becomes empty after a decision, the decider's phone calls
  `notify.clear('word-kit:vouch-ask:' + askerId)`.
- No notification is sent for a decision; the asker learns from the toast and the feed.

Never sent: reminders to decide, counts of undecided words on the home screen beyond the lobby badge, or
anything about what the partner typed besides the word they chose to ask about.

Stats: none recorded by the kit. No Pearls are ever requested by the kit.

---

## 8. Juice and delight

- **Pebbles feel pressed.** Tiles squash to 0.94 on press and spring back (`motion`, stiffness 500, damping
  28); picked tiles lift with a slightly larger shadow, as if picked off wet sand.
- **Tide-wash reveal.** A row's marks arrive like a wave running along it (4.2), with three pitches so a
  solve can be heard: a run of high notes is all anchors.
- **The rope sings.** Each stone added to a trace plays the next note of a five-note scale; a long word is a
  small tune, and backtracking plays the previous note.
- **Catch.** An accepted trace hops its stones in order; an accepted rack word flicks its tiles up into the
  entry line's centre before clearing (160 ms).
- **Deep find cameo.** The deep-find toast shows the finder's own otter with a happy mood; the droplet glyph
  drops into the otter's pocket (a 300 ms arc) while `levelup` plays.
- **Vouch cameo.** The inbox banner shows the asker's otter holding up a pebble. On **Vouch**, both otters
  (`AvatarPair`) bump paws with a `celebrate('stars')` burst limited to the row.
- **Calm clock.** In calm mode the timer is an otter floating on its back, bobbing 2 px every 3 s.
- **Keyboard life.** Keys pop a balloon with the letter; a key gaining a mark does a 120 ms settle so the
  eye catches which keys changed after a reveal.
- Under reduced motion every movement above becomes a fade or an instant state change; sounds and haptics
  still follow the device preferences through `@/core/fx`.
- Performance: no layout reads in pointer-move handlers (the grid caches its rect on `pointerdown` and on
  resize); React state changes only when the path changes, not per move event; animations use transforms and
  opacity only.

---

## 9. Accessibility and settings

- **Touch targets.** Every control is at least 44 × 44 px except the two documented, mitigated cases:
  `qwerty` letter keys (30.8 px wide, 52 px tall; `abc` layout is the full-size alternative) and line-mode
  grid cells (34 to 43 px; two-tap alternative, snapping, preview strip). Rack tiles never drop below 44 px.
- **No gesture without a tap alternative.** Swipe trace ↔ tap-by-tap with a confirm; line drag ↔ start tap
  and end tap; long-press clear ↔ repeated Backspace or the Clear button. Nothing needs multi-touch or timing.
- **Never colour alone.** Marks differ by fill, outline and shape (notch, wave, dot); owners by colour,
  initial and solid or dashed pattern; warnings by icon and text; deep and shared badges by shape.
- **Screen readers.** Tiles: "letter A, anchored". Keys: "A, adrift". Grid: `role="grid"` with roving focus
  (arrow keys move, Enter or Space runs the tap-by-tap rules, Escape clears); cell labels "row 2, column 3,
  letter T, 2 of 4 in path"; a polite live region reads the path's letters as it changes ("T, I, D") and the
  outcome ("TIDE, caught", "already in the net", "not a word"). Found words: "kelp, found by Sam, 2 points,
  deep find". Timer and toasts as in 4.7 and 4.8. `ResultGlyphs` has a full text label.
- **Reduced motion** (`useReducedMotion()` from `@/core/fx`): no wobble, hop, balloon, pulse or wave; fades
  of 120 ms or instant changes; the timer fill moves in one-second steps.
- **Text scaling.** Labels, toasts, lists and sheets use relative units and wrap at 200% text size. Letters
  inside tiles and keys scale with their box, not the root font, so grids never overflow.
- **Contrast.** Letters meet 4.5:1 on every mark fill in both themes (verify `primary-ink` on `primary`,
  `ink` on `accent-soft`, `ink-3` on `surface-2`; if `ink-3` fails on a `gone` tile, use `ink-2` at 80%).
- **Focus.** Visible 2 px `primary` focus ring with 2 px offset on every button, key, tile and cell.
- **Hardware keyboards and switches** work through real `<button>`s and `captureHardware`.
- **Settings** (`WordPrefsSection`, placed by each feature in its own settings sheet; values are per member
  and shared by all word games): keyboard layout (QWERTY / A to Z, large keys), calm mode ("No clocks in solo
  and co-op play"), confirm before catching ("Swipes wait for a tap on Catch it").
- Sound, haptics and reduced motion are device preferences owned by the platform; the kit adds no switches
  for them.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs word-play-kit` is clean: no type errors in the kit's files and all unit tests in
   section 11 pass.
2. `index.tsx` exports every name in section 3 and nothing imports from another feature or from a kit other
   than `word-kit`.
3. The three marks are distinguishable in a greyscale screenshot of the Gallery in both themes, and no
   screen shows hexagons or flat three-colour squares.
4. `LetterKeyboard` at 360 px: `qwerty` shows 10 / 9 / 7 + 2 keys with no horizontal scroll and 52 px tall
   keys; `abc` shows a 7 × 4 grid with every key at least 44 × 44 px; a touch in a gap types the nearest key.
5. `mergeKeyMarks(['crane', 'cabin'], …)` keeps a key anchored once it has been anchored, even if a later
   guess marks that letter adrift or gone; the keyboard renders that mark with its shape.
6. A `WordRow` given marks plays the tide-wash once, calls `onRevealDone` after 700 ms for five letters, and
   under reduced motion shows all marks within 120 ms.
7. `LetterRack` with 8 letters at 360 px shows two rows of 56 px tiles; picking leaves ghost slots; Shuffle
   never moves a picked letter; Submit is disabled below `minLength`.
8. `TraceGrid` adjacent 5×5: a diagonal swipe selects only the diagonal stones; sliding back one stone
   removes the last letter; lifting after two stones (with `minCells` 3) commits nothing.
9. `TraceGrid` adjacent tap mode: tapping four neighbouring stones in turn and then the fourth again calls
   `onCommit` exactly once with those four cells in order; tapping a far stone mid-path changes nothing;
   **Clear** empties the path.
10. `TraceGrid` line 10×10: a slightly wobbly diagonal drag snaps to the diagonal and commits a straight
    path; tap start then a non-aligned cell announces "Not in a straight line." and keeps the start; tap start
    then an aligned cell commits.
11. Highlights from two owners are told apart without colour: different initials in the badges and solid
    versus dashed outlines; the same holds for `FoundWordList` chips and tile owner bars.
12. `RoundTimer` shows the same second on two phones given the same `endsAt` (within one tick), calls
    `onExpire` exactly once, calls it immediately when mounted after the end time, and in calm mode shows
    "No clock" with a **Done** button and never expires.
13. `useWordEntry`: an unknown word shakes, keeps the value and shows the vouch button; a repeat says
    "Already in the net."; an accepted word clears the value; with `dict === null` submit says the dictionary
    is still loading and returns `reason: 'not-ready'`.
14. A first-time deep find shows the deep-find toast once, grants one Shell once (same word again on either
    phone grants nothing), and an offline deep find is recorded after reconnecting.
15. **Two-phone scenario** (`node scripts/play.mjs word-play-kit`, Gallery harness): A types a word that is
    not in the dictionary and submits; A sees the unknown toast, taps **That's a word!**, then **Ask … to
    vouch**. B's `VouchInbox` banner appears without a reload; B expands it and taps **Vouch**; after the
    4-second undo window B sees "… is now a word on this Raft." A sees "… vouched for …" and submitting the
    same word again is accepted and appears as a chip with A's badge on **both** phones. Then A commits a
    trace; B sees it as a highlight with A's initial and pattern.
16. Offline on B (network blocked in the harness): tapping **Vouch** returns the row to undecided with the
    offline line; going online and tapping again succeeds.
17. With no partner in the Raft: `VouchPrompt` shows the no-partner state, `VouchInbox` renders nothing, and
    nothing throws.
18. Only one inbox notification is created when A asks for three words within 30 minutes; it is cleared when
    B has decided all three.
19. With a screen reader, a tile reads "letter A, anchored", a key reads "A, adrift", and a traced word and
    its outcome are announced; every interactive element is reachable and operable without swiping.
20. No console errors, no network requests other than `/api`, both themes look right at 360 and 430 px, and
    the kit `README.md` documents the API with examples and lists deviations.

---

## 11. Build notes

**Size:** L, about 2,600 to 3,000 lines including tests and the Gallery.

**Suggested files** (`src/kits/word-play-kit/`):

| File | Contents | Approx. lines |
|------|----------|---------------|
| `index.tsx` | public exports only | 40 |
| `marks.ts` | `MARK_RANK`, `strongerMark`, `mergeKeyMarks`, `resultGlyphText`, `tileLabel` | 90 |
| `owner.ts`, `OwnerBadge.tsx` | `ownerStyles`, `useOwnerStyle`, badge | 110 |
| `prefs.ts`, `WordPrefsSection.tsx` | `useWordPrefs`, `useCalmMode`, settings controls | 90 |
| `fx.ts` | `wordFx` | 70 |
| `copy.ts`, `glyphs.tsx` | all strings and variant picker; inline SVG glyphs | 260 |
| `LetterTile.tsx`, `WordRow.tsx` | tile, row, tide-wash | 280 |
| `MarkGlyph.tsx` | `MarkGlyph`, `MarkLegend`, `ResultGlyphs` | 130 |
| `LetterKeyboard.tsx`, `keyboard.ts` | layouts, nearest-key resolution (pure), component | 260 |
| `rack.ts`, `LetterRack.tsx` | `useRack` reducer (pure core), component | 240 |
| `trace.ts` | all pure trace functions | 220 |
| `TraceGrid.tsx` | pointer handling, rope and highlight SVG, preview strip, grid semantics | 400 |
| `FoundWordList.tsx` | chips and columns | 170 |
| `RoundTimer.tsx`, `countdown.ts` | timer, `useServerCountdown`, `withinRound` | 150 |
| `toast.ts`, `WordToastHost.tsx` | store, host, decision watcher, retry queue | 230 |
| `vouch.ts`, `VouchPrompt.tsx`, `VouchInbox.tsx` | askable rule and notify rule (pure), components | 330 |
| `HowToSheet.tsx` | sheet and `useHowTo` | 100 |
| `entry.ts`, `useWordEntry.ts` | `typeInto`, `planFeedback`, hook | 220 |
| `Gallery.tsx`, `e2e.play.mjs` | harness showing every component with live two-phone demo state | 260 |
| `README.md` | API, examples, deviations, later list | — |

**Pure logic that must have unit tests** (vitest, node environment unless noted):

- `marks.test.ts`: precedence in every order of the three marks; a letter appearing twice in one guess with
  different marks; unmarked letters absent from the result; `resultGlyphText` shape; `tileLabel` combinations.
- `trace.test.ts`: `isAdjacent` on corners, edges and across row wrap (cell 3 and cell 4 on a 4×4 are not
  adjacent); `extendPath` append, backtrack, reuse ignored, non-adjacent ignored; `isLegalPath` for both
  modes, including a repeated cell and a bent line; `linePath` for all 8 directions, misaligned → null, same
  cell → single cell; `snapLine` for each direction, clamping at the grid edge, the 0.5-cell dead zone, and
  hysteresis (a 28° wobble keeps the direction, a 40° turn changes it); `cellAtPoint` radius rule; `tapStep`
  for every numbered rule in both modes, including the commit tap and the protected long path.
- `entry.test.ts`: `typeInto` (non-letters ignored, `qu`, cap and bump); `planFeedback` for all seven
  results plus `not-ready` and `empty`, with `clearOn` in each setting, `praise`, `toasts: false`, message
  overrides, vouch button only when there is a partner.
- `rack.test.ts`: pick, unpick from the middle, backspace, clear; shuffle keeps picked slots fixed and
  preserves the multiset; reset when letters change (deterministic `random`).
- `vouch.test.ts`: askable rule (pending, vouched, declined 6 days ago versus 7, queue of 5, no partner);
  the 30-minute notify rule; decision-watcher message for one, several, and mixed decisions.
- `owner.test.ts`: distinct initials, same initial, identical names, unknown member.
- `countdown.test.ts`: `withinRound` at the boundary; expiry fires once (fake timers).
- `keyboard.test.ts`: nearest-key resolution in gaps and at row edges for both layouts; layout key counts.
- `useWordEntry.dom.test.tsx` (`// @vitest-environment happy-dom`): one end-to-end pass with a stub
  dictionary: type, reject, accept, deep-find recording called once with the module id.

**Order of work:** pure modules and tests first (`marks`, `trace`, `entry`, `rack`, `vouch`, `owner`), then
tile, row and glyphs, keyboard, rack, `TraceGrid`, lists, timer and toasts, vouch components, then the
Gallery and the two-phone script. Until `word-kit` exists, develop against a local test stub of its types in
the test files only; never create files in `src/kits/word-kit/`.

**Gallery harness.** Kits have no route, but the platform expects a kit with UI to ship `e2e.play.mjs`.
Export a default `Gallery` component from `Gallery.tsx` (not from `index.tsx`) that renders every component
and wires a small live demo (a five-letter entry with `useWordEntry`, a 5×5 and a 10×10 `TraceGrid` whose
commits are written to `word-play-kit.demo`, `VouchInbox`, a 60-second `RoundTimer`). Check how
`scripts/play.mjs` mounts kits when you build; if it has no way to open a kit, write
`docs/requests/word-play-kit--kit-gallery-route.md` asking the shell owner for a dev-only route
`/dev/kit/<kit-id>` that mounts `src/kits/<kit-id>/Gallery.tsx`, verify the two-phone scenario through the
first consuming feature that exists, and report exactly what could not be run.

**Risks.**

- *Trace feel on real phones.* The 0.36-pitch entry radius and the 30° hysteresis are starting values; keep
  them as named constants at the top of `trace.ts` and try them with a thumb at 360 px before finishing.
- *Parallel `word-kit`.* Names in overview 4.1 may shift; all `word-kit` calls sit in `vouch.ts`,
  `useWordEntry.ts` and `WordToastHost.tsx` so changes stay local.
- *Double side effects.* If `word-kit` adds notifications or feed posts to `ask` / `decide` / `recordFind`,
  remove the kit's copies (shared keys make an overlap harmless in the meantime).
- *Member colours.* A partner may choose a very light or very dark colour; never set text on it, and give
  ropes a 2 px `ink` at 20% under-stroke so pale colours stay visible on `surface`.
- *Keyboard hit testing* must use the cached keyboard rect, not `elementFromPoint`, to stay fast and to make
  gaps resolve to the nearest key.
- *Tailwind v4 tokens.* Semantic tokens only; `color-mix()` with token variables for the 28% and 35% rope
  fills; no raw hex anywhere except member colours passed in as inline CSS variables.

**v1 (must ship):** every component and hook in section 3, both keyboard layouts, both trace modes with
their tap alternatives, the full vouch loop with deferred undo, the decision watcher, deep-find recording
with the offline retry queue, `WordPrefsSection`, all unit tests, the Gallery and the two-phone script.

If time runs short, cut in this order and say so in the README: (1) the live-tone highlight and `TraceEcho`
type, (2) the otter cameos in toasts and inbox, (3) the columns layout of `FoundWordList` (chips only),
(4) the key balloon. Never cut: tap alternatives, mark shapes, owner patterns, screen-reader labels.

**Later:** drag-to-reorder rack (`@dnd-kit/sortable`); left-handed layout (mirrored rack controls and Enter
on the left); large-print mode (one size step up everywhere, 4×4 and 8×8 grids only); a live "tail" from the
last stone to the finger; a per-device (not per-member) calm switch if the platform adds device-scoped
feature prefs; multi-touch-free "magnifier" for line mode; shareable image of `ResultGlyphs`; a vouch history
view (belongs to The Pocket); haptic patterns per mark if the FX layer grows them.
