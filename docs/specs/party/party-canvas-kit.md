# Canvas Kit — `party-canvas-kit`

Kind: kit · size M (upper end) · priority 1 · path `src/kits/party-canvas-kit/` · public entry `index.ts`
Depends on: no domain kits. Platform only: `@/core/sdk`, `@/core/fx`, `@/core/ui`, `@/core/services`,
`@/core/prefs`, and `clamp` / `lerp` from `@/core/gamekit`.
Used by: `party-doodle` (draw-and-guess), `party-sandbar` (shelf thumbnails), `party-date-night` (quick sketch
stages). Other domains may import it.

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/party/_overview.md` section 4.4. Where a
platform call name here differs from `docs/api/*.md` once that exists, the api reference wins; shapes, rules and
numbers here still hold. Every signature in overview 4.4 is kept; this spec only adds optional parameters and a
few extra exports.

---

## 1. Summary and fantasy

Canvas Kit is the Sandbar's sketchbook: a finger-friendly vector drawing pad whose ink can travel three ways.
Live, so your partner watches each wobbly line appear as you make it. Later, as a time-faithful replay that
unfolds the doodle the way you drew it. And small, as a thumbnail on the keepsake shelf. For two people the
fun is not the drawing, it is watching the other person draw: the hesitation before the tail of the dog, the
panicked undo, the last-second scribble. The kit keeps that performance intact and makes it cheap to store.

It is a kit, not a game: it has no route, no rounds, no rewards. It supplies the drawing format, the pad, the
live transport, the replay, the thumbnail, the codec and the storage helpers, and rule switches
(`DrawConstraints`) so games can make drawings worse on purpose.

## 2. Modes and two-player model

The kit has no modes of its own. It supports four usage patterns; each feature's spec says which it uses.

| Pattern | Overview model | Drawer's phone | Partner's phone | Source of truth |
|---|---|---|---|---|
| **Live ink** | L | `DrawPad` with `ink = useLiveInk(ch, 'draw')`. Draws normally. Sees a small "live" dot when the partner is watching. | `LiveCanvas` with `ink = useLiveInk(ch, 'watch')`. Strokes appear within about 50 ms plus network, with a pen-tip dot in the partner's colour. Undo and clear happen here too. | The drawer's `Drawing` value. Channel traffic is ephemeral and best-effort. |
| **Draw now, replay later** | T | `DrawPad`, then the caller runs `saveDrawing(coll, id, d)` and puts `{ coll, id, preview }` in its own turn or round document. Works offline: writes queue. | `useStoredDrawing(coll, id)` then `DrawingReplay`. Plays back at 1x, 2x or 4x whenever they open it. | Chunk documents under the caller's collection. |
| **Sealed pair sketch** | S | Both draw privately; each saves with `{ sealed: key }`. | Sees "sealed" (status `locked`) until their own sketch is saved, then both appear. | Sealed chunk documents (always exactly two per drawing). |
| **Keepsake** | B | `previewOf(d)` stored inside a keepsake or list document (at most 2 KB). | `DrawingThumb` from the encoded string; no extra documents loaded. | The preview string inside the caller's document. |

Rules that hold for every pattern:

- **Live ink is never the record.** A watcher's reconstruction may differ from the drawer's saved drawing by up
  to the simplification tolerance and may be missing strokes after a network drop. Anything a game scores,
  stores or replays later comes from the drawer's `Drawing`, saved as documents.
- **Live and saved together.** In a live round the drawer still saves the finished drawing. The watcher's game
  screen switches from `LiveCanvas` to the stored drawing when the turn document says the drawing is done.
- **One drawer per channel.** Two simultaneous pads use two channels (`….ink.a`, `….ink.b`).
- **Late joiner.** A watcher who opens the screen mid-drawing asks for a snapshot and receives the committed
  strokes plus the stroke in progress, then continues from live batches (section 4.7).
- **Partner offline or elsewhere in the app.** The drawer's pad behaves identically; `ink.connected` is false
  and nothing is queued. The pad never mentions the partner. The finished drawing is saved as documents, so
  the partner gets the full replay the next time they open the app. If the drawer is offline, `saveDrawing`
  still resolves at once (optimistic write) and syncs later.
- **Drawer disappears mid-drawing** (app closed, signal lost). The watcher keeps what it has; `ink.connected`
  turns false after 5 s and `LiveCanvas` shows the resting line (section 6.2). If the drawer comes back with
  the same drawing value, the watcher re-syncs from a fresh snapshot automatically.
- **Not paired yet** (`usePartner() === null`). Everything works; `ink.connected` stays false.

## 3. Public API (in place of screens and flows)

Everything below is exported from `src/kits/party-canvas-kit/index.ts`. Nothing else is importable.

### 3.1 Types and constants

```ts
/** One continuous touch. pts holds x, y, dt triples: x and y are integers 0..1023 (0,0 = top left of the page;
 *  1023 = right edge / bottom edge), dt is integer ms since the previous point of this stroke (first dt is 0). */
export interface Stroke {
  color: number;                      // palette index 0..7
  width: number;                      // width index 0..2
  erase?: boolean;                    // present and true for eraser strokes only
  t: number;                          // integer ms from drawing start to this stroke's first point
  pts: number[];                      // length is a multiple of 3 and at least 3
}
/** aspect = page width / page height. 1 = square, 0.8 = portrait 4:5. Array order is paint order. */
export interface Drawing { v: 1; aspect: 1 | 0.8; strokes: Stroke[]; ms: number }

export const Q_MAX = 1023;
export const PALETTE: readonly string[];            // 8 hex colours for light paper (section 6.1)
export const PALETTE_DARK: readonly string[];       // the same 8 inks tuned for dark paper
export const PALETTE_NAMES: readonly string[];      // 'Ink', 'Coral', 'Amber', 'Kelp', 'Lagoon', 'Plum', 'Driftwood', 'Blossom'
export const PAPER: { readonly light: string; readonly dark: string };
export const WIDTHS: readonly number[];             // [6, 14, 30] in page units (page width = 1023)
export const WIDTH_NAMES: readonly string[];        // 'Fine', 'Medium', 'Bold'
export type Paper = 'auto' | 'light' | 'dark';      // 'auto' follows the app theme
export type Hand = 'right' | 'left';

export interface DrawConstraints {
  maxStrokes?: number;                // at most this many strokes on the page at once
  maxMs?: number;                     // drawing time limit, counted from the first touch
  noLift?: boolean;                   // exactly one stroke
  colors?: number[];                  // allowed palette indices (non-empty); default all 8
  widths?: number[];                  // allowed width indices (non-empty); default all 3
  undo?: boolean;                     // default true; false hides Undo and Clear
  inkBudget?: number;                 // total stroke length allowed, in page units (1023 = one page width)
}
export type PadLimit = 'strokes' | 'time' | 'ink' | 'lift' | 'full';
export type Violation = PadLimit | 'color' | 'width' | 'eraser';
export interface Allowance { strokes?: number; ms?: number; ink?: number }      // what is left; absent = unlimited

export interface ConstraintPreset { id: string; title: string; blurb: string; constraints: DrawConstraints }
export const CONSTRAINT_PRESETS: readonly ConstraintPreset[];                    // section 6.4

export const LIMITS: {                // every tuning number in one place (section 4.1)
  MIN_DIST: 3; COMMIT_EPSILON: 1.5; ERASER_SCALE: 3; DPR_CAP: 2;
  MAX_STROKES: 400; MAX_POINTS: 12000; MAX_POINTS_PER_STROKE: 3000; DT_MAX: 10000;
  BATCH_MS: 50; HEARTBEAT_MS: 2000; CONNECT_TIMEOUT_MS: 5000;
  CHUNK_CHARS: 5900; SAVE_MAX_CHARS: 29500; SEALED_CHUNKS: 2; PREVIEW_CHARS: 2048;
  GAP_CAP: 800; HOLD_CAP: 1200; LEAD_IN: 300; END_HOLD: 400;
};
```

### 3.2 Drawing helpers (pure)

```ts
export function emptyDrawing(aspect?: 1 | 0.8): Drawing;            // { v: 1, aspect: aspect ?? 1, strokes: [], ms: 0 }
export function isBlank(d: Drawing): boolean;                         // no non-erase stroke
/** Canonical form: integers, coordinates clamped to 0..1023, first dt 0, dt clamped to 0..DT_MAX, strokes
 *  stable-sorted by t, erase key removed when false, erase strokes before the first ink stroke dropped,
 *  ms raised to at least the end of the last stroke. Never mutates its input. */
export function normalizeDrawing(d: Drawing): Drawing;
export function inkUsed(d: Drawing): number;                          // page units, erase strokes excluded
export interface DrawingFacts { blank: boolean; seconds: number; strokes: number; points: number;
  colors: number[] /* palette indices in order of first use */; ink: number }
export function drawingFacts(d: Drawing): DrawingFacts;
/** "A doodle by Sam: 17 lines in 42 seconds, in Ink, Coral and Kelp."  Blank: "A blank page." */
export function defaultAlt(d: Drawing, byName?: string): string;

export function simplify(d: Drawing, epsilon?: number): Drawing;     // Ramer–Douglas–Peucker per stroke, default 1.5
export function encodeDrawing(d: Drawing, opts?: { timing?: boolean }): string;   // delta + varint + base64url
export function decodeDrawing(s: string): Drawing;                   // throws DrawingDecodeError
export function tryDecodeDrawing(s: string): Drawing | null;
export class DrawingDecodeError extends Error {}
/** Encoded, timing stripped, simplified until it fits. Result length <= maxBytes (default 2048, minimum 256). */
export function previewOf(d: Drawing, maxBytes?: number): string;

// constraints
export function allowance(d: Drawing, c: DrawConstraints | undefined, clockMs: number): Allowance;
export function canStartStroke(d: Drawing, c: DrawConstraints | undefined, clockMs: number): PadLimit | null;
/** Appends one quantised point to `active` (mutating active.pts) if the rules allow it. `ended` names the limit
 *  that closed the stroke, if any. Deterministic; unit-tested. */
export function admitPoint(d: Drawing, active: Stroke, x: number, y: number, clockMs: number,
  c?: DrawConstraints): { accepted: boolean; ended: PadLimit | null };
export function violations(d: Drawing, c: DrawConstraints): Violation[];   // check a finished drawing

// replay timing
export interface Timeline { total: number; strokes: { start: number; dur: number }[] }
export function buildTimeline(d: Drawing, gapCap?: number, holdCap?: number): Timeline;
```

### 3.3 Components

```ts
export interface DrawPadHandle {
  undo(): void; clear(): void;
  setTool(t: { color?: number; width?: number; erase?: boolean }): void;
  getTool(): { color: number; width: number; erase: boolean };
}
export interface DrawPadProps {
  value: Drawing;
  onChange: (d: Drawing) => void;       // on stroke commit, undo, clear and limit cuts; never per point
  constraints?: DrawConstraints;
  ink?: LiveInk;                        // role 'draw': stream what happens here; role 'watch': behave as LiveCanvas
  readOnly?: boolean;
  aspect?: 1 | 0.8;                     // used only while value is blank; otherwise value.aspect wins
  toolbar?: 'full' | 'minimal' | 'none';   // default 'full'
  hand?: Hand;                          // default: the member's saved setting (useDrawHand)
  paper?: Paper;                        // default 'auto'
  label?: string;                       // accessible name, default 'Drawing page'
  onLimit?: (limit: PadLimit) => void;  // fired once each time a limit stops a stroke or refuses a touch
  onStrokeStart?: () => void;
  ref?: React.Ref<DrawPadHandle>;
  className?: string;
}
export function DrawPad(p: DrawPadProps): JSX.Element;

export interface DrawingReplayProps {
  drawing: Drawing;
  alt: string;                          // REQUIRED text alternative, written by the caller
  speed?: 1 | 2 | 4;                    // default 1; changing the prop keeps the current position
  autoPlay?: boolean;                   // default true
  scrub?: boolean;                      // default false; true shows play/pause, a scrubber and a speed button
  skippable?: boolean;                  // default false; true shows a "Skip" button while playing
  gapCap?: number;                      // default 800 ms of idle time shown between strokes; Infinity = strict
  penTip?: boolean;                     // default true
  paper?: Paper;
  onEnd?: () => void;                   // once per mount
  onProgress?: (fraction: number) => void;   // at most 10 calls per second
  className?: string;
}
export function DrawingReplay(p: DrawingReplayProps): JSX.Element;

export function DrawingThumb(p: { drawing: Drawing | string; size: number; alt?: string; paper?: Paper;
  className?: string }): JSX.Element;   // size = width in CSS px; height = size / aspect
export function LiveCanvas(p: { ink: LiveInk; aspect?: 1 | 0.8; label?: string; paper?: Paper;
  className?: string }): JSX.Element;   // the watcher's view
export function DrawSettings(): JSX.Element;      // one row: "Drawing hand" Right / Left, for any settings sheet
export function useDrawHand(): [Hand, (h: Hand) => void];
```

Component behaviour by state:

| Component | Blank / waiting | Loading | Problem |
|---|---|---|---|
| `DrawPad` | Faint centred hint "Doodle here" that disappears on first touch. Undo and Clear disabled. | None: it renders from its props synchronously. | A value that fails `normalizeDrawing` (wrong `v`) is treated as `emptyDrawing(aspect)`; one console warning. |
| `LiveCanvas` | Paper with the waiting line (6.2). | "Catching up" shimmer on the paper while a snapshot is pending for more than 400 ms. | Not connected: the resting line under the page; whatever ink arrived stays visible. |
| `DrawingReplay` | Blank drawing: paper with "A blank page", `onEnd` after `END_HOLD`. | Not its job: callers pass a ready `Drawing`. | None. |
| `DrawingThumb` | Blank paper. | None. | An undecodable string renders plain paper with a small squiggle glyph, never throws. |

Layout:

- The pad is a paper-coloured rounded card (`rounded-card`, `border-line`, `shadow-card`). Its width is
  `min(100%, calc(var(--pad-max-h, 60dvh) * aspect))`, centred; height follows the aspect. Callers on short
  screens set `--pad-max-h` on a parent.
- **`toolbar='full'`**, below the pad and as wide as the container. Row 1: the allowed colour swatches, each at
  least 44 by 44 CSS px with a 28 px dot; the selected one has a ring and a check mark. If eight swatches do not
  fit at 44 px, they wrap into two rows of four. Row 2: the allowed width buttons (dots of three sizes),
  then Eraser (toggle), Undo, Clear page.
- **`toolbar='minimal'`**, one row: a colour well showing the current colour (opens a 4 by 2 swatch popover
  above the row), one width button that cycles Fine, Medium, Bold, then Eraser, Undo, Clear page.
- **`toolbar='none'`**: no controls; the caller drives the pad through `DrawPadHandle`.
- **Hand.** For `'right'` the frequent trio (Eraser, Undo, Clear page) sits at the right end of its row and the
  limits strip aligns left; for `'left'` the row order and the strip are mirrored.
- **Limits strip**, a 28 px row above the pad, rendered only when a constraint needs it: a line counter chip
  (`maxStrokes`, `noLift`), a time bar (`maxMs`), an ink bar with a small bottle glyph (`inkBudget`).
- `readOnly` hides the toolbar and the strip and ignores touches.

### 3.4 Live ink

```ts
export interface LiveInk {
  readonly role: 'draw' | 'watch';
  readonly channel: string;
  readonly connected: boolean;          // partner heard on this channel within the last 5 s
  readonly active: boolean;             // a stroke is in progress right now
  readonly strokeCount: number;         // committed strokes known on this phone
  snapshot(): Drawing;                  // best current drawing here, the stroke in progress included
  /** Drawer: clear the bound pad (or just the stream if no pad is bound) and tell the watcher.
   *  Watcher: wipe the local view and forget the session, so the next hello re-syncs. */
  clear(): void;
  onChange(fn: () => void): () => void; // fires on every batch, undo, clear and snapshot; not a React render
}
/** `channel` is a full, namespaced channel name owned by the caller, e.g. `party-doodle.ink.<matchId>`.
 *  Changing channel or role resets the hook. `connected`, `active` and `strokeCount` are React state. */
export function useLiveInk(channel: string, role: 'draw' | 'watch'): LiveInk;
```

### 3.5 Storage and export

```ts
export interface SaveOptions {
  private?: boolean;                    // chunks visible to the author only, until revealDrawing
  sealed?: string;                      // both-or-nothing reveal; forces exactly SEALED_CHUNKS chunks
}
export interface SaveInfo { chunks: number; chars: number; epsilon: number }   // epsilon > 1.5 means it was thinned to fit
/** Writes chunk documents `<id>.c0 … <id>.c<n-1>` (each at most 6 KB) under `collection`, and deletes stale
 *  higher-numbered chunks from an earlier save. Optimistic and offline-safe. id: 1..72 chars of [A-Za-z0-9._-]. */
export function saveDrawing(collection: string, id: string, d: Drawing, opts?: SaveOptions): Promise<SaveInfo>;
export function revealDrawing(collection: string, id: string): Promise<void>;   // db.reveal on each private chunk
export function deleteDrawing(collection: string, id: string): Promise<void>;
export function useStoredDrawing(collection: string, id: string): Drawing | undefined;   // ready drawing or undefined
export function useStoredDrawingState(collection: string, id: string | null | undefined): {
  status: 'loading' | 'ready' | 'arriving' | 'locked' | 'missing'; drawing?: Drawing };
/** `<base>.<YYYY-MM>` from a server timestamp, so drawing collections stay small: inkShard('party-doodle.ink', now()). */
export function inkShard(base: string, at: number): string;

/** PNG of the whole page, `px` wide (clamped 64..2048), height round(px / aspect). */
export function drawingToPng(d: Drawing, px: number,
  opts?: { paper?: 'light' | 'dark' | 'transparent' }): Promise<Blob>;           // default 'light'
/** Paint a drawing into a rectangle of the caller's own 2D context (collages). */
export function renderDrawing(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, d: Drawing,
  box: { x: number; y: number; width: number }, opts?: { paper?: 'light' | 'dark' | 'transparent' }): void;
```

### 3.6 Usage examples

Drawer in a live round that also saves for later (Doodle Drift's draw turn):

```tsx
function DrawTurn({ matchId, onDone }: { matchId: string; onDone: (ref: DoodleRef) => void }) {
  const [d, setD] = useState(() => emptyDrawing(1));
  const ink = useLiveInk(`party-doodle.ink.${matchId}`, 'draw');
  async function done() {
    const coll = inkShard('party-doodle.ink', now());
    const id = newId();
    await saveDrawing(coll, id, d);                       // resolves at once, even offline
    onDone({ coll, id, preview: previewOf(d), ms: d.ms });   // the caller puts this in its turn move
  }
  return (<>
    <DrawPad value={d} onChange={setD} ink={ink} constraints={{ maxMs: 75_000 }} />
    <Button block onClick={done} disabled={isBlank(d)}>Send doodle</Button>
  </>);
}
```

Watcher, live while it lasts and replay afterwards:

```tsx
function WatchTurn({ matchId, done, artist }: { matchId: string; done?: DoodleRef; artist: Member }) {
  const ink = useLiveInk(`party-doodle.ink.${matchId}`, 'watch');
  const stored = useStoredDrawingState(done?.coll ?? '', done?.id);
  if (stored.status === 'ready')
    return <DrawingReplay drawing={stored.drawing!} scrub alt={`${artist.name} drew for ${Math.round(done!.ms / 1000)} seconds.`} />;
  if (done) return <DrawingThumb drawing={done.preview} size={320} alt="The doodle, still arriving" />;
  return <LiveCanvas ink={ink} label={`${artist.name}'s page, live`} />;
}
```

A shelf tile, a rule-bent quick sketch, a sealed pair and a collage:

```tsx
<DrawingThumb drawing={keepsake.preview.drawing!} size={96} alt={keepsake.title} />

<DrawPad value={d} onChange={setD} toolbar="minimal" aspect={0.8}
         constraints={{ maxStrokes: 8, undo: false }} onLimit={() => setHint('All 8 lines used.')} />

await saveDrawing('party-date-night.sketches', `${stageId}.${me.id}`, d, { sealed: stageId });
const mine = useStoredDrawingState('party-date-night.sketches', `${stageId}.${me.id}`);
const theirs = useStoredDrawingState('party-date-night.sketches', `${stageId}.${partner.id}`);  // 'locked' until I save

const png = await drawingToPng(d, 1024);                 // then blobs.upload(png) or compose with renderDrawing
```

## 4. Rules and mechanics

### 4.1 Coordinates, units and numbers

- **Quantised space.** `x = clamp(round(cssX / W * 1023), 0, 1023)`, `y = clamp(round(cssY / H * 1023), 0, 1023)`
  where W and H are the pad's CSS size and `H = W / aspect`.
- **Page units (u).** All geometry (distances, tolerance, ink, line width) is measured in u, where the page is
  1023 u wide: `ux = x`, `uy = y / aspect`. A 0.8 page is 1023 u wide and about 1279 u tall. On a 358 px wide
  pad, 1 u is about 0.35 CSS px.
- **Line width.** `WIDTHS = [6, 14, 30]` u (about 2, 5 and 10.5 CSS px on a 358 px pad). Rendered width is
  `max(1.25 CSS px, WIDTHS[w] * scale)`. Eraser strokes render at `WIDTHS[w] * 3`. In `DrawingThumb` the floor
  is 1 CSS px and widths are multiplied by 1.5 when `size < 96`.

| Constant | Value | Meaning |
|---|---|---|
| `MIN_DIST` | 3 u | A new point closer than this to the last kept point is dropped (its dt carries to the next kept point). The final point of a stroke is always kept if it differs from the last kept point. |
| `COMMIT_EPSILON` | 1.5 u | Simplification applied to each stroke when it is committed. |
| `MAX_POINTS_PER_STROKE` | 3,000 | The stroke ends itself (`'full'`) when reached. |
| `MAX_POINTS` / `MAX_STROKES` | 12,000 / 400 | Per drawing. At either cap new strokes are refused with `'full'`. |
| `DT_MAX` | 10,000 ms | Largest dt stored. |
| `DPR_CAP` | 2 | Canvas backing store = CSS size times `min(devicePixelRatio, 2)`. |
| Accidental touch | under 12 u and under 150 ms | Discarded silently when `noLift` is on, or when `maxStrokes` is set with `undo: false`. |
| Dot ink cost | 12 u | Ink charged for a one-point stroke. |
| Ink tolerance | 2 u | `violations` allows this much overshoot from rounding. |
| Decoder guards | 2,000 strokes, 60,000 points | Larger input throws `DrawingDecodeError`. |

### 4.2 The drawing clock and `ms`

- The clock starts at the **first pointer-down** on a pad (not at mount) and then runs on `performance.now()`
  without pausing, including between strokes and while the app is in the background.
- `stroke.t` is the clock at pointer-down. A point's time is `stroke.t` plus the sum of dt up to it.
- `Drawing.ms` is the clock at the latest change (commit, undo, clear), never less than the end of the last
  stroke. Clear does not reset it. Undo does not give time back.
- When a pad adopts a non-blank `value` from outside (remount, restored draft) the clock resumes from
  `value.ms` at the next pointer-down; time away is not counted.

### 4.3 Capture

- Raw Pointer Events on the pad element, **not** the Game kit gesture recogniser: ink needs every sample, and
  `createInput` reports gestures. Use `event.getCoalescedEvents()` when it exists and returns samples;
  otherwise use the event itself. (If `docs/api/gamekit.md` shows `createInput` passing raw coalesced samples
  through, it may be used instead; behaviour below does not change.)
- On pointer-down: `setPointerCapture`, check `canStartStroke`, start the active stroke with the current tool.
  Only one pointer draws. Other pointers are ignored while a stroke is active. If a pen
  (`pointerType === 'pen'`) is drawing, touches are ignored.
- Each sample: quantise, apply `MIN_DIST`, call `admitPoint`, draw the new segment immediately in the event
  handler. No React state changes per point; the active stroke lives in a ref.
- Pointer-up, pointer-cancel, `readOnly` turning true, page hidden (`visibilitychange`) or a limit all **commit**
  the stroke: append the final point, simplify the stroke with `COMMIT_EPSILON`, push it, call `onChange` with a
  new `Drawing` object. The canvas is not redrawn at commit (the tolerance is about half a CSS pixel), which
  avoids a visible snap.
- A stroke that leaves the page keeps going: coordinates clamp to the edges.
- **No gesture leaks.** The pad element has `touch-action: none`, `user-select: none`,
  `-webkit-user-select: none`, `-webkit-touch-callout: none`, `overscroll-behavior: contain`; a non-passive
  `touchmove` listener calls `preventDefault` (older iOS); `contextmenu` and `gesturestart` are prevented.
  Toolbar buttons use `touch-action: manipulation` so fast Undo taps never zoom.
- An eraser stroke on a page with no ink is not committed.

### 4.4 Rendering (one geometry for every surface)

- **Layers.** Paper is never painted into the ink canvas on screen: it is the element's CSS background
  (`PAPER.light` or `PAPER.dark`). Ink is drawn on a transparent canvas; eraser strokes use
  `globalCompositeOperation = 'destination-out'`. `drawingToPng` and `renderDrawing` draw ink on a transparent
  scratch layer first, then composite it over a paper fill, so erasing always shows paper.
- **Colours.** A stroke stores a palette index. On light paper it is drawn with `PALETTE[i]`, on dark paper with
  `PALETTE_DARK[i]`. A drawing therefore looks right in both themes and a theme switch triggers a redraw.
- **Curve.** Round caps and joins. One point: a filled circle of the line width. Two points: a straight line.
  Three or more: move to p0; line to mid(p0, p1); for each interior point p_i a quadratic curve with control
  p_i ending at mid(p_i, p_i+1); line to the last point. The pad draws this incrementally (one quadratic per
  new point, plus the short tail to the newest point so ink never lags the finger); pad, live view, replay,
  thumbnail and PNG all go through the same `renderStroke` code.
- **Flattening.** Replay and live playout use `flattenStroke(stroke, 6)`: the curve above sampled as a polyline
  with steps of at most 6 u, each sample carrying a time interpolated along arc length between the original
  points. Drawing a prefix of that polyline is then an exact prefix of the final picture.
- **Full redraws** happen only on undo, clear, resize, theme change, an outside `value` change and replay
  seeks. A 300-stroke page redraws in a few milliseconds.
- **Canvas.** One 2D canvas per surface, `desynchronized: true` requested where supported, backing store sized
  by `DPR_CAP`, resized through a `ResizeObserver`.

### 4.5 Tools: undo, clear, eraser

- Tool state is `{ color, width, erase }`, starting at the first allowed colour, Medium (or the first allowed
  width) and `erase: false`. It is not persisted between mounts. Picking a colour turns the eraser off.
- **Undo** removes the last committed stroke (ink or eraser). Depth is unlimited. There is no redo in v1.
  Undo and Clear are disabled while a finger is down.
- **Clear page** removes every stroke. It needs no confirmation because the next Undo, if it is the very next
  action, restores the whole page. After any new stroke the cleared page is forgotten.
- **Eraser** is a stroke with `erase: true` at three times the selected width. It is unavailable (hidden)
  whenever `maxStrokes`, `noLift` or `inkBudget` is set.
- With `undo: false` both Undo and Clear page are hidden and the handle's `undo()` and `clear()` do nothing.

### 4.6 Constraints

All enforcement is on the drawer's phone, in `canStartStroke` and `admitPoint`. The watcher only renders.

| Constraint | Rule | When hit |
|---|---|---|
| `maxStrokes: n` | At most n strokes on the page. Undo (if allowed) frees one. | A touch at the cap is refused: limit `'strokes'`. |
| `noLift` | Exactly one stroke. | A second touch is refused: `'lift'`. Undo (if allowed) lets them try again. |
| `maxMs` | Clock limit from the first touch. | At the limit the active stroke is committed without the late point, the pad locks completely (no drawing, undo or clear), limit `'time'` fires once. A timer ends the stroke even if the finger is still. |
| `inkBudget: u` | Total path length of ink strokes; a dot costs 12 u. Undo gives ink back. | The stroke is cut exactly where the ink runs out: the last segment is shortened to the remaining length (its dt scaled by the same fraction), then committed: `'ink'`. Later touches are refused with `'ink'`. |
| `colors`, `widths` | Only these appear in the toolbar; the handle's `setTool` ignores others. An empty list means `[0]`. | Not applicable. |
| `undo: false` | No take-backs. | Not applicable. |

- Limits combine; the first one reached wins. `allowance` returns what is left of each.
- A `value` that already breaks the rules is shown as it is; the pad simply refuses further strokes.
- `violations(d, c)` reports a finished drawing that breaks the rules (more strokes than `maxStrokes`; more
  than one with `noLift`; ink over budget plus tolerance; a stroke ending after `maxMs + 50`; a colour or width
  outside the lists; any eraser stroke when a stroke, lift or ink limit is set).
- A game that wants a wall-clock deadline instead of "from first touch" flips `readOnly` itself; the pad
  commits the stroke in progress.

### 4.7 Live ink protocol

Transport: the SDK channel named by the caller. Messages are JSON, best-effort, in order, at most 16 KB, never
echoed. The drawer's hook creates a random 6-character session id `s` on mount. `q` is a sequence number.

```ts
type Style = [color: number, width: number, erase: 0 | 1, t: number];
type InkMsg =
  | { k: 'hi';   s: string; q: number; n: number; a: 1 | 0.8; m: 0 | 1 }     // drawer hello and heartbeat
  | { k: 'b';    s: string; q: number; i: number; st?: Style; p: number[]; e?: 1 }   // batch of points
  | { k: 'u';    s: string; q: number; n: number }                            // undo: n strokes remain
  | { k: 'c';    s: string; q: number }                                       // clear
  | { k: 'snap'; s: string; q: number; part: number; parts: number; d: string; m: 0 | 1 }
  | { k: 'w';    s: string | null; need: 0 | 1 };                             // watcher hello, heartbeat, snapshot request
```

Drawer:

1. Sends `hi` on mount, every 2 s, and at once on any `w` whose `s` is not its own. `n` is the committed stroke
   count, `m` is 1 while a stroke is in progress, `q` is the last data sequence sent (heartbeats do not
   increment it).
2. While a stroke is active a 50 ms timer sends one `b` with the points admitted since the last batch (raw
   post-filter points, as x, y, dt triples). The first batch of a stroke carries `st`; `i` is the index the
   stroke will have. Stroke end sends the remaining points at once with `e: 1`. No traffic while idle except
   heartbeats. Each `b`, `u`, `c` increments `q` by one.
3. Undo sends `u` with the new count. Clear sends `c`. Undo-after-clear (page restored) and any outside change
   of the pad's `value` send `c` followed by an unsolicited snapshot.
4. On `w` with `need: 1`: flush the pending batch, then send a snapshot: `d = encodeDrawing(committed strokes
   plus the stroke in progress as the last stroke)`, `m: 1` if that last stroke is still in progress, `q` the
   current sequence, split into parts of at most 12,000 characters. At most one snapshot per 500 ms; a request
   during the cool-down is answered when it ends.
5. `connected` is true while any `w` arrived in the last 5 s. A read-only or locked pad still answers.

Watcher (pure reducer `watchReduce(state, msg) → { state, need, redraw }`, unit-tested):

1. Sends `w` on mount, every 2 s, and immediately when `need` turns on (at most one per second).
2. **Unknown or new session.** A `hi` or `snap` with a different `s` resets local state. If that `hi` has
   `n: 0, m: 0` the watcher adopts `q` and is in sync; otherwise it needs a snapshot. Other messages from an
   unknown session set `need` and are dropped.
3. **In sync.** `q === last + 1`: apply. `q <= last`: duplicate, ignore. `q > last + 1`: gap; buffer the
   message, start syncing, set `need`.
4. **Applying.** `b` with `st` starts the active stroke (if `i` is not the current stroke count: treat as a
   gap). `b` appends points. `e: 1` commits it. `u` truncates to `n` strokes (clamped) and drops the active
   stroke. `c` empties everything.
5. **Syncing.** `b`, `u`, `c` are buffered (at most 400; overflow empties the buffer and asks again). When all
   parts of a snapshot for the same `q` have arrived (any order; an incomplete set is discarded after 3 s):
   replace strokes with the decoded drawing, move its last stroke to "active" if `m` is 1, set `last = q`, then
   replay buffered messages with `q > last` in order and drop the rest. A remaining gap asks again.
6. A snapshot with `q >= last` is adopted even when not syncing (it is a reset).
7. **Heartbeat check.** A `hi` for the known session with `q > last`, or with `q === last` but a different
   stroke count or in-progress flag, sets `need`. This catches a lost final batch within 2 s.
8. `connected` is true while any drawer message arrived in the last 5 s.

Playout on the watcher: received points of the active stroke are drawn in real time using their dt, at double
speed when more than 120 ms of points are queued and all at once when more than 400 ms are queued or when the
next stroke begins. With reduced motion every batch is drawn on arrival. Latency target: a point is on the
partner's screen within 50 ms plus network time plus one frame.

`LiveInk.snapshot()` on the watcher returns the received strokes (the active one included) with `ms` set to the
latest point time. It is good enough to keep a picture on screen and not good enough to store.

### 4.8 Replay

- `buildTimeline(d, gapCap = 800, holdCap = 1200)`: strokes in order. `dur_k` is the sum of the stroke's dt,
  each dt capped at `holdCap`. `start_0 = 0`. `start_k = start_(k-1) + dur_(k-1) + min(max(0, gap_k), gapCap)`
  where `gap_k = t_k − (t_(k-1) + raw duration of stroke k-1)`. `total = start_last + dur_last`. With
  `gapCap = Infinity` and `holdCap = Infinity` the timeline is the recording, shifted to start at 0.
- Playback position is `T = (performance.now() − startedAt − pausedFor) × speed`, evaluated every animation
  frame; every flattened sample with time at most T is drawn, plus the partial segment to the interpolated pen
  position. A point therefore appears within one frame of its scheduled time (target: within 50 ms at 30 fps
  or better). Playback pauses while the page is hidden.
- Real-time padding that does not scale with speed: `LEAD_IN` 300 ms before the first point, `END_HOLD` 400 ms
  after the last. `onEnd` fires once per mount, when playback first reaches the end naturally or through Skip.
  Seeking to the end with the scrubber and "Watch again" do not fire it.
- Without `scrub`: no controls while playing (plus "Skip" if `skippable`); after the end a small "Watch again"
  button sits in the page corner.
- With `scrub`: Play/Pause, a `Slider` over 0..total, and a speed button cycling 1x, 2x, 4x. Dragging pauses,
  redraws at the dragged time, and resumes on release if it was playing.
- A drawing without timing (a decoded preview: every dt is 0) shows the finished picture at once, hides the
  controls and fires `onEnd` after `END_HOLD`.
- Reduced motion: `autoPlay` is treated as false. The finished picture is shown with a "Play it back" button;
  `onEnd` fires after `END_HOLD` so game flow never stalls.

### 4.9 Simplify, encode, preview

**`simplify(d, epsilon = 1.5)`**. Ramer–Douglas–Peucker per stroke in page units (y divided by aspect), with an
explicit stack (no recursion). First and last points are always kept; strokes of one or two points are
unchanged. The dt of each removed point is added to the next kept point, so every stroke's duration is
unchanged. Returns a new drawing; `epsilon <= 0` returns `normalizeDrawing(d)`.

**Binary layout** (before base64url without padding, alphabet `A–Z a–z 0–9 - _`; the encoder is hand-written
over a `Uint8Array`, no `btoa` or `Buffer`). `varint` is unsigned LEB128; `zigzag(n) = (n << 1) ^ (n >> 31)`.

```
byte    version = 1
byte    flags: bit 0 = aspect is 0.8, bit 1 = timed; other bits 0
varint  ms                               (timed only)
varint  stroke count
per stroke:
  byte    color (bits 0–2) | width (bits 3–4) | erase (bit 5)
  varint  point count n (>= 1)
  varint  t − previous stroke's t        (timed only; the first stroke stores t)
  varint  x0, varint y0
  n − 1 times:  varint zigzag(dx), varint zigzag(dy), varint dt (timed only)
```

- `encodeDrawing` normalises first. `decodeDrawing(encodeDrawing(d))` deep-equals `normalizeDrawing(d)`.
- With `{ timing: false }` the decoded drawing has every `t` and dt at 0 and `ms: 0`; stroke order is kept.
- The decoder throws `DrawingDecodeError` on an unknown version, unknown flag bits, truncated input, a
  character outside the alphabet, zero points in a stroke, or the guards in 4.1. Width index 3 is read as 2.
- Measured on synthetic 60-second doodles: 650 to 1,400 kept points, about 3.2 bytes per point, 2.9 to 5.7 KB
  encoded. The 12 KB target leaves more than double headroom.

**Fitting** (internal `fit(d, maxChars, timing)`, shared by `previewOf` and `saveDrawing`): encode; while the
result is too long, re-simplify the original with the next epsilon in `[2, 3, 4, 6, 9, 13, 18, 25, 35]`; if it
is still too long at 35, remove the shortest remaining ink stroke (by path length) and try again until it
fits. `previewOf` fits with timing off; it throws `RangeError` when `maxBytes < 256`. Encoded strings are
ASCII, so characters equal bytes.

### 4.10 Storage

- `saveDrawing` fits the drawing with timing on to `SAVE_MAX_CHARS` (29,500, five chunks) or, when sealed, to
  `SEALED_CHUNKS × CHUNK_CHARS` (11,800). It splits the string into pieces of at most 5,900 characters and
  writes them in **one `db.batch`** of `set` operations without `ifRev`, together with `del` operations for any
  cached `<id>.c<k>` with `k >= n`. Resolves when applied locally.
- Sealed saves always write exactly two chunks (the second may hold an empty string) with seal keys
  `<sealed>.c0` and `<sealed>.c1`, so both partners' documents pair up and the server reveals all four together.
  Each partner uses their own `id` (include the member id).
- Private saves pass `private: true` on every chunk; `revealDrawing` calls `db.reveal` for each (needs the
  server; rejects with `OfflineError` when offline).
- `useStoredDrawingState` reads `useCollection(collection)`, keeps documents whose id is `<id>.c<digits>` and:
  `loading` while the collection loads; `missing` if none exist; `locked` if any is locked (a sealed drawing
  the viewer may not see yet); `arriving` if chunks are absent, disagree on `sum` or `n`, or the joined string
  fails its length or checksum; `ready` with the decoded drawing otherwise (memoised by `sum`). A string that
  passes the checksum and still fails to decode is reported as `missing` with one console warning.
- Drawings are write-once by convention: a new drawing gets a new id. Re-saving an id is allowed and safe.
- Either partner may call `deleteDrawing` on a shared drawing.
- Collections: the caller owns and names them. Because the hook loads a whole collection, callers keep each
  drawing collection under about 300 drawings by sharding with `inkShard` and storing the collection name next
  to the id.

## 5. Data model

The kit owns no collection. It defines one document shape, written under the caller's namespace, one setting
and one family of channel messages.

```ts
/** Document id `<drawingId>.c<i>`, in a collection chosen by the caller (e.g. `party-doodle.ink.2026-12`). */
export interface DrawingChunkDoc {
  k: 'ink';                  // marks the document as a Canvas Kit chunk
  v: 1;
  i: number;                 // chunk index, 0-based
  n: number;                 // total chunks of this drawing
  len: number;               // length of the whole encoded string
  sum: number;               // FNV-1a 32-bit of the whole encoded string (unsigned), same on every chunk
  data: string;              // at most 5,900 characters; the whole document JSON stays under 6 KB
}
```

| Item | Kind | Notes |
|---|---|---|
| Chunk documents | synced documents, plain `set` in one batch | Shared by default. No compare-and-set anywhere in this kit. |
| Private drawing | `WriteOpts.private` on every chunk | Invisible to the partner until `revealDrawing`. |
| Sealed drawing | `WriteOpts.sealed = '<key>.c0'` / `'<key>.c1'` | Partner sees `locked` chunks until both have saved. |
| Preview string | not a document | At most 2 KB; lives inside the caller's own document (keepsake `preview.drawing`, a turn move). |
| Drawing hand | `useMySetting('party-canvas-kit.hand', 'right')` | Per member, synced across their devices. |
| `InkMsg` (section 4.7) | ephemeral channel traffic | Never stored. Channel name supplied by the caller, namespaced `<module-id>.ink.<scope>`. |
| Tool state, undo memory, clock | component state | Not stored. |

Sizes: a typical doodle is one chunk document; the hard ceiling is five (30 KB). A keepsake preview adds at most
2 KB to the keepsake document.

## 6. Content needed

The kit ships no word lists or levels. Its content is the palette, its interface copy, the constraint presets
and test fixtures.

### 6.1 Palette and paper (final values; contrast checked against its own paper)

| # | Name | Light paper `#FBF5E6` | Contrast | Dark paper `#17313B` | Contrast |
|---|---|---|---|---|---|
| 0 | Ink | `#23323A` | 12.2 | `#F4ECDA` | 11.6 |
| 1 | Coral | `#D4443A` | 4.1 | `#FF8473` | 5.7 |
| 2 | Amber | `#B36F00` | 3.7 | `#FFC94A` | 8.9 |
| 3 | Kelp | `#2E8550` | 4.2 | `#6AD192` | 7.2 |
| 4 | Lagoon | `#1F78B4` | 4.4 | `#62C2F2` | 6.8 |
| 5 | Plum | `#7B50B8` | 5.2 | `#BBA0F2` | 6.1 |
| 6 | Driftwood | `#8A5A33` | 5.4 | `#D6AA7E` | 6.4 |
| 7 | Blossom | `#CC3F8A` | 4.2 | `#FF8FC8` | 6.5 |

Every ink is at least 3.7 to 1 against its paper. These hex values are drawing data, the one place the kit may
use raw colours; all interface chrome uses semantic tokens. `'auto'` paper resolves from the theme preference
(`PREF.theme`, with `prefers-color-scheme` for `'system'`), or from the UI kit's theme hook if it has one.

### 6.2 Interface copy (complete list; warm, short, never about the partner's pace)

| Where | Text |
|---|---|
| Blank pad hint | "Doodle here" |
| Tool labels | "Ink", "Coral", … (colour names) · "Fine line", "Medium line", "Bold line" · "Eraser" · "Undo" · "Clear page" |
| Line counter | "5 lines left" · "1 line left" · "All lines used" |
| Stroke cap refused | "All 8 lines used." With undo allowed: "All 8 lines used. Undo to swap one." |
| No-lift chip | "One line, no lifting" |
| No-lift refused | "That was your one line." With undo allowed: "That was your one line. Undo to try again." |
| Time bar, before first touch | "The clock starts with your first line." |
| Time announcements | "30 seconds left" · "10 seconds left" · "Time. Pens down." |
| Ink bar | label "Ink" · when empty "The ink has run dry." |
| Page full | "This page is full. Undo or clear to keep going." |
| Live pad, partner watching | "Live" (dot plus word) |
| LiveCanvas waiting | "A fresh page. Ink shows up here as {name} draws." |
| LiveCanvas not connected | "Live ink is resting. The finished doodle lands here either way." |
| Replay controls | "Play" · "Pause" · "Watch again" · "Skip" · "Play it back" · "Replay speed, 2 times" · "Replay position" |
| Blank replay | "A blank page" |
| Stored drawing arriving (for callers) | "The ink is still arriving." |
| Settings row | "Drawing hand" · "Right" · "Left" |

### 6.3 Text alternatives

Callers write the `alt` for each replay. `defaultAlt` builds a neutral base; games add what matters. Examples
of the expected shape:

1. "Sam drew for 42 seconds; the word was lighthouse."
2. "A doodle by Rio: 17 lines in 42 seconds, in Ink, Coral and Kelp."
3. "Your eight-line sketch of 'our first kitchen'."
4. "Sam's one-line portrait of you, drawn in 10 seconds."
5. "A blank page."

Never describe quality, and never reveal a secret word before the game has revealed it.

### 6.4 Constraint presets (`CONSTRAINT_PRESETS`, the full v1 set)

| id | Title | Blurb | Constraints |
|---|---|---|---|
| `eight-lines` | Eight Lines | "Eight lines. Spend them wisely." | `{ maxStrokes: 8 }` |
| `one-breath` | One Breath | "One line. Don't lift your finger." | `{ noLift: true }` |
| `ten-seconds` | Ten Seconds | "Ten seconds from the first touch." | `{ maxMs: 10000 }` |
| `last-drop` | Last Drop | "The bottle is nearly empty. Draw small." | `{ inkBudget: 2500 }` |
| `two-crayons` | Two Crayons | "Coral and Lagoon. That's the whole box." | `{ colors: [1, 4] }` |
| `fat-marker` | Fat Marker | "Bold lines only. Details are for other days." | `{ widths: [2] }` |
| `no-take-backs` | No Take-backs | "No undo. Every line stays." | `{ undo: false }` |
| `squall` | Squall | "Five lines, twenty seconds, no undo. Good luck." | `{ maxStrokes: 5, maxMs: 20000, undo: false }` |

Games may use these or pass their own constraints. Titles and blurbs are shown by the calling game.

### 6.5 Fixtures (`fixtures.ts`, generated by seeded functions, not hand-typed arrays)

`fixtureDot()`, `fixtureLine()`, `fixtureSpiral()` (one 400-point stroke), `fixtureScribble(seed, strokes,
pointsPerStroke)`, `fixtureMinuteDoodle()` (30 strokes, about 35 s of pen-down time over a 60 s clock, three
colours, one eraser stroke), `fixtureHeavy()` (300 strokes, 11,000 points). Used by unit tests, the playground
and the README.

## 7. Rewards, notifications, activity-feed moments, stats tracked

The kit grants nothing and posts nothing: no rewards, notifications, feed posts or stats. Party features do all
of that through `finishPlay` in `party-play-kit`. Drawing time, stroke count and ink used are never rewarded
(overview 5.2: effort metrics are not reward inputs).

What the kit hands callers for their own use:

- `drawingFacts(d)` for stats such as `party.doodle.secondsDrawn` or for alt text.
- `previewOf(d)` for `NewKeepsake.preview.drawing` (kind `'doodle'`).
- `drawingToPng` for a blob to offer to Together's memories, where the caller's spec allows it.

## 8. Juice and delight

- **Ink under the finger.** Segments are drawn inside the pointer event, with coalesced samples, so the line
  keeps up with a fast scribble.
- **Pen tip.** In `LiveCanvas` and `DrawingReplay` a 10 px ring in the artist's member colour rides the newest
  point. When a stroke ends the ring widens and fades over 300 ms.
- **Paper.** Warm cream by day, deep navy by night, with a soft inner shadow and one folded corner drawn in CSS.
- **Clear page** wipes left to right in 200 ms, on both phones. **Undo** redraws at once.
- **Ink bottle.** The ink bar's bottle glyph drains as the budget is used and gives one small wobble at 20%.
- **Time bar** shifts from `primary` to `warn` in the last 10 seconds; the text announcements carry the meaning.
- **Sound and haptics**, all through `@/core/fx`: tool pick `sfx.play('tap')` and `haptics.light()`; undo
  `sfx.play('slide')`; clear `sfx.play('whoosh')`; a refused touch or a limit `sfx.play('tick')` and
  `haptics.medium()`; last five seconds of a time limit one `tick` per second. No sound per stroke and none on
  the watcher's phone or in replays (the calling game owns reveal sounds).
- **Otter cameo.** None inside the kit, which has no otter dependency. The pen-tip ring uses the partner's
  member colour so the watcher reads it as "their" paw; games place `PartnerOtter` next to the page.
- Reduced motion removes the wipe, the ring animation, the wobble and live playout smoothing; nothing else
  changes.

## 9. Accessibility and settings

- **Text alternative.** `DrawingReplay` requires `alt`; its canvas is `role="img"` with that label.
  `DrawingThumb` and `LiveCanvas` take `alt` / `label`; a thumbnail without `alt` is `aria-hidden`.
- **Controls.** Every control is a real button at least 44 by 44 CSS px with an accessible name from 6.2.
  Swatches show a ring and a check mark when selected and are named by colour, so nothing depends on colour
  alone. Toggle state uses `aria-pressed`. The scrubber exposes `aria-valuetext` ("12 of 42 seconds").
- **Announcements.** One polite live region per pad announces limit changes: lines left (on change), the three
  time marks, ink empty, page full. Never once per second.
- **Left-handed option.** `useDrawHand()` reads and writes the member setting; `DrawSettings` is the ready-made
  row. `DrawPad`'s `hand` prop overrides it for one screen.
- **Reduced motion.** As in sections 4.8 and 8.
- **Text scaling.** Toolbar labels are icons with names; hints wrap; the layout holds at 200% text size.
- **Drawing is not required.** The pad cannot be operated without a pointer. Every feature that uses `DrawPad`
  provides a way forward that needs no drawing (skip, pass, or type instead); that duty is on the feature and
  is repeated in the README.
- **Settings owned by the kit:** drawing hand only. Paper follows the app theme. Sound and haptics follow the
  device preferences through `@/core/fx`.

## 10. Acceptance checklist

1. `encodeDrawing` then `decodeDrawing` deep-equals `normalizeDrawing(d)` for every fixture and for 200 seeded
   random drawings, both aspects, with eraser strokes and one-point strokes.
2. `fixtureMinuteDoodle()` encodes to under 12,000 characters; `previewOf` of every fixture, `fixtureHeavy()`
   included, is at most 2,048 characters and decodes to a drawing with the same aspect.
3. `simplify` never adds points, keeps first and last points and each stroke's duration, leaves every removed
   point within epsilon of the simplified line, and is idempotent for the same epsilon.
4. Each constraint is enforced exactly: the ninth touch under `maxStrokes: 8` is refused; `noLift` allows one
   stroke; `inkBudget` cuts the stroke so `inkUsed` is within 2 u of the budget; `maxMs` locks the pad and
   commits the stroke in progress; `colors` and `widths` limit the toolbar; `undo: false` hides Undo and Clear.
5. Undo removes one stroke at a time; Clear then Undo restores the whole page; neither works mid-stroke.
6. Dragging on the pad inside a scrolling `Screen` leaves `scrollTop` unchanged, and pinching or double-tapping
   the pad does not zoom the page.
7. The canvas backing width equals the CSS width times `min(devicePixelRatio, 2)` at device pixel ratios 1, 2
   and 3.
8. In the playground's performance probe a synthetic 2,000-sample stroke averages under 1 ms of handler time
   per sample in desktop Chromium, and `fixtureHeavy()` redraws fully in under 8 ms.
9. A replay of a fixture whose timeline total is 3,000 ms fires `onEnd` 3,700 ms after it starts at 1x and
   1,450 ms at 4x, each within 50 ms; with `scrub`, dragging to the middle shows exactly the strokes whose
   start is before that time.
10. With reduced motion the replay shows the finished picture, offers "Play it back", and still fires `onEnd`.
11. `DrawingThumb` renders from a `Drawing` and from an encoded string, and renders the squiggle placeholder
    for the string `"not-a-drawing"` without throwing.
12. `saveDrawing` writes documents no larger than 6 KB each; `useStoredDrawingState` moves through `loading` to
    `ready` and returns a drawing equal to the saved one; re-saving a shorter drawing under the same id leaves
    no stale chunk; `deleteDrawing` leaves `missing`.
13. `drawingToPng(d, 512)` returns an `image/png` blob that decodes to 512 by 512 (or 512 by 640 for a 0.8
    page) with paper visible where the eraser passed.
14. **Two phones, live.** A opens the pad as drawer and B the live view as watcher. A draws three strokes in
    two colours: each appears on B before A's next stroke ends. A taps Undo: B shows two strokes. A taps Clear
    page: B's page is blank. A taps Undo: B shows two strokes again.
15. **Two phones, late joiner.** A draws four strokes while B is on another screen, then starts a fifth and
    holds. B opens the watcher view: within 1.5 s B shows four strokes plus the fifth in progress, and the
    rest of the fifth stroke continues without a break or a duplicated segment.
16. **Two phones, dropped batch.** With one `b` message discarded in the test harness, B's picture matches A's
    stroke count again within 3 s.
17. **Two phones, offline partner.** B is offline. A draws and saves two drawings; `saveDrawing` resolves at
    once and A can replay both. B comes back: both drawings reach `ready` and replay with the same stroke count
    and total time as on A. A reopens later and sees the same two replays.
18. **Two phones, sealed.** A saves a sealed sketch: B's state for A's id is `locked` and shows nothing of it.
    B saves theirs: both phones reach `ready` for both ids without a reload.
19. Left-hand setting mirrors the tools row and persists for that member on a second device.
20. `node scripts/check.mjs party-canvas-kit` is clean; the kit imports only from `@/core/*`, installed
    packages and its own folder; no console errors; no network requests other than `/api`.

## 11. Build notes

**Size.** About 1,500 to 1,800 lines excluding tests and fixtures: the top of M. If it has to shrink, cut in
this order and record it in the README: the `sealed` save option, live playout smoothing (draw batches on
arrival), `renderDrawing` as a public export.

**Files.**

```
index.ts            public entry: re-exports only
types.ts            Stroke, Drawing, DrawConstraints, PadLimit, props types   (write first: it is the contract)
constants.ts        palette, paper, widths, LIMITS, copy strings, CONSTRAINT_PRESETS
drawing.ts          emptyDrawing, isBlank, normalizeDrawing, inkUsed, drawingFacts, defaultAlt
geometry.ts         page-unit maths, RDP, simplify, flattenStroke, path length
codec.ts            varint, zigzag, base64url, encode, decode, FNV-1a
fit.ts              fit ladder, previewOf
constraints.ts      allowance, canStartStroke, admitPoint, violations
timeline.ts         buildTimeline, position lookup
render.ts           renderStroke (full and incremental), renderDrawing, palette and paper resolution
InkSurface.tsx      canvas element: sizing, DPR cap, resize redraw, gesture guards
DrawPad.tsx         pointer capture, clock, commit, undo and clear, constraint wiring, ink binding
Toolbar.tsx         full and minimal toolbars, limits strip, live region
liveProtocol.ts     InkMsg, watchReduce, buildSnapshot                      (pure)
useLiveInk.ts       channel wiring, 50 ms batcher, heartbeats, cool-downs
LiveCanvas.tsx      watcher view and playout
DrawingReplay.tsx   playback loop, scrubber, controls
DrawingThumb.tsx
storage.ts          saveDrawing, revealDrawing, deleteDrawing, hooks, inkShard
png.ts              drawingToPng (OffscreenCanvas with a detached canvas fallback)
settings.tsx        useDrawHand, DrawSettings
fixtures.ts         seeded fixtures
dev/Playground.tsx  dev harness (page: dev/demo.html): pad + live role switch, replay, thumbs, limits, performance probe
e2e.play.mjs        the two-phone scenarios of section 10
README.md           API with the examples from 3.6, deviations, the "drawing is not required" duty
```

**Pure units that need unit tests** (node environment, no canvas):

- `codec`: round trips (item 1), untimed encoding, every decoder error path, varint and zigzag edges (0, 127,
  128, negative deltas, 1023), base64url with all three padding remainders.
- `geometry`: the simplify bounds of item 3, both aspects, degenerate strokes (all points equal, two points),
  flatten step never above 6 u and times non-decreasing.
- `fit`: preview size for every fixture; the ladder order; the stroke-dropping fallback ends.
- `constraints`: each rule alone and combined; ink cut interpolation and dt scaling; accidental-touch discard;
  allowance after undo; `violations` on legal and illegal drawings.
- `timeline`: gap and hold capping, strict mode, single stroke, blank drawing, untimed drawing.
- `liveProtocol`: late joiner with a stroke in progress; batches buffered between request and snapshot applied
  exactly once; a lost batch; undo and clear; a new session id; duplicates; snapshot parts out of order; buffer
  overflow.
- `storage`: chunk splitting and joining, checksum mismatch gives `arriving`, stale-chunk deletion list, id
  validation (against a small in-memory fake of `db` passed in, not a mock of the SDK module).
- `drawing`: normalisation rules, `defaultAlt` wording for 0, 1 and several colours.

**Verified in the playground by `e2e.play.mjs`:** items 6 to 19, with `node scripts/play.mjs party-canvas-kit`. A kit
has no route; the script opens the kit's own page, `src/kits/party-canvas-kit/dev/demo.html`, on both phones.

**Platform assumptions, checked against `docs/api/*.md`.**

1. `db.batch` without `ifRev` is optimistic and offline-safe: holds.
2. Sealed documents pair by seal key within a collection, whatever their ids: holds. The server opens a key once two
   different members have written under it, so both partners must use the same `sealed` key and the same collection
   **shard**. When a round can cross midnight on the last day of a month, take the shard from the round, not from
   today's date.
3. Channels deliver in order and never echo to the sender: holds. Messages are dropped while either side is offline,
   which the snapshot request in 4.7 covers.
4. `useMySetting` accepts a kit-namespaced key: holds.
5. Game kit input now has `coalesced: true`, which passes every batched touch sample. Raw Pointer Events stay the
   choice here (pointer capture and palm rules need them); do not rewrite working code for it.

**Risks.**

- Older iOS Safari lacks `getCoalescedEvents`; the fallback path gives fewer samples, which the curve rendering
  hides. Test on WebKit in the play run if available.
- Pointer capture plus `touch-action: none` inside a scrolling `Screen` is the usual source of leaked scroll;
  item 6 exists for that.
- A 16 KB channel cap: snapshots are split at 12,000 characters; batches are far below it.
- `useCollection` loads whole collections, so unsharded drawing collections would grow without bound; the
  README repeats the `inkShard` guidance.
- `OffscreenCanvas.convertToBlob` is missing on some browsers; `png.ts` falls back to a detached canvas and
  `toBlob`.
- The live reducer is where subtle duplication bugs hide; keep it pure and test it before wiring the hook.

**v1:** everything in sections 3 to 5: format, palette, pad with undo, clear, eraser, three toolbars, read-only,
all constraints and presets, live ink with snapshots and playout, replay with scrubber and speeds, thumbnails,
simplify, codec, previews, chunked storage with private and sealed options, PNG export, hand setting.

**Later:** fill tool; shape stamps; fold-over reveal masks; frame animation; redo; a device-local draft
(`useDrawingDraft`) that survives a reload mid-doodle; a steadier-hand smoothing setting; two drawers on one
page; pressure-sensitive width for pens; pinch-zoom for detail work.

---

## Changes

Corrections made in review. No format, name or signature changed, and the built kit needs no change.

- **Section 11:** the playground is `dev/Playground.tsx` on `dev/demo.html`, and `scripts/play.mjs` runs it. The
  request for a `/dev/kit` route is dropped.
- **Section 11:** platform assumptions settled. New for callers: both halves of a sealed pair must use the same
  collection shard.
