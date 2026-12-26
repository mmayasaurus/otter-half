# `pet-calm-kit` — Calm Kit

Kind: kit · Size: M · Priority: 1 · Depends on: `pet-otter-kit` · Used by: `pet-calm` (Still Water),
`pet-rituals` (Tandem), `pet-loom` (Kelp Loom).

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/pet/_overview.md` (section 4.5 is the API
sketch this spec firms up). Where a platform call name here differs from `docs/api/*.md`, the api docs win.
Practice parameters come from `docs/research/pet--genre-landscape.md` section 1.4 and are starting values.

Nothing in this kit is medical or therapeutic advice. All copy frames the tools as a cozy routine.

---

## 1. Summary and fantasy

The Calm Kit is the quiet machinery under every slow moment in the Cove: an otter rising and falling on a
swell while you breathe, a timer that never loses what you did, rain on kelp made out of nothing but filtered
noise, and a card that walks you through one small step at a time. It is stateless and feature-free on purpose,
so Still Water, Tandem and the Kelp Loom can be built at the same time on the same parts. For two people the
kit's one trick is that the swell is a pure function of a shared clock: hand both phones the same start time and
the two otters rise and fall together with no messages passing between them, whether the partners share a sofa
or an ocean.

---

## 2. Modes and two-player model

The kit owns no synced documents and no channels. It supports three shapes of use; the calling feature decides
which one applies and owns any transport.

| Shape | Who is there | What the kit does | What each partner sees |
|---|---|---|---|
| **Solo** | One partner | `BreathPacer` with one otter, local clock, pause allowed | My otter on the swell. Nothing about this reaches the other phone from the kit. |
| **Duet, live** | Both partners, both phones open | `BreathPacer` with two otters and a shared `startAt` (server ms). Each phone computes the same phase from `now() - startAt`. No pause. | On my phone: my otter on the left, my partner's on the right, both riding one swell, identical timing on both phones to within clock skew (about 150 ms or less). |
| **Duet, echo** | One partner now, the other earlier or later | `BreathPacer` with two otters, one listed in `echo`. Local clock, pause allowed. | My otter solid, my partner's otter drawn as a soft echo (55% opacity, dotted outline ring) breathing along. The partner sees nothing live. |

Rules that make two phones agree:

- A duet is fully described by a serialisable **`BreathPlan`** (`patternId`, `seconds`, `gentler`, `skipHolds`,
  `startAt`). The consumer (Tandem) agrees it once, through the Live kit's ready check and synced countdown or a
  synced document it owns, and passes the same values to `BreathPacer` on both phones. The kit sends nothing.
- In a live duet the pace controls (gentler, no holds) are locked and hidden: pace is part of the plan. Cue
  choices (sound, haptics, words) stay per phone.
- `startAt` should be at least 3000 ms in the future when the pacer mounts; the pacer shows a countdown until
  then. A phone that mounts late joins mid-breath at the correct phase.
- If one partner backgrounds the app or drops offline, their clock simply keeps running; on return they are in
  the same phase as the other phone. The other partner's pacer never stalls, never shows an error and never
  shows "waiting".
- If the consumer learns the partner has gone (presence), it may move their id into `echo`; the otter
  cross-fades to the echo look over 600 ms. The kit never decides this itself.

Partner away: every export works with no partner, no network and no pairing. `now()` from the SDK falls back to
the local clock offline; sessions, breathing, steps and soundscapes all run. Nothing in the kit reads presence.

Privacy: the kit writes only device-local preferences. It never reports what was done, for how long, or that
anything was stopped early. Consumers follow the Cove rule "show presents, never gaps".

---

## 3. Public API

Entry: `src/kits/pet-calm-kit/index.ts`. Everything below is exported from it; nothing else is public.
`MemberId` is `string` and `ServerTime` is epoch ms from `now()` in `@/core/sdk` (import the aliases from
`@/kits/pet-otter-kit` if it exports them, otherwise declare them in `types.ts`).

### 3.1 Breath

```ts
export type BreathPatternId = 'even-tide' | 'long-ebb' | 'four-corners' | 'lullaby-count' | 'double-sip';
export type BreathPhaseKind = 'in' | 'top-up' | 'hold' | 'out' | 'rest';   // hold = pause full, rest = pause empty
export type BreathBasis = 'well-studied' | 'promising' | 'traditional';
export type BreathIntent = 'settle' | 'focus' | 'sleep' | 'lift';

export interface BreathPhase { kind: BreathPhaseKind; seconds: number }
export interface BreathPattern {
  id: BreathPatternId;
  name: string; blurb: string;
  phases: BreathPhase[];
  basis: BreathBasis; basisNote: string;      // both shown in the UI, always together
  intents: BreathIntent[];
  maxCycles?: number;                         // lullaby-count: 4
  words?: Partial<Record<BreathPhaseKind, string>>;   // overrides for PHASE_WORDS
}

export const PATTERNS: BreathPattern[];                       // the five, in the order of the union above
export const DEFAULT_PATTERN_ID: BreathPatternId;             // 'even-tide'
export function getPattern(id: BreathPatternId): BreathPattern;
export function patternsFor(intent: BreathIntent): BreathPattern[];     // ordered, see 4.1
export const BASIS_LABEL: Record<BreathBasis, string>;        // 'Well-studied' | 'Promising' | 'Traditional'
export const PHASE_WORDS: Record<BreathPhaseKind, { word: string; sub?: string }>;
export const BREATH_LENGTHS: number[];                        // [60, 180, 300]
export function lengthsFor(p: BreathPattern, opts?: PaceOpts): { seconds: number; label: string }[];

export interface PaceOpts { gentler?: boolean; skipHolds?: boolean }
export function effectivePhases(p: BreathPattern, opts?: PaceOpts): BreathPhase[];   // after skipHolds, then scaling
export function cycleMs(p: BreathPattern, opts?: PaceOpts): number;

export interface BreathFrame {
  phase: BreathPhase;          // from effectivePhases (scaled seconds)
  index: number;               // index into effectivePhases
  progress: number;            // 0..1 inside the phase; 0 at its first instant
  cycle: number;               // 0-based
  lungs: number;               // 0..1, for animation
  phaseRemainingMs: number;
  ended: boolean;              // true once maxCycles (or opts.cycles) is used up
}
export function breathClock(p: BreathPattern, opts?: PaceOpts & { cycles?: number }): (elapsedMs: number) => BreathFrame;

export interface BreathPlan {                // JSON-safe; consumers may store or send it
  patternId: BreathPatternId; seconds: number; gentler: boolean; skipHolds: boolean;
  startAt?: ServerTime;
}
export function planBreath(plan: BreathPlan): { cycles: number; cycleMs: number; totalMs: number };

export interface BreathCues { sound: boolean; haptics: boolean; words: boolean }
export interface BreathSummary {
  seconds: number;             // seconds actually breathed on this phone (lead-ins and pauses excluded)
  cycles: number;              // full cycles finished on this phone
  completed: boolean;
  counted: boolean;            // seconds >= countAfterSec
  minutes: number;             // for logCare, see 4.4
  patternId: BreathPatternId; gentler: boolean; skipHolds: boolean; duet: boolean;
}
export interface BreathPacerProps {
  pattern: BreathPattern;
  seconds: number;                         // requested length; real length comes from planBreath
  gentler?: boolean; skipHolds?: boolean;  // initial pace; solo users may change it in the cue sheet
  startAt?: ServerTime;                    // present = live duet: shared clock, no pause, pace locked
  otters?: MemberId[];                     // 1 or 2; default [me]. First is drawn left.
  echo?: MemberId[];                       // subset of otters drawn as a soft echo
  cues?: BreathCues;                       // controlled; omit to read and persist local prefs
  onCuesChange?(next: BreathCues): void;
  onPaceChange?(next: Required<PaceOpts>): void;
  controls?: 'full' | 'minimal' | 'none';  // default 'full'; see 4.3
  keepAwake?: boolean;                     // default true
  countAfterSec?: number;                  // default 30
  resumeKey?: string;                      // enables leftover recovery, see 4.4
  onProgress?(f: BreathFrame & { elapsedSec: number }): void;   // at most 4 calls a second
  onDone(summary: BreathSummary): void;    // called exactly once
  className?: string;
}
export function BreathPacer(props: BreathPacerProps): JSX.Element;
export function BasisChip(props: { pattern: BreathPattern; expanded?: boolean }): JSX.Element;  // label + basisNote
```

### 3.2 Sessions

```ts
export interface SessionRecord {            // plain data; the pure maths in 4.4 works on this
  startedAt: number; plannedMs: number;     // plannedMs 0 = open-ended
  pausedAt: number | null; pausedMs: number; stoppedAt: number | null;
}
export function startRecord(nowMs: number, plannedSec: number): SessionRecord;
export function pauseRecord(r: SessionRecord, nowMs: number): SessionRecord;
export function resumeRecord(r: SessionRecord, nowMs: number): SessionRecord;
export function stopRecord(r: SessionRecord, nowMs: number): SessionRecord;
export function recordElapsedMs(r: SessionRecord, nowMs: number): number;
export function summarise(r: SessionRecord, nowMs: number, countAfterSec: number,
  endedBy: SessionSummary['endedBy']): SessionSummary;

export interface SessionSummary {
  elapsedSec: number; plannedSec: number;
  completed: boolean; counted: boolean; minutes: number;
  endedBy: 'finished' | 'stopped' | 'left' | 'recovered';
  startedAt: ServerTime; endedAt: ServerTime;
}
export function useSession(opts: {
  plannedSec: number;                       // 0 = open-ended (listening, stopwatch)
  countAfterSec?: number;                   // default 30
  keepAwake?: boolean;                      // default false
  whenHidden?: 'continue' | 'pause';        // default 'continue'
  resumeKey?: string;
  onTick?(elapsedSec: number): void;        // once per whole second while running
  onFinish(summary: SessionSummary): void;  // exactly once per start()
}): {
  state: 'idle' | 'running' | 'paused' | 'done';
  elapsedSec: number; remainingSec: number | null; progress: number | null;   // null when open-ended
  autoPaused: boolean;                      // paused because the page was hidden
  summary?: SessionSummary;                 // set when done
  elapsedMs(): number;                      // live read for rAF-driven visuals
  start(): void; pause(): void; resume(): void; stop(): void;
};
export function takeLeftover(resumeKey: string): SessionSummary | null;   // see 4.4
export function useWakeLock(active: boolean): { supported: boolean; held: boolean };
export function toCare<K extends string>(s: { counted: boolean; minutes: number },
  base: { kind: K; source: string; refId?: string; together?: boolean }):
  { kind: K; source: string; refId?: string; together?: boolean; minutes: number } | null;   // null when not counted
```

### 3.3 Sound

```ts
export type SoundscapeId = 'swell' | 'drizzle' | 'grotto' | 'fogbell' | 'reed-wind' | 'night-glimmer';
export interface SoundscapeDef {
  id: SoundscapeId; name: string; blurb: string; icon: string;      // one emoji
  layers: { id: string; name: string; gain: number }[];             // default gains 0..1
}
export const SOUNDSCAPES: SoundscapeDef[];      // only the ones built; v1: swell, drizzle
export const STOP_AFTER_OPTIONS: number[];      // [300, 900, 1800, 3600] seconds

export function useSoundscape(): {
  status: 'idle' | 'starting' | 'playing' | 'fading' | 'blocked' | 'muted';
  playing?: SoundscapeId;
  volume: number;                               // 0..1
  stopAt?: ServerTime; remainingSec?: number;
  layers: Record<string, number>;               // gains of the playing soundscape
  play(id: SoundscapeId, opts?: { volume?: number; fadeSec?: number; stopAfterSec?: number | null }): void;
  setVolume(v: number): void;
  setLayer(layerId: string, gain: number): void;
  setStopAfter(sec: number | null): void;
  stop(fadeSec?: number): void;
};
export function SoundscapeBar(props: { compact?: boolean; only?: SoundscapeId[]; defaultId?: SoundscapeId }): JSX.Element;
```

### 3.4 Guided steps, safety, cues, prefs

```ts
export type CalmCueKind = 'in' | 'top-up' | 'out' | 'hold' | 'done' | 'tick';
export function calmCue(kind: CalmCueKind, opts?: { sound?: boolean; haptics?: boolean; volume?: number }): void;

export interface StepSegment { label: string; seconds: number; cue?: CalmCueKind }
export interface StepCardProps {
  title: string; body: string;
  seconds?: number;                        // one timer ring; shorthand for timeline [{ label: '', seconds }]
  timeline?: StepSegment[];                // e.g. squeeze 5 s, then let go 15 s
  alt?: { label: string; body: string };   // "Seated version"
  altOn?: boolean; onAltChange?(on: boolean): void;    // controlled by StepDeck; uncontrolled otherwise
  onNext(): void; onSkip?(): void; onBack?(): void;
  otterPose?: OtterPose; otterFace?: OtterFace;        // from pet-otter-kit; default 'sit' / 'calm'
  otterMemberId?: MemberId;                // + whose otter; default whoever holds the phone
  step?: { index: number; total: number };             // progress dots and "2 of 7"
  autoStart?: boolean;                     // default true: the ring starts 800 ms after the card appears
  autoAdvance?: boolean;                   // default false: call onNext 800 ms after the ring ends
  nextLabel?: string;                      // default 'Next'
  cues?: { sound: boolean; haptics: boolean };         // default: local breath cue prefs
  children?: React.ReactNode;              // slot under the body (chips, a text field)
}
export function StepCard(props: StepCardProps): JSX.Element;

export interface StepDef {
  id: string; title: string; body: string;
  seconds?: number; timeline?: StepSegment[];
  alt?: { label: string; body: string };
  otterPose?: OtterPose; skippable?: boolean;          // default true
}
export interface DeckSummary extends SessionSummary { stepsDone: string[]; stepsSkipped: string[] }
export function StepDeck(props: {
  steps: StepDef[];
  safety?: 'breath' | 'stretch' | 'general';           // shows a compact SafetyNote above the first card
  autoAdvance?: boolean; keepAwake?: boolean; countAfterSec?: number; resumeKey?: string;
  otterMemberId?: MemberId;                // + handed to every card
  renderExtra?(step: StepDef, index: number): React.ReactNode;    // fills StepCard children
  onDone(summary: DeckSummary): void;      // exactly once: last step finished, or the deck was left
  onExit?(): void;                         // shows a "Finish here" control when present
}): JSX.Element;

export function SafetyNote(props: { kind: 'breath' | 'stretch' | 'general'; compact?: boolean }): JSX.Element;

export interface BreathPrefs {
  patternId: BreathPatternId; seconds: number; gentler: boolean; skipHolds: boolean;
  cues: BreathCues; cueVolume: number;
}
export function useBreathPrefs(): [BreathPrefs, (patch: Partial<BreathPrefs>) => void];
```

Dev aid: `export const loadCalmKitDemo: () => Promise<{ default: React.ComponentType }>` lazy-loads
`Demo.tsx`, a gallery of every component (see section 11).

### 3.5 Usage examples

Solo breath in Still Water:

```tsx
const [prefs, setPrefs] = useBreathPrefs();
const pattern = getPattern(prefs.patternId);
<BreathPacer
  pattern={pattern} seconds={prefs.seconds} gentler={prefs.gentler} skipHolds={prefs.skipHolds}
  resumeKey="pet-calm.breath"
  onPaceChange={(p) => setPrefs(p)}
  onDone={async (s) => {
    const input = toCare(s, { kind: 'breath', source: 'pet-calm', refId: s.patternId });
    if (input) setResult(await logCare(input));      // logCare and CareToast come from pet-cove-kit
    nav.go('/breath/done', { replace: true });
  }}
/>
```

Live duet in Tandem (both phones run the same code with the same plan):

```tsx
// plan was agreed through the Live kit: startAt = the synced countdown's zero, at least 3 s ahead
<BreathPacer
  pattern={getPattern(plan.patternId)} seconds={plan.seconds}
  gentler={plan.gentler} skipHolds={plan.skipHolds} startAt={plan.startAt}
  otters={[me.id, partner.id]} echo={partnerLive ? [] : [partner.id]}
  onDone={(s) => finishDuet(s)}
/>
```

Focus timer in the Kelp Loom:

```tsx
const session = useSession({
  plannedSec: 25 * 60, keepAwake: false, whenHidden: 'continue', resumeKey: 'pet-loom.focus',
  onTick: (sec) => setRows(Math.floor(sec / 150)),
  onFinish: (s) => weave(s),                     // called on finish, on stop and on leaving
});
// on the loom's first screen: const earlier = takeLeftover('pet-loom.focus'); if (earlier) weave(earlier);
```

Grounding as a deck:

```tsx
<StepDeck steps={SENSE_STEPS} safety="general" resumeKey="pet-calm.ground"
  onDone={(d) => { const c = toCare(d, { kind: 'grounding', source: 'pet-calm', refId: 'sense-sweep' }); if (c) logCare(c); }}
  onExit={() => nav.back()} />
```

Sound under any calm screen:

```tsx
<SoundscapeBar compact defaultId="drizzle" />
```

---

## 4. Rules and mechanics

### 4.1 Patterns

| id | Name | Phases (seconds) | Cycle | Breaths a minute | basis | intents | Cap |
|---|---|---|---|---|---|---|---|
| `even-tide` | Even Tide | in 5.5, out 5.5 | 11 s | 5.45 | `well-studied` | settle, focus | none |
| `long-ebb` | Long Ebb | in 4, out 6 | 10 s | 6 | `promising` | settle, sleep | none |
| `four-corners` | Four Corners | in 4, hold 4, out 4, rest 4 | 16 s | 3.75 | `traditional` | focus | none |
| `lullaby-count` | Lullaby Count | in 4, hold 7, out 8 | 19 s | 3.16 | `traditional` | sleep | 4 cycles |
| `double-sip` | Double Sip | in 2, top-up 1, out 6 | 9 s | 6.67 | `promising` | settle, lift | none |

- Even Tide is `DEFAULT_PATTERN_ID` and the first entry for every intent it lists.
- `patternsFor` order: settle → even-tide, long-ebb, double-sip · focus → even-tide, four-corners ·
  sleep → long-ebb, lullaby-count · lift → double-sip. There is deliberately no fast or forceful pattern.
- Pattern invariants (unit-tested over all five patterns and all four `PaceOpts` combinations): the first phase
  is `in`; there is exactly one `out`; `top-up` appears only directly after `in`; the cycle is at least 6000 ms
  (never faster than 10 breaths a minute).
- `lengthsFor`: patterns without a cap return 1, 3 and 5 minutes (`'1 min'`, `'3 min'`, `'5 min'`).
  Lullaby Count returns one entry, `seconds = 4 × cycle` (76 at normal pace), label `'4 rounds'`.
- Lullaby Count ends itself after 4 cycles. A consumer may offer "Once more" at most once in a visit (8 rounds
  in total) and then suggests Even Tide instead.

### 4.2 `effectivePhases`, `breathClock`, `planBreath`

`effectivePhases(p, opts)`:

1. If `skipHolds`, drop every phase of kind `hold` or `rest`.
2. Scale each remaining phase by 0.75 if `gentler`, else 1.
3. Duration in ms is `Math.round(seconds × scale × 1000)`; the returned `seconds` is that ms value / 1000.

Resulting cycles in ms (normal · gentler · no holds · gentler and no holds): Even Tide 11000 · 8250 · 11000 ·
8250; Long Ebb 10000 · 7500 · 10000 · 7500; Four Corners 16000 · 12000 · 8000 · 6000; Lullaby Count 19000 ·
14250 · 12000 · 9000; Double Sip 9000 · 6750 · 9000 · 6750.

`breathClock(p, opts)` precomputes the effective phases and returns a pure function of `elapsedMs`:

- `elapsedMs < 0` is treated as 0.
- `cycle = Math.floor(elapsedMs / cycleMs)`; position `t = elapsedMs - cycle × cycleMs`. Phases own half-open
  intervals `[start, end)`: at exactly a boundary the frame belongs to the **next** phase with `progress = 0`.
- `progress = (t - phaseStart) / phaseMs`; `phaseRemainingMs = phaseEnd - t`.
- Cycle limit `limit = opts.cycles ?? p.maxCycles`. When `limit` is set and `elapsedMs >= limit × cycleMs` the
  frame is frozen: last phase, `progress = 1`, `lungs = 0`, `cycle = limit - 1`, `phaseRemainingMs = 0`,
  `ended = true`. Otherwise `ended = false` and the clock runs forever.
- `lungs`: each phase has a start level and an end level; inside the phase
  `lungs = from + (to - from) × (1 - cos(π × progress)) / 2`.
  - `in`: from 0 to 1, or to **0.8** when the next phase is `top-up`.
  - `top-up`: from 0.8 to 1.
  - `hold`: 1 to 1. `rest`: 0 to 0. `out`: 1 to 0.
  The curve is continuous everywhere, including across the cycle wrap, and has zero slope at every phase edge
  (so the two sips of Double Sip read as two distinct lifts).

Reference values for tests (normal pace unless stated):

| Pattern | elapsedMs | kind | index | progress | cycle | lungs |
|---|---|---|---|---|---|---|
| even-tide | 0 | in | 0 | 0 | 0 | 0 |
| even-tide | 2750 | in | 0 | 0.5 | 0 | 0.5 |
| even-tide | 5499 | in | 0 | 0.9998 | 0 | > 0.999 |
| even-tide | 5500 | out | 1 | 0 | 0 | 1 |
| even-tide | 11000 | in | 0 | 0 | 1 | 0 |
| even-tide, gentler | 4125 | out | 1 | 0 | 0 | 1 |
| four-corners | 4000 | hold | 1 | 0 | 0 | 1 |
| four-corners | 12000 | rest | 3 | 0 | 0 | 0 |
| four-corners, skipHolds | 4000 | out | 1 | 0 | 0 | 1 |
| lullaby-count | 11000 | out | 2 | 0 | 0 | 1 |
| lullaby-count | 76000 | out | 2 | 1 | 3 | 0, `ended` |
| lullaby-count, gentler | 57000 | out | 2 | 1 | 3 | 0, `ended` |
| double-sip | 2000 | top-up | 1 | 0 | 0 | 0.8 |
| double-sip | 3000 | out | 2 | 0 | 0 | 1 |
| double-sip, gentler | 2250 | out | 2 | 0 | 0 | 1 |

`planBreath(plan)`: `cycles = max(1, Math.round(seconds × 1000 / cycleMs))`, then capped at `maxCycles` when
the pattern has one; `totalMs = cycles × cycleMs`. A session therefore always ends on the end of an out-breath.

| Pattern | 60 s | 180 s | 300 s |
|---|---|---|---|
| even-tide | 5 cycles, 55 s | 16, 176 s | 27, 297 s |
| long-ebb | 6, 60 s | 18, 180 s | 30, 300 s |
| four-corners | 4, 64 s | 11, 176 s | 19, 304 s |
| lullaby-count | 3, 57 s | 4, 76 s (capped) | 4, 76 s (capped) |
| double-sip | 7, 63 s | 20, 180 s | 33, 297 s |
| even-tide, gentler | 7, 57.75 s | 22, 181.5 s | 36, 297 s |

### 4.3 `BreathPacer`

Layout (fills its container; minimum height 320 px; portrait 360 to 430 px wide):

- **Scene** (top, flexible): an SVG with `viewBox="0 0 360 320"`. A band of water whose surface sits at y = 214
  when `lungs = 0` and y = 154 when `lungs = 1` (60 units of travel). The surface is a gentle ripple,
  `y(x) = base - 5 × sin(2π × 1.5 × x / 360 + 0.6 × tSeconds)`. Two faint dashed lines mark the crest (y = 154)
  and the trough (y = 214) so the eye can see where the swell is heading. Three kelp fronds sway at the edges.
  Otters float on the surface: one otter at x = 180 (size 132), two otters at x = 124 and x = 236 (size 108).
  Otters use `pose="breathe"`, `face="calm"` and the otter kit's `breath` prop. With two solid otters use
  `<OtterPair scene="raft-up" order="me-first" faces={['calm', 'calm']} breath={…} />`, centred at x = 180, so they float
  paw to paw with me on the left (not the `side-by-side` scene: that one sits on a log, out of the water); an echo otter is a separate `Otter` at 55% opacity
  inside a dotted ring.
- **Words** (below the scene, when `cues.words`): the phase word in display type, an optional sub line, a thin
  progress bar for the phase and the whole seconds left in the phase (`Math.ceil(phaseRemainingMs / 1000)`).
- **Session progress**: a thin bar across the top of the scene, `clockMs / totalMs`. Its accessible label is
  "About N minutes left" (or "Less than a minute left"). No digital clock.
- **Controls** (bottom, thumb zone):
  - `'full'`: primary button (Begin / Pause / Resume), ghost button "Finish here" once breathing has started, and
    a "Cues" icon button opening a bottom sheet with three switches (Sound, Vibration, Words), a cue volume
    slider and, in solo and echo only, two switches: "Gentler pace" and "No holds" (the latter only for patterns
    that have a `hold` or `rest`).
  - `'minimal'`: the primary button and "Finish here" only.
  - `'none'`: no buttons. The consumer must set `startAt`, or the pacer auto-begins on mount with haptic and
    words cues only until a tap on the scene unlocks sound.

Solo and echo state machine: `ready` → `lead-in` → `breathing` ⇄ `paused` → `done`.

- `ready`: pattern name, `BasisChip`, a compact `SafetyNote kind="breath"`, otter at low water, "Begin". The tap
  on Begin is the user gesture that unlocks audio.
- `lead-in`: 3000 ms. Words read "Settle in" with 3, 2, 1. Lungs stay at 0. No cue sounds.
- `breathing`: `clockMs = bankedCycles × cycleMs + (now - segmentStartedAt)`. The frame is
  `breathClock(pattern, pace)(clockMs)`. The session ends when `clockMs >= plannedCycles × cycleMs`.
- `paused` (Pause button, or the page was hidden for any length of time): `bankedCycles = floor(clockMs /
  cycleMs)`; breathed time stops counting. The scene shows the otter resting at low water and "Paused. Pick up
  on the next breath in." Resume runs a 1500 ms lead-in and then restarts the **current cycle** from its
  in-breath. Nothing is auto-resumed after the page returns.
- Changing "Gentler pace" or "No holds" while breathing banks the finished cycles, recomputes
  `plannedCycles = bankedCycles + max(1, round(remainingMs / newCycleMs))` (still capped by `maxCycles`),
  fires `onPaceChange`, and restarts the current cycle after a 1500 ms lead-in.
- "Finish here" ends at once: `completed = false`, everything breathed so far is in the summary.
- `done`: `calmCue('done')`, `onDone(summary)` once, then a still end frame (otters `face="content"`, one closing
  line from 6.4) stays until the consumer replaces the pacer.

Live duet (`startAt` present): `waiting` → `breathing` → `done`.

- `waiting` while `now() < startAt`: both otters at low water, words read "Starting together in N". If audio
  is still locked, a line reads "Tap anywhere for sound."
- `breathing`: `clockMs = now() - startAt`. No pause, no pace switches. A hidden page keeps counting; on return
  the pacer shows the correct phase at once.
- The primary button is replaced by "Step out", which ends the session on this phone only.
- If `now() >= startAt + totalMs` at mount: render the end frame and call `onDone` with `seconds: 0,
  cycles: 0, completed: false, counted: false`.
- Rendered lungs follow the computed value through a light smoothing (`shown += (target - shown) × 0.25` per
  frame) so a clock re-sync never makes the swell jump.

Summary rules:

- `seconds`: floor of the ms spent in `breathing` on this phone (solo: lead-ins and pauses excluded; duet:
  from `max(startAt, mountedAt)` to the end or to "Step out").
- `cycles`: solo and echo, `bankedCycles` plus the cycles of the final segment; duet,
  `floor(secondsMs / cycleMs)`.
- `completed`: solo and echo, the planned cycles were reached; duet, the end was reached and this phone joined
  no later than one cycle after `startAt`.
- `counted = seconds >= countAfterSec`; `minutes` as in 4.4.
- If the pacer unmounts while `breathing` or `paused`, `onDone` is called from the cleanup with what was done
  (`completed = false`). With a `resumeKey`, a killed page is covered by `takeLeftover`.

Cues, fired when the frame's `(cycle, index)` changes and the new phase began less than 300 ms ago (so nothing
stale fires after a stall or a hidden page):

| Phase kind | `calmCue` | Words (default) |
|---|---|---|
| `in` | `'in'` | "Breathe in" |
| `top-up` | `'top-up'` | "One more sip" |
| `hold` | `'hold'` | "Pause softly" · sub "or keep flowing" |
| `out` | `'out'` | "Breathe out" |
| `rest` | `'hold'` | "Rest here" · sub "or keep flowing" |

Double Sip overrides: `in` "Sip in through your nose", `out` "Long, slow out through your mouth".
Each cue channel is independent: sound needs `cues.sound` and device pref `sound`; haptics need `cues.haptics`
and device pref `haptics`; words need `cues.words`. All three may be off (the swell alone is the cue), except
under reduced motion, where words are forced on.

Performance: one `requestAnimationFrame` loop writes transforms and the surface path through refs; React state
changes only on phase change and state-machine transitions. The `breath` prop passed to otters is quantised to
steps of 0.05. `onProgress` is throttled to 4 calls a second. Target 60 fps on a mid-range phone.

### 4.4 Sessions

Pure maths (all times are ms from `now()`):

- `startRecord(now, plannedSec)` → `{ startedAt: now, plannedMs: plannedSec × 1000, pausedAt: null,
  pausedMs: 0, stoppedAt: null }`.
- `pauseRecord`: no-op if already paused or stopped; else `pausedAt = now`.
- `resumeRecord`: no-op unless paused; `pausedMs += max(0, now - pausedAt)`, `pausedAt = null`.
- `stopRecord`: no-op if stopped; `stoppedAt = pausedAt ?? now` (a paused session stops at the moment it was
  paused).
- `recordElapsedMs(r, now) = clamp((r.stoppedAt ?? r.pausedAt ?? now) - r.startedAt - r.pausedMs, 0,
  r.plannedMs > 0 ? r.plannedMs : Infinity)`.
- `summarise`: `elapsedSec = floor(elapsedMs / 1000)`; `completed = plannedMs > 0 ? elapsedMs >= plannedMs :
  counted`; `counted = elapsedSec >= threshold` where `threshold = plannedMs > 0 ? min(countAfterSec,
  plannedSec) : countAfterSec`; `minutes = counted ? max(1, Math.round(elapsedSec / 60)) : 0`;
  `endedAt = stoppedAt ?? now`.

Hook behaviour:

- `start()` works from `idle` and from `done` (a fresh record). `pause()` only from `running`, `resume()` only
  from `paused`, `stop()` from `running` or `paused`. Other calls are ignored.
- While running the hook recomputes from the record every 250 ms **and** on `visibilitychange`, `pageshow` and
  `focus`. It never accumulates interval ticks. `elapsedSec` state updates only when the whole second changes;
  the displayed value never goes backwards while running (`max(previous, computed)`).
- Reaching `plannedMs` → `done`, `onFinish` with `endedBy: 'finished'`. This also happens the instant a page
  returns from the background after the planned end: the summary shows the full planned time.
- `whenHidden: 'continue'` (default): hidden time counts. For timers the person is meant to walk away from
  (focus, rest, sound) and for live duets.
- `whenHidden: 'pause'`: on `visibilitychange` to hidden the record is paused at that instant and
  `autoPaused = true`; it stays paused until `resume()`. For things done while looking at the screen (solo
  breath, step decks).
- `stop()` → `done`, `endedBy: 'stopped'`. Unmounting while `running` or `paused` → `onFinish` with
  `endedBy: 'left'`. Guard against React StrictMode's double mount: run the unmount finish from a microtask
  and skip it if the same hook instance has mounted again.
- **Leaving early never discards what was done.** Every path produces a summary; `counted` tells the consumer
  whether to log care. The consumer never shows "not enough" wording; a session under the threshold simply
  ends quietly.
- `keepAwake`: `navigator.wakeLock.request('screen')` while `running`, released on pause, done and unmount,
  requested again when the page becomes visible. Unsupported or refused: silent, `supported`/`held` say so.
  No hidden-video tricks.
- Checkpoints (`resumeKey` given): the record is saved to device prefs under
  `pet-calm-kit.cp.<resumeKey>` with a `lastAliveAt` stamp on start, pause, resume, `visibilitychange` to
  hidden, `pagehide`, and every 10 s while running. It is deleted on every normal finish (`finished`,
  `stopped`, `left`). `takeLeftover(key)` reads and deletes it: if it exists, is at most 48 h old and holds at
  least 1 s, it returns `summarise` of the record as of `lastAliveAt` (or `pausedAt` if paused) with
  `endedBy: 'recovered'`; otherwise `null`. Consumers call it once when their screen opens and log it like any
  other summary.

### 4.5 Sound engine

All sound is synthesized with WebAudio. No audio files.

- **One engine, one soundscape at a time**, held in a module-level store so every `useSoundscape()` caller sees
  the same state. `play()` on a different id cross-fades (old out over 2 s, new in over `fadeSec`).
- **Lifetime**: the engine stops with a 2 s fade when the last component using `useSoundscape` or
  `SoundscapeBar` has been unmounted for 1500 ms. Sound therefore carries across screens that each mount the
  bar and never plays on a screen with no control for it.
- **Gates**: device pref `music` off → `play()` does nothing and `status = 'muted'`. The AudioContext is
  created on the first `play()`, which must run inside a tap handler; if the context is still suspended
  afterwards `status = 'blocked'` and the bar shows "Tap to start sound". When the page is hidden the
  scheduler stops; on return the context is resumed. Phones suspend web audio when the app is in the
  background or the screen locks: ambiences play while the app is open, and the bar says so once (6.5).
- **Volume**: master gain = `volume² × 0.8`. Default volume 0.6. `fadeSec` default 3 in, 4 out. Layer gain =
  `layerGain × defaultMix`, clamped 0..1. A `DynamicsCompressor` (threshold −18 dB, ratio 3) sits before the
  destination.
- **Stop-after**: `stopAt = now() + stopAfterSec × 1000`. A 1 s check (and a check on page return) drives a
  pure `stopGain(now, stopAt, tailSec = 20)`: 1 until `stopAt - 20 s`, then linear to 0 at `stopAt`, then the
  engine stops. If the page returns after `stopAt`, it stops at once. Default stop-after is 1800 s; `null`
  means play until stopped.
- **Building blocks** (`sound/noise.ts`): 4 s looped noise buffers generated once per context, white, pink
  (a standard cascade of one-pole filters over white) and brown (leaky integrator, `x = (x + 0.02 × w) / 1.02`,
  scaled by 3.5), each with the last 250 ms cross-faded into the start for a seamless loop; `lfo(freq, depth)`;
  `wander(min, max, everySec)` that ramps a parameter to a new random target; a look-ahead scheduler (every
  200 ms, scheduling 500 ms ahead on `ctx.currentTime`) for grains and pings. Randomness comes from the game
  kit's `rng`, forked per layer; sound need not be deterministic.
- **Budget**: at most 30 live nodes per soundscape plus short-lived grains, at most 14 grains a second. If the
  scheduler finds itself more than 100 ms late it halves grain density until it catches up.

Recipes (gain values are each layer's default; frequencies in Hz):

| Soundscape | Layer id · name · gain | Recipe |
|---|---|---|
| `swell` | `wash` · Wash · 0.8 | Brown noise → low-pass whose cutoff an LFO sweeps 300 to 900 at 0.0909 Hz (one wave every 11 s) → gain swelling 0.35 to 1 on the same LFO. |
| | `foam` · Foam · 0.35 | White noise → band-pass 2500, Q 0.7 → gain following the same LFO a quarter cycle late, squared, so hiss arrives as the wave breaks. |
| | `deep` · Deep hum · 0.25 | Sines at 98 and 147 with a 0.05 Hz tremolo, low-pass 400. |
| `drizzle` | `rain` · Rain · 0.6 | White noise → high-pass 1200 → low-pass 8000, gain wobbling ±10% at 0.3 Hz. |
| | `drops` · Drops · 0.5 | Grains: 8 to 20 ms noise bursts through a band-pass at a random 1800 to 5200, Q 8, random pan, 6 to 14 a second. |
| | `patter` · Leaf patter · 0.4 | Sine blips at a random 300 to 700 that fall to 60% pitch over 60 ms, 0.5 to 2 a second. |
| | `far-surf` · Far surf · 0.3 | Brown noise → low-pass 300, gain LFO at 0.07 Hz. |
| `grotto` | `air` · Cave air · 0.5 | Pink noise → low-pass 400. |
| | `drips` · Drips · 0.6 | Sine blips at 900 to 1800 gliding up 10% over 80 ms, one every 2 to 6 s, into a feedback delay (0.31 s, feedback 0.45, low-pass 2000). |
| | `hum` · Low hum · 0.2 | Sines at 110 and 110.7 (slow beat), low-pass 300. |
| `fogbell` | `fog` · Fog · 0.5 | Pink noise → band-pass 600, Q 0.5, gain LFO at 0.05 Hz. |
| | `bell` · Bell · 0.4 | Every 9 to 16 s one soft bell: partials at f, 2f, 2.76f and 5.4f (levels 1, 0.5, 0.3, 0.12), f picked from 196, 220, 261.6, 10 ms attack, 4 to 6 s exponential decay, into a delay (0.5 s, feedback 0.3). |
| | `lap` · Lapping · 0.45 | Brown noise → band-pass 350 with a gain pulse (0.4 s up, 1.2 s down) every 2.5 to 4 s. |
| `reed-wind` | `wind` · Wind · 0.7 | Pink noise → band-pass, Q 1.2, centre wandering 300 to 1100 with a new target every 3 to 7 s; gain wandering 0.4 to 1. |
| | `reeds` · Reeds · 0.4 | White noise → high-pass 3000, gain = the wind layer's current gain squared (rustle on gusts). |
| | `hollow` · Hollow note · 0.2 | Pink noise → band-pass Q 18, centre wandering 700 to 1300. |
| `night-glimmer` | `water` · Still water · 0.4 | Brown noise → low-pass 250. |
| | `glimmer` · Glimmer · 0.5 | Sine pings from 523.25, 587.33, 783.99, 880, 1046.5, 1318.5, one every 1.5 to 5 s, 20 ms attack, 2.5 s decay, random pan, into a delay (0.42 s, feedback 0.35). |
| | `chirr` · Night chirr · 0.2 | Sine at 4200, amplitude-modulated at 38 Hz, in 0.6 s bursts every 3 to 8 s. |
| | `glow` · Low glow · 0.25 | Sines at 174.6 and 261.6 swelling at 0.03 Hz. |

### 4.6 `StepCard` and `StepDeck`

- A card shows, top to bottom: progress dots and "2 of 7" (when `step` is given), my own otter (size 96) in
  `otterPose`, the title, the body, the alternative toggle (a chip reading `alt.label`; when on, the body is
  `alt.body` and the chip reads "Standard version"), the timer ring (when timed), the `children` slot, and in
  the footer: Back (when `onBack`), Skip (ghost, when `onSkip`) and Next (primary).
- **Next is never disabled.** A timer is an offer, not a gate.
- Timer: `timeline` segments run in order (a lone `seconds` is one unlabeled segment). The ring shows the
  current segment's progress, its label inside the ring and whole seconds left. The first segment starts 800 ms
  after the card appears when `autoStart` (default), otherwise on a tap of the ring. Tapping the ring pauses
  and resumes. At each segment start the segment's `cue` fires (none by default); when the last segment ends
  `calmCue('tick')` fires, the ring shows a check mark and Next gets a soft pulse; with `autoAdvance`, `onNext`
  is called 800 ms later. Timer maths is timestamp-based like sessions (`whenHidden: 'pause'`).
- Changing to the alternative version restarts the card's timer.
- `StepDeck` shows one card at a time, cross-fading (200 ms; instant under reduced motion). It runs one
  open-ended session (`plannedSec: 0`, `whenHidden: 'pause'`) from the first card's appearance. Next adds the
  step id to `stepsDone`; Skip adds it to `stepsSkipped`; Back returns to the previous card and removes that
  id from both lists. The last card's Next reads "Done".
- `DeckSummary.completed` = the last card was passed and `stepsDone.length >= 1`. `counted` follows the session
  rule (30 s by default). `onDone` fires once: on the last card's Next, on "Finish here" (`endedBy: 'stopped'`,
  then `onExit`), or on unmount (`endedBy: 'left'`).
- The alternative choice is deck-wide and remembered on the device: turning "Seated version" on for one card
  shows the alternative on every later card that has one, and next time too.
- A deck with zero steps renders nothing and calls `onDone` with zeros.

### 4.7 `calmCue`

Sound goes through `sfx.tone` and vibration through `haptics` in `@/core/fx` (the part of the platform the
brief calls the Game kit), so device prefs are honoured automatically. `opts.sound === false` or
`opts.haptics === false` suppresses that channel; `volume` defaults to the `cueVolume` pref (0.5).

| Kind | Sound | Haptic |
|---|---|---|
| `in` | 392 Hz for 0.18 s, then 523.25 Hz for 0.35 s (rising) | one `haptics.light()` |
| `top-up` | 659.25 Hz for 0.15 s | one `haptics.tap()` |
| `out` | 523.25 Hz for 0.20 s, then 392 Hz for 0.50 s (falling) | two `haptics.light()` 140 ms apart |
| `hold` | 440 Hz for 0.12 s at half volume | one `haptics.tap()` |
| `tick` | 880 Hz for 0.04 s at 0.3 × volume | one `haptics.tap()` |
| `done` | 392, 523.25, 659.25 Hz, 0.25 s each, 180 ms apart | `haptics.success()` |

Rising means in and falling means out, and one buzz means in and two mean out, so each channel is readable
alone with eyes closed.

---

## 5. Data model

**Synced collections: none. Private documents: none. Compare-and-set writes: none. Channel traffic: none.**

Device-local preferences only, through `@/core/prefs` (`getPref` / `setPref` / `usePref`), never synced and
never visible to the partner:

```ts
// 'pet-calm-kit.breath'
interface BreathPrefs {
  patternId: BreathPatternId;   // default 'even-tide'
  seconds: number;              // default 60
  gentler: boolean;             // default false
  skipHolds: boolean;           // default false
  cues: { sound: boolean; haptics: boolean; words: boolean };   // default all true
  cueVolume: number;            // default 0.5
}
// 'pet-calm-kit.sound'
interface SoundPrefs {
  lastId: SoundscapeId;                              // default 'swell'
  volume: number;                                    // default 0.6
  stopAfterSec: number | null;                       // default 1800
  layers: Record<string, Record<string, number>>;    // soundscape id → layer id → gain; default {}
  hintSeen: boolean;                                 // the one-time "plays while the app is open" line
}
// 'pet-calm-kit.steps'
interface StepPrefs { altOn: boolean }               // default false
// 'pet-calm-kit.cp.<resumeKey>'
interface SessionCheckpoint { rec: SessionRecord; countAfterSec: number; lastAliveAt: number }
```

Unknown ids in stored prefs (a pattern or soundscape that no longer exists) fall back to the defaults.

Contract for consumers' own data: `BreathPlan` is JSON-safe. Tandem stores or relays it in its own collection
or channel (`pet-rituals.*`); echoes are a stored `BreathPlan` plus whatever Tandem adds. The kit never reads
those.

---

## 6. Content needed

All text below is original and final for v1 unless marked as examples. Voice: warm, short, lightly witty,
second person, gender-neutral. Banned words from the overview apply (no "should", "must", "streak", "missed",
"failed" and so on). No health promises anywhere.

### 6.1 Patterns (5, final)

| Pattern | blurb | basisNote |
|---|---|---|
| Even Tide | "In and out at the same slow pace, like a swell that never hurries." | "Slow, even breathing at about five and a half breaths a minute is the best-studied pattern here." |
| Long Ebb | "A shorter breath in, a longer breath out. Good for letting the day drain off." | "Same slow pace as Even Tide. The longer out-breath is a common variation with less research of its own." |
| Four Corners | "In, pause, out, pause, four counts each. A steady square to walk around." | "A long-taught tradition. People like it for focus; studies of it are few." |
| Lullaby Count | "In for four, a long soft pause, out for eight. Four rounds and that's the whole thing." | "A traditional count for winding down. Evidence is thin and mixed, so we keep it short." |
| Double Sip | "Two sips of air through the nose, then one long, slow breath out through the mouth." | "One good-sized trial found it lifted mood over a month. Promising, not proven." |

Legend shown wherever a `BasisChip` list appears: "Labels say how much research sits behind a pattern, not how
nice it feels. Pick what suits you."

### 6.2 Safety notes (3, final)

| kind | Full text | Compact text |
|---|---|---|
| `breath` | "Stop any time. If you feel dizzy or tingly, let your breath return to its own pace. Pauses are always optional." | "Stop any time. Breathe normally if dizzy." |
| `stretch` | "Go gently, about half effort. Skip anything that hurts or doesn't suit your body today. Stop any time." | "Half effort. Skip what doesn't suit you." |
| `general` | "This is a cozy routine, not medical care. Take what helps and leave the rest." | "A cozy routine, not medical care." |

The compact form is one line with an info icon; tapping it expands to the full text in place.

### 6.3 Pacer microcopy (final)

Begin · Pause · Resume · Finish here · Step out · Cues · Sound · Vibration · Words · Gentler pace ·
No holds · "Settle in" · "Starting together in {n}" · "Paused. Pick up on the next breath in." ·
"Tap anywhere for sound." · "About {n} minutes left" · "Less than a minute left".
Sub line under "Gentler pace": "Every count a quarter shorter." Under "No holds": "Just in and out."

### 6.4 Closing lines (24 in total; structure and examples)

Three pools of 8: `full` (the planned length was reached), `early` (ended early, any length) and `duet`.
One line is picked with a seeded pick so both phones in a duet show the same line (seed: `startAt`). Lines are
at most 60 characters, never mention time or amounts, never compare, never promise an effect.

Examples (the builder writes the rest in the same voice):

- full: "That's the tide turned. Nicely floated."
- full: "Fur fluffed, shoulders lower. Good."
- full: "A few slow ones in the bank."
- full: "The water's a little flatter now."
- early: "Short float. Still a float."
- early: "You stopped where you needed to. Good call."
- duet: "Two otters, one swell."
- duet: "Same swell, different shores."

### 6.5 Soundscapes (6 definitions; 2 built in v1)

| id | name | icon | blurb |
|---|---|---|---|
| `swell` | Swell | 🌊 | "Slow surf breathing in and out against the kelp." |
| `drizzle` | Drizzle on Kelp | 🌧️ | "Soft rain on wide leaves, with the sea somewhere behind it." |
| `grotto` | Hush Grotto | 🪨 | "A sea cave at slack water. Drips, and a lot of nothing." |
| `fogbell` | Fogbell | 🔔 | "A harbour bell far off in thick fog. Nobody is in a hurry." |
| `reed-wind` | Reed Wind | 🌾 | "Wind combing the reed bed above the holt." |
| `night-glimmer` | Night Glimmer | ✨ | "Still water after dark, with small lights going on and off." |

Bar copy: "Tap to start sound" · "Sound is switched off in Settings" (status `muted`) · stop-after labels
"Off", "5 min", "15 min", "30 min", "1 hour" · remaining "Fades out in {m} min" · one-time hint "Sounds play
while Otter Half is open and your screen is on." · help link "No sound? Check the silent switch and volume."

### 6.6 Step content

The kit ships no step decks; `pet-calm`, `pet-rituals` and `pet-loom` write their own. `Demo.tsx` carries one
three-card sample deck used for tests and screenshots, in the house voice, for example:

- "Paws" · "Press your palms together for a slow count of five, then let them drop." · timeline squeeze 5 s,
  let go 15 s · alt "One hand" / "Curl one hand into a loose fist, then let it open."
- "Three things" · "Find three things you can see that are smaller than a shell."
- "Shoulders" · "Lift both shoulders toward your ears, then let them slide down." · 20 s · alt "Seated version"
  / "Same thing, back resting against the chair."

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

The kit grants nothing, notifies nobody, posts nothing and records no stats. That is a rule, not an omission:
every reward for self-care flows through `logCare` in `pet-cove-kit`, called by the consuming feature.

What the kit provides so consumers do it the same way:

| Consumer moment | Kit output | Consumer action |
|---|---|---|
| Breath finished or left | `BreathSummary` | `toCare(s, { kind: 'breath', source, refId: patternId, together })` → `logCare` when not `null`; show `CareToast`. |
| Deck finished or left | `DeckSummary` | Same with kind `grounding`, `release`, `movement` or `winddown`. |
| Timer finished or left | `SessionSummary` | Same with kind `focus`, `rest` or `sound`. |
| Leftover found on open | `takeLeftover(key)` | Log it like the others, with a quiet toast ("Kept your earlier float."). |

`minutes` is what the Cove engine uses for its "+1 Warmth per full minute after the first" rule and what
consumers add to the couple stat `pet.calm.minutes`. A summary with `counted: false` is never logged and never
commented on. Pearls for doing a duet together are Tandem's business, through the Cove engine.

---

## 8. Juice and delight

- **The swell is the star.** Sine-eased rise and fall, a slow ripple on the surface, kelp fronds leaning with
  the water, a soft highlight that slides along the crest. Otter chests rise with `breath`; whiskers and blink
  idle from the otter kit.
- **Holds glimmer.** During `hold` five small sparkles twinkle around the otters at 1 Hz; during `rest` three
  slow bubbles rise. Nothing else moves, so stillness reads as stillness.
- **Double Sip has a hiccup of joy.** The second lift from 0.8 to 1 comes with a tiny ear wiggle (otter kit
  idle) and the `top-up` chime a third above the in-chime.
- **Duet paws.** Two solid otters float paw to paw; when a phone joins late its otter slides in from the edge
  over 600 ms. An echo otter carries a dotted ring that pulses once per breath.
- **Done.** The surface settles flat, both otters switch to `content`, three small rings spread on the water,
  `calmCue('done')` plays its three rising notes. No confetti: the consumer's `CareToast` is the reward moment.
- **Paused.** The otter rolls to rest at low water under a kelp ribbon. No dimming, no red, no countdown.
- **Timer ring.** Fills clockwise with a rounded cap; on finish it draws a check mark and the Next button
  breathes once.
- **Soundscape bar.** Five tiny level bars beside the name sway while playing (static under reduced motion);
  the stop-after chip drains like a tide gauge during the final 20 s fade.
- **Sound design.** Cue chimes are soft sine tones with 10 ms fades to avoid clicks; ambiences fade in over 3 s
  so nothing ever starts abruptly. The Swell ambience breathes at the Even Tide pace by design.

---

## 9. Accessibility and settings

- **Reduced motion** (`useReducedMotion()` from `@/core/fx`): the swell, ripple, kelp and sparkles hold still;
  the otters stay at mid water; a horizontal tide gauge under the scene fills on in-breaths and drains on
  out-breaths (linear, no easing bounce); words are forced on; card cross-fades become instant.
- **Three independent cue channels** (sound, vibration, words), each usable alone. Vibration is not available
  on every phone and is never the only cue offered by default.
- **Screen readers**: the scene has a text description that updates with state ("Your otter floats on a slow
  swell", "Both otters float paw to paw"); the phase word sits in an `aria-live="polite"` region and announces
  on phase change only, never the numbers; the session bar exposes "About N minutes left"; every control is a
  real button with a label; the timer ring exposes `role="timer"` with its label and seconds left.
- **Never colour alone**: in and out differ by direction of motion, by word, by pitch contour and by buzz
  count. The basis chip is text.
- **Touch and type**: targets at least 44 px, primary action in the thumb zone, text scales to 200% (the phase
  word wraps; the scene shrinks to its 320 px minimum before the words do).
- **Body-neutral copy**: no assumption that anyone breathes through the nose, can stand, or has two hands; every
  hold is optional in words and in function ("No holds"), and "Gentler pace" is one tap away.
- **Not medical**: `SafetyNote` appears on the pacer's ready screen and at the top of any deck that asks for
  one. No claims, no measurements, no scores, no sensors.
- **Settings** (all device-local, all reachable from the Cues sheet or the soundscape bar): cue channels and
  volume, gentler pace, no holds, last pattern and length, ambience volume, stop-after, per-layer gains (stored
  in v1, sliders later). Device-wide sound, music, haptics and reduced motion come from `@/core/prefs`.
- **Themes**: semantic tokens only (`cove`, `cove-soft`, `primary-soft`, `surface`, `ink` …); the scene is drawn
  for both the day theme and Night Cove.

---

## 10. Acceptance checklist

1. `PATTERNS` holds exactly the five patterns of 4.1 with those phases, bases, intents and the Lullaby Count cap
   of 4; the invariant test passes for every pattern and every `PaceOpts` combination (no cycle under 6000 ms).
2. `breathClock` returns every row of the reference table in 4.2, treats negative time as 0, puts a boundary
   instant in the next phase, and sets `ended` exactly at `maxCycles × cycleMs`.
3. `lungs` is continuous: sampled every 16 ms over three cycles of each pattern, no step exceeds 0.02; it is 0
   at each cycle start and 1 at the end of `in` (or of `top-up`).
4. Gentler scaling: every effective phase is 0.75 × its normal length to the millisecond; `skipHolds` removes
   all `hold` and `rest` phases and nothing else.
5. `planBreath` returns every row of the table in 4.2, never returns fewer than 1 cycle and never exceeds
   `maxCycles`.
6. Session maths: start at t0, pause at +20 s, resume at +50 s, read at +70 s → 40 s elapsed; a second
   pause/resume pair subtracts again; stopping while paused freezes at the pause instant.
7. Background: with `whenHidden: 'continue'` a 60 s session whose clock jumps from +10 s to +10 min is `done`,
   `completed`, `elapsedSec = 60`; with `'pause'` the same jump leaves it `paused` at 10 s with `autoPaused`.
8. Leaving early keeps the work: `stop()` at 40 s of 180 gives `completed: false, counted: true, minutes: 1`;
   at 12 s gives `counted: false, minutes: 0`; unmounting mid-run calls `onFinish` once with `endedBy: 'left'`.
9. With a `resumeKey`, reloading the page mid-session and calling `takeLeftover` returns a `recovered` summary
   within 10 s of the true elapsed time, and a second call returns `null`.
10. Solo `BreathPacer`: Begin → 3 s lead-in → the otter rises on in-breaths and sinks on out-breaths; Pause
    banks whole cycles and Resume restarts the current cycle; "Finish here" calls `onDone` with what was done;
    reaching the end calls `onDone` once with `completed: true`.
11. Cue channels are independent: with only vibration on there is no chime and no word; with all three off the
    swell still runs; under reduced motion the gauge replaces the swell and words are shown.
12. Lullaby Count ends by itself after 4 rounds whatever length was requested; Four Corners with "No holds" runs
    4 in, 4 out.
13. **Two phones, live duet:** A and B mount `BreathPacer` with the same `BreathPlan` (`startAt` 5 s ahead, two
    otters). Both show the countdown, then the same phase word at the same moment (screenshots taken together
    show the same phase word and the same session-bar fill); B reloads mid-session and lands in
    the same phase as A; A's pacer never pauses or shows a waiting state while B is gone; each phone's `onDone`
    fires once, and B's `seconds` is smaller than A's.
14. **Two phones, echo:** A mounts with `otters=[A, B]`, `echo=[B]` while B's phone is closed: A sees a solid
    otter and an echo otter, can pause, and finishes normally with no network.
15. A pacer mounted after `startAt + totalMs` shows the end frame and reports zero seconds without error.
16. Soundscapes: `swell` and `drizzle` start on a tap with a 3 s fade-in, respond to volume, cross-fade when
    switching, fade out over the last 20 s of a stop-after and then stop; `stopGain` unit tests cover before,
    during and after the tail; with device pref `music` off nothing plays and the bar says why.
17. The engine stops within 4 s of leaving the last screen that mounts a soundscape control, and no network
    request for any audio or other asset is ever made.
18. `StepCard`: Next is always enabled; a `timeline` of 5 s + 15 s shows both labels in turn; the alternative
    chip swaps the body and restarts the ring; `StepDeck` reports `stepsDone` and `stepsSkipped` correctly,
    including after Back, and remembers "Seated version" across cards.
19. Nothing is written outside `oh.pref.pet-calm-kit.*` in localStorage: no documents, no channel messages, no
    rewards, no notifications, no activity posts.
20. `node scripts/check.mjs pet-calm-kit` is clean; the demo gallery renders at 360 px and 430 px in both
    themes with no horizontal scroll, and its screenshots have been looked at.

---

## 11. Build notes

**Size**: M, about 1400 lines without tests. Imports: `@/core/sdk` (`now`), `@/core/prefs`, `@/core/fx`
(`sfx`, `haptics`, `useReducedMotion`), `@/core/gamekit` (`rng`), `@/core/ui`, `@/kits/pet-otter-kit`
(`Otter`, pairing component, `OtterPose`, `OtterFace`). No dependency on `pet-cove-kit`: `toCare` is typed
structurally so its result fits `logCare` without importing it.

**Land the contract first** (overview wave 0): `types.ts`, `index.ts` with every export, real `PATTERNS`, real
pure functions, and components that render a minimal but working version. Consumers compile against it while
the insides are finished.

Suggested files in `src/kits/pet-calm-kit/`:

```
index.ts                     public entry (re-exports only)
types.ts                     every exported type
copy.ts                      PHASE_WORDS, BASIS_LABEL, safety text, closing lines, bar copy
prefs.ts                     pref keys, defaults, useBreathPrefs, sound and step prefs
cue.ts                       calmCue
SafetyNote.tsx
breath/patterns.ts           PATTERNS, getPattern, patternsFor, lengthsFor
breath/clock.ts              effectivePhases, cycleMs, breathClock, planBreath        + clock.test.ts
breath/BreathPacer.tsx       state machine, controls, cue firing, summary
breath/SwellScene.tsx        SVG scene and rAF loop; takes otter nodes as children
breath/BasisChip.tsx
session/math.ts              record functions, summarise, toCare                       + math.test.ts
session/checkpoint.ts        save, read, takeLeftover                                  + checkpoint.test.ts
session/useSession.ts        hook: ticking, visibility, wake lock, finish-once
session/useWakeLock.ts
sound/noise.ts               noise buffers, lfo, wander, look-ahead scheduler
sound/engine.ts              context, master chain, cross-fade, store, stopGain        + engine.test.ts
sound/scapes/swell.ts        one file per soundscape: def + build(ctx, out, rng)
sound/scapes/drizzle.ts
sound/useSoundscape.ts
sound/SoundscapeBar.tsx
steps/StepCard.tsx
steps/deck.ts                pure deck reducer (next, skip, back, summary)             + deck.test.ts
steps/StepDeck.tsx
Demo.tsx                     gallery: pacer solo, pacer duet (?startAt=), session, bar, sample deck
duet.test.ts                 two simulated phones
e2e.play.mjs                 see below
README.md                    API with examples, deviations, later list
```

**Pure units that need unit tests**

- `breath/clock.ts`: phase boundaries for all five patterns, gentler scaling, `skipHolds`, `maxCycles` and
  `opts.cycles` endings, lungs continuity and end points, negative time, the `planBreath` table, pattern
  invariants.
- `session/math.ts`: elapsed across one and several pauses, stop while paused, clamping at the planned length,
  open-ended sessions, the counted threshold (including a planned length shorter than the threshold), minutes
  rounding, a clock that steps backwards (never negative), `toCare` returning `null` when not counted.
- `session/checkpoint.ts`: round trip, recovery from `lastAliveAt`, recovery while paused, the 48 h limit,
  single use.
- `sound/engine.ts`: `stopGain`, the volume law, layer gain clamping; `sound/noise.ts`: generated buffers are
  finite and within −1..1, and for brown and pink noise the step across the loop seam is no larger than the
  largest step inside the buffer.
- `steps/deck.ts`: next, skip, back, completion and the summary lists.
- `duet.test.ts`: two clocks built from the same `BreathPlan` with local clocks 150 ms apart report the same
  `(cycle, index)` for every sampled instant further than 150 ms from a boundary; a phone joining at +37 s
  reports the same frame as one that was there from the start; the seeded closing line is the same on both.

Pass time in: no pure function reads a clock. Hooks read `now()` from the SDK only.

**Two-phone verification.** A kit has no route of its own. `Demo.tsx` reads `?startAt=`, `?pattern=`, `?echo=1`
from the URL so two pages can be given the same plan. If the tooling mounts kit demos when you build (check
`scripts/` and `docs/api/`), `e2e.play.mjs` drives the demo through checklist items 13 and 14 and takes
side-by-side screenshots. If it does not, file `docs/requests/pet-calm-kit--kit-demo-route.md` asking for one,
keep `duet.test.ts` as the automated proof, and state in the README that the browser run of items 13 and 14
happens through `pet-rituals`' own play script.

**Risks and how to handle them**

- *Platform rule "sound only through `@/core/fx`".* One-shot cues comply (`sfx.tone`). Continuous ambience needs
  a node graph `sfx` does not offer. File `docs/requests/pet-calm-kit--ambience-audio.md` proposing
  `fx.audioContext(): AudioContext` (the shared, already-unlocked context) and reuse it when it exists. Until
  then the kit lazily creates one AudioContext of its own, used only for ambiences and gated by the `music`
  pref. Check the real `sfx.tone` options in `docs/api/fx.md` before relying on `volume`.
- *Audio unlock and the silent switch on phones.* Always start sound from a tap; surface `blocked` plainly; keep
  the one-line "No sound?" help.
- *Background audio.* Web audio stops when the app is hidden or the screen locks. The copy says so; nobody
  promises all-night sound. Sessions keep correct time regardless because they never depend on audio or timers.
- *Wake lock support varies.* Feature-detect, fail silently, never block a session on it.
- *Clock skew in duets.* Bounded by the SDK's time sync; the lungs smoothing hides small corrections. Do not add
  channel-based phase correction in v1.
- *Otter kit not ready.* `SwellScene` takes otter nodes as children, so the clock, scene and state machine can
  be built and tested first; wire `Otter` in when the kit's contract lands. Do not stub files in its folder.
- *Frame cost.* Re-rendering otter SVG every frame would drop frames: move otters with transforms on refs and
  quantise `breath`.
- *StrictMode double effects* calling `onFinish` twice: covered by the microtask guard in 4.4; test it in a
  DOM test.

**v1 (must ship)**

- `PATTERNS`, `effectivePhases`, `breathClock`, `planBreath`, helpers, `BasisChip`.
- `BreathPacer` with solo, live duet and echo, pause and resume, gentler and no-holds, three cue channels,
  reduced-motion gauge, summary, unmount safety.
- `useSession` with pause, `whenHidden`, wake lock, count-as-done threshold, checkpoints and `takeLeftover`;
  `toCare`.
- Sound engine, `useSoundscape`, `SoundscapeBar` (picker, volume, stop-after) and two soundscapes: `swell` and
  `drizzle`.
- `StepCard` (timer ring, timeline, alternative version, next and skip), `StepDeck`, `SafetyNote`, `calmCue`.
- Local prefs, unit tests above, `Demo.tsx`, README.

**Later**

- The other four soundscapes (`grotto`, `fogbell`, `reed-wind`, `night-glimmer`) from the recipes in 4.5.
- Layer mixer UI in the bar (the gains are already stored and `setLayer` already works).
- Duet polish: a shared soft pulse when both phones are open, late-join slide-in refinements, ducking the
  ambience by 4 dB under each cue, locking the Swell ambience's wave to a running pacer.
- A personal pace slider for Even Tide (4.5 to 6.5 breaths a minute).
- Spoken-style count option built from tones (no recorded or synthesized voice in v1).

---

## Changes

Corrections made in review, for anyone who has already built from this file.

- 4.6: the otter on a step card is the person's own (`otterMemberId` names another); before, it was a plain one.
- The scene has its night colours on a `<Screen night>` in the day theme as well.
- 4.3: names the exact otter-kit scene for two solid otters (`raft-up`, `me-first`). `breath/floaters.tsx` already does this.
