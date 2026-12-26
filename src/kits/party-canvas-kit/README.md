# Canvas Kit (`party-canvas-kit`)

A finger-friendly vector drawing pad and everything a drawing needs afterwards: live ink on the partner's phone, a
replay that unfolds the way it was drawn, thumbnails, storage and PNG export.

Import from `@/kits/party-canvas-kit` only. Playground: `/src/kits/party-canvas-kit/dev/demo.html` (`?view=pad`,
`rules`, `replay`, `thumbs`, `live`, `saved`, `probe`). Two-phone scenario: `node scripts/play.mjs party-canvas-kit`.

## Quick start

```tsx
import {
  DrawPad, DrawingReplay, DrawingThumb, LiveCanvas, emptyDrawing, inkShard, isBlank, previewOf, saveDrawing, useLiveInk,
  useStoredDrawingState,
} from '@/kits/party-canvas-kit';
import { newId, now } from '@/core/sdk';

// The one who draws: live ink while drawing, documents when done.
function DrawTurn({ matchId, onDone }: { matchId: string; onDone: (ref: DoodleRef) => void }) {
  const [d, setD] = useState(() => emptyDrawing(1));
  const ink = useLiveInk(`party-doodle.ink.${matchId}`, 'draw');
  async function done() {
    const coll = inkShard('party-doodle.ink', now());
    const id = newId();
    await saveDrawing(coll, id, d);                            // resolves at once, offline too
    onDone({ coll, id, preview: previewOf(d), ms: d.ms });     // goes into your turn document
  }
  return (<>
    <DrawPad value={d} onChange={setD} ink={ink} constraints={{ maxMs: 75_000 }} />
    <Button block onClick={done} disabled={isBlank(d)}>Send doodle</Button>
  </>);
}

// The one who watches: live while it lasts, a replay afterwards.
function WatchTurn({ matchId, done, artist }: { matchId: string; done?: DoodleRef; artist: Member }) {
  const ink = useLiveInk(`party-doodle.ink.${matchId}`, 'watch');
  const stored = useStoredDrawingState(done?.coll ?? '', done?.id);
  if (stored.status === 'ready') return <DrawingReplay drawing={stored.drawing!} scrub alt={`${artist.name} drew this.`} />;
  if (done) return <DrawingThumb drawing={done.preview} size={320} alt="The doodle, still arriving" />;
  return <LiveCanvas ink={ink} label={`${artist.name}'s page, live`} />;
}
```

## The drawing

```ts
interface Stroke { color: number; width: number; erase?: boolean; t: number; pts: number[] }  // pts: x, y, dt triples
interface Drawing { v: 1; aspect: 1 | 0.8; strokes: Stroke[]; ms: number }
```

`x` and `y` are integers 0..1023 from the top left to the bottom right corner, whatever the aspect. `color` is a
`PALETTE` index 0..7, `width` a `WIDTHS` index 0..2. A `Drawing` is immutable: every change is a new object.

| Function | |
|---|---|
| `emptyDrawing(aspect?)`, `isBlank(d)`, `normalizeDrawing(d)` | `normalizeDrawing` throws a `TypeError` when the value is not a version 1 drawing |
| `drawingFacts(d)`, `inkUsed(d)`, `defaultAlt(d, byName?)` | seconds, lines, colours, ink; a neutral text alternative |
| `simplify(d, epsilon?)` | fewer points, same look, same durations |
| `encodeDrawing(d, { timing? })`, `decodeDrawing(s)`, `tryDecodeDrawing(s)` | compact text; `decodeDrawing` throws `DrawingDecodeError` |
| `previewOf(d, maxBytes = 2048)` | text without timing, never longer than `maxBytes`: for keepsakes and turn documents |
| `buildTimeline(d, gapCap?, holdCap?)` | replay timing |
| `drawingToPng(d, px, { paper? })` | `Promise<Blob>`, `px` wide |
| `renderDrawing(ctx, d, { x, y, width }, { paper? })` | paint into your own 2D canvas |

Constants: `Q_MAX`, `PALETTE`, `PALETTE_DARK`, `PALETTE_NAMES`, `PAPER`, `WIDTHS`, `WIDTH_NAMES`, `LIMITS`,
`CONSTRAINT_PRESETS`.

## Components

**`<DrawPad value onChange … />`** is controlled. `onChange` fires when a stroke is finished, on undo and on clear,
never per point. Props: `constraints`, `ink`, `readOnly`, `aspect` (only while the page is blank), `toolbar`
(`'full' | 'minimal' | 'none'`), `hand`, `paper`, `label`, `onLimit`, `onStrokeStart`, `className`, and a `ref` with
`undo()`, `clear()`, `setTool({ color?, width?, erase? })`, `getTool()`. The page is at most `60dvh` high; set
`--pad-max-h` on a parent (or through `className`) to change that.

**`<DrawingReplay drawing alt … />`**: `speed` 1, 2 or 4, `autoPlay`, `scrub` (play, pause, scrubber, speed),
`skippable`, `gapCap`, `penTip`, `tipColor`, `paper`, `onEnd`, `onProgress`. `onEnd` fires once per mount: 300 ms of
lead-in, the drawing, 400 ms of rest. Blank pages, previews without timing and reduced motion show the finished
picture and still call `onEnd`, so a game that waits for it never hangs. A new `drawing` object starts the replay over:
keep it in state or `useMemo`, do not write `drawing={decodeDrawing(text)}` in a component that renders again.

**`<DrawingThumb drawing size alt? />`** takes a `Drawing` or an encoded string and never throws. Without `alt` it is
hidden from screen readers.

**`<LiveCanvas ink aspect? label? paper? />`** is the watcher's page. **`<DrawSettings />`** is the "Drawing hand" row;
`useDrawHand()` is the setting behind it.

### Rules (`DrawConstraints`)

```ts
{ maxStrokes?: number; maxMs?: number; noLift?: boolean; colors?: number[]; widths?: number[]; undo?: boolean; inkBudget?: number }
```

They combine, and `onLimit('strokes' | 'time' | 'ink' | 'lift' | 'full')` tells you which one stopped a line. The pad
words the message itself. `maxMs` counts from the first touch. For a deadline by the clock, set `readOnly` yourself: the
line in progress is committed and `onChange` is called while React applies that render, so save in an effect or later,
not in the same tick. `violations(d, c)` checks a finished drawing; `allowance`, `canStartStroke` and `admitPoint` are
the same rules as pure functions.

## Live ink

`useLiveInk(channel, 'draw' | 'watch')` returns `{ role, channel, connected, active, strokeCount, snapshot(), clear(),
onChange(fn) }`. The channel name is yours: `<module-id>.ink.<scope>`. A watcher may join in the middle of a line, and
lost messages repair themselves within about two seconds.

- One drawer per channel. Two pads at once need two channels.
- Live ink is a performance, not a record. Score, store and replay the drawer's own `Drawing`.
- `connected` means the partner was heard on this channel in the last 5 seconds. Never wait for it.

## Storage

```ts
saveDrawing(collection, id, d, { private?, sealed? }): Promise<{ chunks; chars; epsilon }>
revealDrawing(collection, id): Promise<void>      // needs the server: rejects with OfflineError when offline
deleteDrawing(collection, id): Promise<void>
useStoredDrawingState(collection, id | null | undefined): { status; drawing? }
useStoredDrawing(collection, id): Drawing | undefined
inkShard(base, at): string                        // 'party-doodle.ink' → 'party-doodle.ink.2026-12'
```

`status` is `loading`, `ready`, `arriving` (some documents are not here yet), `locked` (sealed, and you have not saved
yours) or `missing`. One drawing is one to five documents `<id>.c0`, `<id>.c1`, … under your own collection, each below
6 KB: `{ k: 'ink', v: 1, i, n, len, sum, data }`. The kit has no collection of its own; its one setting is
`party-canvas-kit.hand`.

```ts
// Both sketch in secret; both sketches appear when the second one is saved.
await saveDrawing('party-date-night.sketches', `${stageId}.${me.id}`, d, { sealed: stageId });
const theirs = useStoredDrawingState('party-date-night.sketches', `${stageId}.${partner.id}`);
```

Both partners must pass the same `sealed` key **and the same collection**. With `inkShard`, take the shard from the
round (when it started), not from today's date: a pair saved on either side of the end of a month would never open.

Reading a drawing loads its whole collection. Use `inkShard` and keep the collection name next to the id.

## Do and don't

- **Drawing is not required.** The pad needs a pointer. Every screen with a `DrawPad` must offer another way forward:
  skip, pass, or type.
- Do write a real `alt`. Never judge the drawing, and never give away a secret word before the game has.
- Do give each new drawing a new id. Saving the same id again is safe, but the partner may be watching the old one.
- Don't reward drawing time, lines or ink.
- Don't put a `DrawPad` inside something that handles pointer events of its own (a swipe card, a sheet's drag handle).

## Where this differs from the spec

- **Corners.** `simplify` is Ramer–Douglas–Peucker plus one rule: where dropping points would round off a corner of the
  drawn curve, the corner's neighbours stay. Without it a house drawn in one line turned into a blob on undo and replay.
- **Two canvases.** The pad and the live view have a second canvas for the last half segment, which still bends when the
  next point arrives. On one canvas those ends left spurs at tight corners.
- **A repaint after each stroke** (pages up to 4,000 points) removes the seams of drawing point by point. It paints the
  points as drawn, so nothing moves, which is why the spec asked for no repaint.
- **The watcher's page gets the same clean repaint** once a line is done and nothing else is waiting to be played.
- **A replay has a wet layer too.** The line in progress is painted there, whole, on every frame, and goes onto the page as
  one path when it is complete. So no line has seams, during the replay or on pause. Its closing rest runs on a timer.
- **"The clock starts with your first line." stands on the blank page**, under the hint, and the full time bar is shown from
  the start. In the bar's place the sentence wrapped at 360 px, and the page jumped up under the finger when it went away.
  The line counter keeps the width of its longest text for the same reason.
- **A squiggle under "Doodle here"** shows the picked colour and width before the first line.
- **The pad measures itself on every touch event**, not once per line, so ink stays under the finger when something above
  the page changes height. Still avoid that: keep the space above a live pad constant.
- **A page with ink on it never becomes a blank preview.** When even the coarsest simplification is too long, ink and
  eraser strokes are dropped in step, shortest first, and the longest ink stroke stays, on fewer points if it must. (The
  spec drops ink strokes only, which left eraser-heavy pages empty.)
- **The time bar turns to `warn`** in the last 10 seconds only when the limit is longer than that; a ten-second rule would
  be all warning.
- **An ink budget keeps every point.** Under `inkBudget` strokes are not simplified, because a shorter line would hand
  ink back.
- **Accidental touches** that were already on the partner's page are taken back with the protocol's undo message.
- **After the time limit** further touches are ignored without a sound; `onLimit('time')` fires once.
- **`onEnd` corner case:** if someone scrubs to the end and then lets the replay run through, that first natural end
  counts.
- **Extra prop** `tipColor` on `DrawingReplay`, for your own drawings: the default pen tip is the partner's colour.
- **Hand without a session** (dev pages) is kept on the device.
- **A cap of one line** is worded "Your one line is used."

## Not proven yet

Measured only in software-rendered Chromium on a very busy machine, never on a real phone or in Safari:

- **Full redraw of the heaviest page** (300 lines, 11,000 points): the target is under 8 ms on an idle desktop; the best
  measured was 27 ms. The kit's own part of that, issuing the drawing commands, took about 1 ms; the rest is the browser
  filling pixels without a graphics card. Handler time per touch sample was 0.02 to 0.24 ms (target: under 1 ms).
- **60 frames a second** while drawing on a mid-range phone.
