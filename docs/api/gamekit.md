# `@/core/gamekit` — canvas games and game logic

**New here? Read [FEATURE_GUIDE.md](FEATURE_GUIDE.md) first: the quick start, and what everybody must know.**

Owner: fx. Playground: <http://127.0.0.1:5173/src/core/gamekit/dev/playground.html>. Its game, *Tide Catch*, is the
full worked example: rules in `src/core/gamekit/dev/catchLogic.ts`, view in `src/core/gamekit/dev/CatchGame.tsx`.

Importing the entry is safe in node tests (no DOM needed), so pure logic files may import `rng`, grids and maths
from `@/core/gamekit`. Always import from the entry, never from a file inside the folder.

1 A minimal game · 2 Pure, seeded logic · 3 Seeded random numbers · 4 `GameCanvas` · 5 Loop and timers · 6 Input ·
7 On-screen controls · 8 HUD, pause, game over · 9 Particles, shake, tweens · 10 Easing and maths · 11 Grids ·
12 Theme colours · 13 Performance · 14 Testing

## 1. A minimal game

```tsx
import { useMemo, useState } from 'react';
import { sfx } from '@/core/fx';
import { GameCanvas, GameHud, createParticles, dist, rng, useThemeColors } from '@/core/gamekit';

export function PopGame({ seed }: { seed: string }) {
  const random = useMemo(() => rng(seed), [seed]);
  const particles = useMemo(() => createParticles(), []);
  const bubble = useMemo(() => ({ x: 180, y: 320, r: 34 }), []);     // mutable game state, not React state
  const [score, setScore] = useState(0);                             // only what the HUD shows
  const c = useThemeColors(['cove', 'cove-soft']);

  return (
    <GameCanvas
      width={360}
      height={640}
      background={c['cove-soft']}
      label="Pop the bubbles"
      update={(dt) => particles.update(dt)}
      render={(ctx) => {
        ctx.fillStyle = c.cove;
        ctx.beginPath();
        ctx.arc(bubble.x, bubble.y, bubble.r, 0, Math.PI * 2);
        ctx.fill();
        particles.draw(ctx);
      }}
      input={{
        onDown: (e) => {
          if (dist(e.x, e.y, bubble.x, bubble.y) > bubble.r + 8) return;   // forgiving touch target
          particles.burst('splash', bubble.x, bubble.y);
          sfx.play('pop');
          setScore((s) => s + 1);
          bubble.x = random.int(40, 320);
          bubble.y = random.int(120, 600);
        },
      }}
    >
      <GameHud slots={[{ label: 'Score', value: score }]} />
    </GameCanvas>
  );
}
```

`GameCanvas` fills its parent, so the parent needs a height. In a feature, use
`<Screen scroll={false} padded={false}>` and put the canvas inside.

## 2. Pure, seeded logic — how both phones agree

1. Put the rules in plain `.ts` files: `create(seed)`, `step(state, input, dt)` or `move(state, move)`. No DOM, no
   React, no `Date.now()`, no `Math.random()`, no `setTimeout`.
2. All randomness comes from `rng(seed)`. Share the **seed** in a document (`randomSeed()` when a game is created,
   `dailySeed(key)` for a daily); never share the generated board.
3. Use **one fork per purpose**: `r.fork('pieces')`, `r.fork('cosmetic')`. A fork depends only on the seed and the
   label, so extra cosmetic draws cannot shift the gameplay stream.
4. Draw the same amount of randomness whatever the player does — draw when a thing spawns, not when it is hit.
5. Step with the fixed `dt` from `update`. Never feed `frameDt` or `alpha` into the rules.
6. `+ - * /`, `Math.sqrt`, `Math.floor`, `Math.imul`, `Math.min/max/abs` give identical bits everywhere.
   `Math.sin/cos/pow/exp` and most `ease.*` curves may not: they are for drawing. If a synced rule needs an angle,
   use a small lookup table or round the result.
7. Let rules report what happened (an `events` array); the view turns events into sound, haptics and particles.
8. Changing the order or number of draws changes every stored game. Version your rules (`rulesVersion`) once shipped.

## 3. Seeded random numbers

```ts
rng(seed: string | number): Rng                       // same seed → same sequence on every device, forever
interface Rng {
  next(): number;                                     // [0, 1)
  int(min, max): number;                              // BOTH ends included; unbiased
  range(min, max): number;                            // float, [min, max)
  uint32(): number;
  pick(items): T;                                     // throws on an empty array
  shuffle(items): T[];                                // a shuffled COPY
  sample(items, n): T[];                              // n distinct elements
  chance(p): boolean;                                 // always consumes exactly one draw
  weighted([[item, weight], …]): T;                   // or weighted(items, weights | (item, i) => weight)
  fork(label: string | number): Rng;                  // independent stream; does not advance the parent
  state(): RngState;  clone(): Rng;  readonly seed: number;
}
rngFromState(state: RngState, seed?: number): Rng     // continue from a stored state (4 numbers, JSON-safe)
seedFrom(...parts: (string | number)[]): number       // stable uint32 hash: seedFrom(matchId, 'round', 3)
randomSeed(): number                                  // fresh, NOT deterministic — for "new game"

dailySeed(key?: string | number): number              // same on both phones for the same local day and Raft
dailySeedFor(spaceId, dayKey, key?): number           // the pure rule: yesterday's puzzle, tests
localDayKey(epochMs): string                          // 'YYYY-MM-DD' on this phone
```

`rng(5)` and `rng('5')` are different seeds. When continuing with `rngFromState`, pass the original `seed` too if you
`fork` afterwards. `dailySeed` follows each phone's own calendar day: partners in different time zones share a
puzzle whenever their dates match. To pin a day, store its key in a document and use `dailySeedFor`.

## 4. `GameCanvas`

```ts
interface GameCanvasProps {
  width?: number; height?: number;      // logical size, default 360 × 640
  fit?: 'contain' | 'cover' | 'stretch' | 'width' | 'height' | 'none';   // default 'contain'
  update?: (dt: number, time: number) => void;                            // fixed step, seconds
  render?: (ctx, surface: Surface, alpha: number) => void;                // canvas cleared, logical units
  step?: number;                        // default 1/60; read once on mount
  paused?: boolean;
  input?: InputOptions;                 // handlers may be inline; thresholds are read once on mount
  background?: string;                  // any CSS colour, 'var(--oh-cove-soft)' too
  clip?: boolean;                       // default true for 'contain'
  maxDpr?: number;                      // default 2
  onReady?: (handle: GameCanvasHandle) => void;  onResize?: (surface: Surface) => void;
  label?: string;                       // accessible name — always set it
  className?; style?; children?; ref?: Ref<GameCanvasHandle>;
}
interface GameCanvasHandle { surface: Surface; loop: Loop; input: Input | null }    // use after mount
interface Surface {
  canvas; ctx; width; height;           // logical size — with fit 'width' / 'height' / 'none' it follows the container
  view: Rect;                           // visible logical area (larger than 0..width when letterboxed)
  cssWidth; cssHeight; scale; scaleX; scaleY; dpr;
  toLogical(clientX, clientY): Point;   toClient(x, y): Point;            // viewport px ↔ logical units
  begin(): void; end(): void;           // done for you around `render`
}
```

| `fit` | Meaning |
| --- | --- |
| `contain` | everything visible, centred, bars if the aspect differs |
| `cover` | fills the container, edges may be cropped (draw to `surface.view`) |
| `width` | logical width fixed, height follows the container — good for portrait games |
| `height` | logical height fixed, width follows |
| `none` | one unit = one CSS pixel |
| `stretch` | fills, distorting |

- `alpha` (0..1) interpolates between the previous and the current update: keep `prevX` and draw
  `lerp(prevX, x, alpha)`. Slow or grid-based games can ignore it.
- It pauses while the tab is hidden, on `paused`, and releases held fingers and keys when it does. It redraws after
  a resize even while paused, and frees everything on unmount.
- `children` lie over the canvas and let touches through. Give your own interactive children `pointer-events-auto`;
  `GameHud`, `PauseOverlay`, `GameOver`, `DPad` and `ActionButton` already take touches.
- `render` may leave the transform, alpha and styles changed; the next frame starts with a fresh transform and
  alpha. It must balance its own `save()` / `restore()`.

Pure helpers behind it: `computeFit(cssW, cssH, w, h, mode): Fit`, `fitToLogical`, `fitToCss`, `pickDpr`.

## 5. Loop and timers

```ts
createLoop({ update, render?, step?, maxSteps? = 5, maxFrame? = 0.25, autoPause? = true, onPause?, onResume?,
             now?, requestFrame?, cancelFrame? }): Loop
interface Loop {
  start(); stop(); pause(); resume(); toggle(): boolean;
  started; paused; running; time; step;
  timers: Timers; stats: { fps, frameMs, worstFrameMs, workMs, frames, steps, droppedSteps }; resetStats();
  advance(steps = 1);                   // run fixed updates by hand, then draw the newest state (alpha 1)
  renderNow();
}
useGameLoop({ update, render?, step?, paused?, autoStart?, maxSteps?, maxFrame?, autoPause?, onPause?, onResume? }): Loop
```

`useGameLoop` is for games drawn with DOM or SVG; `GameCanvas` has its own loop (`handle.loop`). If a phone cannot
keep up, at most `maxSteps` updates run per frame and the game slows down instead of freezing.

```ts
interface Timers {                      // GAME time: pauses with the loop. createTimers() for a standalone set
  after(seconds, fn): id;  every(seconds, fn: (count) => void, times?): id;
  cancel(id); clear(); reset(); update(dt); time; pending;
}
handle.loop.timers.after(1.5, spawnWave);        // never setTimeout for gameplay
```

## 6. Input

`GameCanvas`'s `input` prop, or `createInput(element, options): Input` on any element. Coordinates are logical units
inside `GameCanvas`, otherwise CSS px from the element's top-left. Thresholds are always CSS px.

```ts
interface InputOptions {
  onDown; onMove; onUp; onCancel;       // raw pointers: { id, x, y, startX, startY, time, duration, pointerType }
  onTap; onDoubleTap;                   // + count
  onLongPress;
  onDragStart; onDrag; onDragEnd;       // + dx, dy, totalX, totalY, vx, vy (units/s), cancelled
  onSwipe;                              // + dir: 'left' | 'right' | 'up' | 'down', dx, dy, distance, angle, velocity, vx, vy
  onPinch; onPinchEnd;                  // { scale, deltaScale, rotation, centerX, centerY, dx, dy, time }
  onKey;                                // { key, code, action, down, repeat }
  onAction;                             // { action, down, source }
  dragThreshold = 10; longPressMs = 450 /* 0 = off */; doubleTapMs = 300; doubleTapDistance = 32;
  swipeMinDistance = 30; swipeMaxMs = 500;
  swipeOnMove = false;                  // true = fire as soon as the distance is reached (sliding puzzles)
  coalesced = false;                    // true = every batched touch sample as its own move (drawing games)
  keyboard = true;                      // false, or your own { [KeyboardEvent.code]: action }
  preventDefault = true; disabled = false; toLocal; keyTarget;
}
interface Input {
  on(type, handler): () => void;        // 'down' 'move' 'up' 'cancel' 'tap' 'doubletap' 'longpress' 'swipe'
                                        // 'dragstart' 'drag' 'dragend' 'pinch' 'pinchend' 'key' 'action'
  held(action): boolean;  axisX(): -1 | 0 | 1;  axisY(): -1 | 0 | 1;      // y: 1 = down
  press(action, source?); release(action, source?);
  pointers: ReadonlyMap<number, ActivePointer>;  enabled: boolean;  reset();  destroy();
}
```

- Every finger is recognised on its own; the pointer `id` is stable from down to up.
- `tap` is immediate (no wait for a second tap) and still fires for each tap of a double tap.
- Order on release: `up`, `dragend`, then `swipe`. A quick stroke gives drag events **and** a swipe: use one kind.
- `dragend` with `cancelled: true` means the system took the touch away — put the piece back.
- A finger that rests about 80 ms before lifting has `vx = vy = 0`, so a careful drop is never a flick.
- Default keys: arrows / WASD → `left right up down`; Space, Enter, Z, J → `a`; X, K, Shift → `b`; Esc, P → `pause`.
  Keys are ignored in text fields, and Enter / Space on a focused button press that button.
- It blocks scrolling, zooming, selection and the context menu on the element while attached.

Lower-level: `createGestures(host, options)` recognises the same gestures from synthetic samples (tests);
`swipeDirection(dx, dy)`.

## 7. On-screen controls

```tsx
<DPad input={canvas.current?.input} />                        // feeds held('left') … like the arrow keys
<DPad onPress={(dir) => move(dir)} repeat />                  // grid movement: 220 ms, then every 70 ms
<ActionButton label="Jump" action="a" input={input}>🦦</ActionButton>
<ActionButton label="Drop" tone="accent" onPress={drop} />
```

`DPad`: `onPress(dir)`, `onRelease(dir)`, `onChange({ x, y })`, `input`, `diagonals` (default false), `repeat`
(`true` or `{ delay, interval }`), `size` (148), `haptic` (true), `disabled`, `label`, `className`, `style`.
`ActionButton`: `label` (required), `children`, `onPress`, `onRelease`, `action`, `input`, `repeat`, `size` (68, at
least 44), `tone` (`'primary' | 'accent' | 'neutral'`), `haptic`, `disabled`, `className`, `style`.

Both act on touch-down, support several thumbs at once, let go when disabled or unmounted, and work from the
keyboard. The direction type is `Direction`. Place them in the bottom corners with `pb-safe`. `input` is only available after mount: keep it in state
from `onReady` (`onReady={(h) => setInput(h.input)}`).

## 8. HUD, pause, game over

Place them as children of `GameCanvas` or in any `relative` container.

```tsx
<GameHud
  slots={[{ label: 'Score', value: score, tone: 'primary' }, { label: 'Time', value: '0:42', icon: '⏳' }]}
  paused={paused}
  onPause={() => setPaused(true)}
/>
<PauseOverlay open={paused} onResume={() => setPaused(false)} onRestart={restart} onQuit={() => nav.go('/')} />
<GameOver
  open={over} outcome="win" score={score} best={best} newBest={score > best}
  stats={[{ label: 'Longest chain', value: 7 }]}
  rewards={granted}
  onAgain={restart} onRematch={rematch} onExit={() => nav.go('/')}
/>
```

- **`GameHud`**: `slots?: { label, value, icon?, tone?, bump? }[]` (about four at 360 px; numbers bounce when they
  change), `onPause?`, `paused?`, `actions?` (extra buttons), `children?` (second row), `safeTop?`, `className?`.
  Tones: `default primary accent shell pearl good warn bad`.
- **`PauseOverlay`**: `open`, `onResume` (also Escape), `onRestart?`, `onQuit?`, `title?`, `body?`, `resumeLabel?`,
  `restartLabel?`, `quitLabel?`, `settings?` (sound / music / haptics switches, default true), `children?`,
  `className?`. It does not pause anything itself: also pass `paused` to `GameCanvas`.
- **`GameOver`**: `open`, `outcome?: 'win' | 'lose' | 'draw' | 'done'`, `title?`, `body?`, `score?`, `scoreLabel?`,
  `best?`, `newBest?`, `stats?`, `rewards?: { shells?, pearls?, xp? } | null`, `onAgain?`, `againLabel?`,
  `onRematch?`, `rematchLabel?`, `onExit?`, `exitLabel?`, `art?`, `children?`, `effects?` (default true: sound,
  haptics, and a burst on a win or new best), `celebration?`, `className?`.
- `rewards` is what `rewards.grant(…)` **returned**, never what you asked for: the service applies daily caps. Zero
  amounts are left out. Grant once, with a key, when the run ends — not when the card renders.

## 9. Particles, shake, tweens

```ts
const particles = createParticles({ max?: 160, seed? });
particles.emit({ x, y, count?, angle?, spread?, speed?, life?, size?, endScale?, gravity?, drag?, color?, shape?,
                 spin?, alpha?, radius? }): number    // speed / life / size / spin: a number or [min, max]
particles.burst('pop' | 'sparkle' | 'splash' | 'dust' | 'confetti', x, y, color?): number
particles.update(dt); particles.draw(ctx); particles.clear(); particles.count; particles.quality   // 0..1

const shake = createShake({ maxOffset?: 10, maxAngle?: 0.03, decay?: 1.6 });
shake.add(0.5); shake.update(dt); ctx.translate(shake.x, shake.y);         // stays still with reduced motion

const tweens = createTweens();
tweens.to(sprite, { x: 120, alpha: 0 }, 0.3, { ease: 'outBack', delay?, repeat?, yoyo?, onUpdate?, onDone? });
tweens.add(0, 1, 0.5, { onUpdate: (v) => (glow = v) });                    // both return { cancel, finish, active }
tweens.update(dt); tweens.cancel(target?); tweens.active;
```

Shapes: `circle square spark star heart ring`. Everything here is cosmetic; keep it out of the rules.

## 10. Easing and maths

`ease.<name>(t)`: `linear`, `in/out/inOut` × `Quad Cubic Quart Sine Expo Back`, `outElastic`, `inBounce`, `outBounce`,
`smooth`. `tween(from, to, t, easeNameOrFn?)` samples once (`t` clamped, default `outCubic`).

`lerp(a, b, t)`, `invLerp(a, b, v)`, `remap(v, inA, inB, outA, outB)`, `clamp(v, min, max)`, `clamp01(v)`,
`wrap(v, min, max)` / `wrap(v, size)`, `approach(current, target, maxDelta)`, `damp(current, target, lambda, dt)`,
`dist`, `dist2`, `pointInRect(px, py, rect)`, `rectsOverlap(a, b)`, `circlesOverlap(ax, ay, ar, bx, by, br)`,
`circleRectOverlap(cx, cy, cr, rect)`. Types `Point { x, y }`, `Rect { x, y, w, h }`.

## 11. Grids

`Grid<T> = { w, h, cells: T[] }`, row by row (`cells[y * w + x]`): plain JSON, fine inside a document.

```ts
makeGrid(w, h, value | (x, y) => value)               cloneGrid(g)   mapGrid(g, fn)   forEachCell(g, fn)
inBounds(g, x, y)   gridGet(g, x, y)                  // undefined outside
gridSet(g, x, y, v)  /* in place */                   gridWith(g, x, y, v)  /* a copy */
toIndex(g, x, y)    fromIndex(g, i)                   neighbours(g, x, y, 4 | 8 = 4): Point[]
floodFill(g, x, y, same?, 4 | 8): Point[]             // connected region, start cell first
findRuns(g, { min = 3, dirs = ['h', 'v'] | 'all', empty?, same? }): { value, dir, cells }[]   // maximal lines
findMatches(g, sameOptions): { value, cells }[]       // runs that touch merged into L / T groups
gridLine(x0, y0, x1, y1): Point[]                     applyGravity(g, emptyValue, empty?): { x, fromY, toY }[]  // in place
```

`empty` defaults to `null`, `undefined`, `0` and `''`: if 0 is a real piece in your grid, pass your own `empty`.
A win check for a line of four: `findRuns(board, { min: 4, dirs: 'all' })[0]`.

## 12. Theme colours

A canvas cannot use Tailwind classes. Read the semantic tokens instead, so both themes work. (In your own CSS strings use
`var(--oh-<token>)`: Tailwind leaves out `--color-<token>` variables that no class uses.)

```ts
const c = useThemeColors(['bg', 'surface', 'ink', 'primary', 'accent-soft']);   // follows theme changes
ctx.fillStyle = c['accent-soft'];
themeColors(names, element?)            // one-off, outside React
onThemeChange(fn): () => void
```

## 13. Performance

- Keep per-frame state in plain objects (refs, `useMemo`). React state is for what the HUD shows; setting an
  unchanged value costs nothing.
- Allocate nothing in `update` / `render`: reuse objects, loop with `for`, pool what comes and goes.
- `shadowBlur`, `filter`, gradients and long text are slow. Draw them once to an off-screen canvas and `drawImage` it.
- Set `ctx.font` and `fillStyle` once per batch, not once per object.
- Never read layout in the loop (`getBoundingClientRect`, `offsetWidth`); use `surface.width / height`.
- Turn-based boards do not need a running loop: use DOM / SVG, or pass `paused` while nothing moves.
- Check `handle.loop.stats`: `workMs` should stay under about 6 ms on a laptop, and `droppedSteps` at 0.

## 14. Testing

```ts
import { rng, createGestures, createLoop } from '@/core/gamekit';

expect(play('seed-1', inputs)).toEqual(play('seed-1', inputs));      // replay = the best determinism test

let t = 0; let frame = () => {};                                     // a loop without a browser
const loop = createLoop({ update, now: () => t, requestFrame: (cb) => ((frame = () => cb(t)), 1), cancelFrame: () => {} });
loop.start(); frame(); t += 16.667; frame();
```

In a browser scenario, drive the canvas with `page.touchscreen.tap(x, y)` or `page.mouse`; both arrive as pointer
events. Buttons have accessible names: `Pause`, `Keep playing`, `Start over`, `Play again`, `Rematch`, `Done`.
