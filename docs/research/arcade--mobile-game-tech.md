# Arcade research: building smooth games in mobile browsers

Domain: original puzzle and arcade games for two. Angle: technical foundations for the Game kit, Live kit and
every `arcade-*` module (iOS Safari and Android Chrome, installed PWA).

Evidence tags used below:

- **[S]** = confirmed by a source found in this research pass (see Sources).
- **[K]** = established engineering practice from background knowledge, not re-verified in this pass.
- **[T]** = sources disagree or the fact is version-dependent: **test on a real device** before relying on it.

All code in this file is original illustrative pseudocode, written for this document.

---

## 0. The twelve decisions that matter most

| # | Decision | Why |
|---|----------|-----|
| 1 | Fixed 60 Hz simulation step + accumulator + render interpolation, in the Game kit, for every canvas game | Displays run at 30 (iOS Low Power Mode), 60, 90, 120 Hz; simulating per frame makes speed and difficulty device-dependent [S] |
| 2 | Clamp frame delta to 250 ms and cap catch-up at about 5 steps per frame | Prevents the "spiral of death" after a tab switch or a GC pause [S] |
| 3 | Canvas backing store = CSS size x `min(devicePixelRatio, 2)` (2.5 max for static puzzles) | DPR 3 costs 2.25x the pixels of DPR 2 for almost no visible gain; iOS hard-fails above 16,777,216 px area [S] |
| 4 | `touch-action: none` on the play surface, `overscroll-behavior: none` on `html, body`, plus non-passive `touchmove` `preventDefault()` as the iOS fallback | CSS alone does not reliably stop iOS pull-to-refresh/bounce [S][T] |
| 5 | Pointer Events with `setPointerCapture`, listeners on a full-screen surface (not small buttons) | iOS capture has had boundary bugs; a large surface makes them irrelevant [S] |
| 6 | One shared `AudioContext`, created and resumed inside the first tap; re-resume on `visibilitychange` and on every later tap | iOS suspends or "interrupts" the context on backgrounding, calls, and lock screen [S] |
| 7 | Haptics are an Android-only enhancement behind a feature check; never design a mechanic that needs vibration | `navigator.vibrate` has never shipped in iOS WebKit; the switch-element workaround was reportedly closed in iOS 26.5 [S][T] |
| 8 | Wake lock requested when a round starts, released when it ends, re-acquired on `visibilitychange` | Works in installed iOS web apps only from about iOS 18.4 [S][T]; always feature-detect |
| 9 | Every puzzle, piece sequence and garbage pattern comes from a seeded PRNG; a match stores only `{seed, rulesVersion, inputs}` | Fairness, tiny documents, free replays and async "ghost" races |
| 10 | Realtime = host-authoritative with snapshot interpolation (default) or "parallel boards + event exchange" (versus puzzlers); no lockstep, no rollback in v1 | Simple, robust to 50-200 ms relay latency and to JS float nondeterminism |
| 11 | Generate-then-verify with a logic solver for every puzzle type (sudoku, nonogram, match-3 levels) | Guarantees uniqueness / solvability and gives a difficulty grade for free |
| 12 | Pause on `visibilitychange: hidden`; treat every background as a possible disconnect | iOS freezes timers and may drop the WebSocket when the PWA is backgrounded [K][T] |

---

## 1. Game loop

### 1.1 Fixed timestep with accumulator [S]

- Simulation advances in constant steps (`STEP = 1000/60 ms`). Rendering happens once per animation frame.
- Each frame: `acc += min(now - last, 250)`; `while (acc >= STEP) { prev = copy(curr); update(STEP); acc -= STEP }`;
  `render(alpha = acc / STEP)` drawing positions as `lerp(prev, curr, alpha)`.
- Cap catch-up iterations (about 5). If the cap is hit, drop the remaining accumulator (the game slows instead of freezing).
- Keep the *previous* state for interpolation: only positions/angles of moving things need it. Grid games
  (match-3, falling blocks, sudoku) interpolate tweens instead of simulation state, so they skip `prev` entirely.

```ts
// Illustrative shape of the Game kit loop (original)
const STEP = 1000 / 60, MAX_FRAME = 250, MAX_STEPS = 5;
let last = performance.now(), acc = 0;
function frame(now: number) {
  acc += Math.min(now - last, MAX_FRAME); last = now;
  let n = 0;
  while (acc >= STEP && n++ < MAX_STEPS) { game.update(STEP); acc -= STEP; }
  if (n > MAX_STEPS) acc = 0;
  game.render(acc / STEP);
  raf = requestAnimationFrame(frame);
}
```

### 1.2 Refresh-rate facts

| Situation | rAF rate | Note |
|-----------|----------|------|
| Most phones | 60 Hz | baseline |
| Android 90/120 Hz panels in Chrome | 90/120 Hz | rAF follows the display [S] |
| iPhone Pro (120 Hz) in Safari / PWA | reported capped at 60 Hz | from WebKit bug comments 2023-2024 [S][T] |
| iOS Low Power Mode | 30 Hz, intentional per WebKit | cannot be overridden [S] |
| Cross-origin iframe before first interaction (Safari) | 30 Hz | not relevant to us, we are top-level [S] |
| Tab/PWA hidden | 0 Hz | rAF stops entirely [K] |

Consequences:

- Never count frames for timing ("lock after 30 frames"). Count simulation steps or milliseconds.
- At 30 Hz the fixed step runs twice per frame; the game stays correct but looks choppier. Show nothing; do not nag.
- Input sampled once per frame at 30 Hz adds up to 33 ms of latency: handle input in the event handler
  (timestamped), not by polling in `update`.
- Use `performance.now()` (monotonic) for gameplay, never `Date.now()` (wall clock can jump) [S].

### 1.3 Loop lifecycle rules [K]

- Start the loop when the game screen mounts; `cancelAnimationFrame` on unmount (React StrictMode double-mounts
  in dev: make start/stop idempotent).
- On `visibilitychange` to hidden: auto-pause, stop audio, release wake lock, tell the partner over the channel.
- On return: do **not** resume instantly; show "tap to resume" with a 3-2-1 countdown. This also re-unlocks audio.
- Turn-based and puzzle games should not run a loop at all while idle: render on demand (dirty flag) and only
  start rAF while a tween or particle system is active. This is the single biggest battery saver.

---

## 2. Canvas, device pixel ratio and rendering performance

### 2.1 DPR handling [S]

```ts
function fitCanvas(c: HTMLCanvasElement, cssW: number, cssH: number, maxDpr = 2) {
  const AREA_LIMIT = 16_777_216;                       // iOS Safari canvas area ceiling
  let s = Math.min(window.devicePixelRatio || 1, maxDpr);
  s = Math.min(s, Math.sqrt(AREA_LIMIT / (cssW * cssH)));
  c.width = Math.round(cssW * s); c.height = Math.round(cssH * s);
  c.style.width = cssW + 'px'; c.style.height = cssH + 'px';
  c.getContext('2d')!.setTransform(s, 0, 0, s, 0, 0);  // draw in CSS pixels afterwards
  return s;
}
```

- Phones commonly report DPR 2.6-3.5. A 390x700 CSS canvas at DPR 3 is 2.46 megapixels; at DPR 2 it is 1.09.
- iOS throws or silently blanks canvases above 4096x4096 total area (16,777,216 px) [S]. Total canvas memory per
  page is also bounded [K]: when discarding an offscreen canvas set `width = height = 0` to release it promptly.
- Re-fit on `resize` and `orientationchange`; use a `ResizeObserver` on the canvas wrapper.
- Use a **logical coordinate space** per game (for example 360x640 units) and scale to fit; letterbox with the
  theme colour. All gameplay numbers are in logical units so both phones behave identically.

### 2.2 Canvas 2D performance checklist

| Do | Avoid | Tag |
|----|-------|-----|
| Pre-render repeated sprites (gems, bubbles, blocks, piece textures) to offscreen canvases once, then `drawImage` | Re-stroking the same vector shape with gradients every frame | [S] |
| Separate layers: static background canvas + dynamic foreground canvas (or CSS background) | Redrawing a static board every frame | [S] |
| Batch paths: one `beginPath` with many segments, one `fill` | Many tiny path+fill calls | [S] |
| `getContext('2d', { alpha: false })` when the canvas is opaque | Transparent canvas when not needed | [S] |
| Round sprite positions to whole device pixels for crisp, cheaper blits | Sub-pixel `drawImage` of pixel-aligned art | [S] |
| Fake glows with a pre-rendered radial-gradient sprite | `shadowBlur`, `filter`, large `globalCompositeOperation` passes per frame | [K] |
| Cache text into sprites or use DOM overlays for HUD | `fillText` with changing fonts every frame | [K] |
| Object pools for particles, tweens, vectors; reuse arrays | Allocating objects/closures inside `update`/`render` (GC hitches) | [K] |
| Dirty-rectangle or on-demand redraw for board games | A 60 Hz loop on a static sudoku grid | [K] |
| Cap particles (about 150 on screen) and scale by a quality tier | Unbounded particle bursts on cascades | [K] |

### 2.3 Canvas or DOM?

| Game type | Recommended renderer | Reason |
|-----------|---------------------|--------|
| Sudoku, nonogram, word grids, card tables | DOM/CSS grid | Accessibility, text rendering, free layout, no loop |
| Match-3 (up to about 8x8 = 64 tiles) | DOM with `transform`/`opacity` transitions, or canvas | Both fine; DOM gets GPU compositing for free, canvas is easier for particles |
| Falling blocks, bubble shooter, brick-breakers, runners, physics toys | Canvas 2D | Many moving objects, per-frame redraw |
| Jigsaw (up to about 150 pieces) | Canvas 2D with per-piece cached bitmaps | `clip()` per frame is slow; cache each piece once |

DOM animation rules [K]: animate only `transform` and `opacity`; never animate `top/left/width/height`
(layout thrash); use `will-change: transform` sparingly (each promoted layer costs memory); remove it after.

### 2.4 Adaptive quality tier [K]

Measure average frame time over the first 2 seconds of play. If the mean exceeds about 20 ms: drop DPR cap to
1.5, halve particles, disable screen shake blur. Store the tier per device (local, not synced: the two phones differ).

---

## 3. Touch input

### 3.1 Event model

- Use **Pointer Events** (`pointerdown/move/up/cancel`) everywhere. Call `el.setPointerCapture(e.pointerId)` on down.
  Supported on iOS Safari 13+ [S].
- iOS has had a bug where captured pointers stop reporting outside the element's bounds [S]. Mitigation: attach
  listeners to a full-viewport play surface so "outside" never happens; hit-test logically in game code.
- Always handle `pointercancel` (system gesture, incoming call, palm rejection) as "release without commit".
- Track pointers in a `Map<pointerId, state>`; support at least 2 simultaneous pointers (move + rotate thumbs).
- `getCoalescedEvents()` gives sub-frame samples for drawing/drag smoothness where available [K][T]: feature-detect.
- Timestamp inputs with `e.timeStamp` and queue them; the fixed-step update drains the queue. This makes input
  deterministic and replayable.

### 3.2 Gesture recognition numbers (starting values to tune)

| Gesture | Recognise when | Notes |
|---------|---------------|-------|
| Tap | moved < 10 CSS px and released < 250 ms | Fire on `pointerup`; for action buttons fire on `pointerdown` (feels instant) |
| Long-press | held >= 350-450 ms with < 10 px movement | Show a radial fill so the wait is visible; cancel on movement |
| Swipe (discrete) | distance >= 24-32 px **or** velocity >= 0.3 px/ms; dominant axis ratio >= 1.5 | Commit as soon as the threshold is crossed, do not wait for release (match-3 swaps) |
| Drag (continuous) | after 6-8 px slop | Offset the dragged object above the finger by about 48 px so it is not hidden (jigsaw, block placement) |
| Hard flick | velocity >= 1.0 px/ms downward | Hard drop; require a minimum 40 px travel to avoid accidents |
| Double-tap | second tap < 300 ms and < 24 px away | Avoid as a core control: it delays single-tap and fights browser zoom |

### 3.3 Falling-block handling (generic terms used by that community) [S]

- **DAS** (delayed auto-shift): wait before held sideways movement repeats. **ARR** (auto-repeat rate): interval
  between repeats. Comfortable touch defaults: DAS about 150-170 ms, ARR about 30-50 ms; expose both in settings,
  because the best values differ per player [S].
- **Lock delay**: about 500 ms after landing before the piece locks; reset on a successful move/rotate, with a cap
  (about 15 resets) so a piece cannot be stalled forever. Unlimited resets are widely criticised as too easy [S].
- **Bag randomizer**: shuffle one of each of the 7 shapes, deal, repeat. Prevents droughts and floods; a seeded
  bag gives both partners the identical sequence [S].
- Community complaint pattern [S]: slow auto-shift + instant lock + no fall delay makes touch play feel
  impossible. Touch needs *more* forgiveness than keyboard, not less.

Two touch schemes worth offering (player picks; remember per device):

| Scheme | Mapping | Good for |
|--------|---------|----------|
| **Drag-anywhere** | horizontal drag moves one column per cell-width of travel; tap = rotate; flick down = hard drop; slow drag down = soft drop; two-finger tap or tap on hold box = hold | One-handed play, beginners |
| **Thumb pads** | left pad: left / right / soft-drop with DAS+ARR; right pad: rotate CW, rotate CCW, hard drop, hold | Fast play, versus |

Virtual button rules [K]: hit areas at least 56x56 CSS px (visual can be smaller), bottom of screen but above
`env(safe-area-inset-bottom)` plus 12 px (the iOS home indicator swipe zone), slide-between-buttons supported
(re-hit-test on `pointermove`), visible pressed state within one frame, optional left-handed mirror.

### 3.4 Blocking browser gestures

CSS (apply via a `.game-surface` class and to `html, body` while a game is mounted):

```css
html, body { overscroll-behavior: none; }           /* Android pull-to-refresh, scroll chaining */
.game-surface {
  touch-action: none;                                /* no pan, pinch, double-tap zoom */
  -webkit-user-select: none; user-select: none;      /* no text selection */
  -webkit-touch-callout: none;                       /* no iOS long-press callout / image menu */
  -webkit-tap-highlight-color: transparent;          /* no grey flash */
}
```

JavaScript fallbacks (needed mostly for iOS):

```ts
const opts = { passive: false } as AddEventListenerOptions;
surface.addEventListener('touchmove', e => e.preventDefault(), opts);   // bounce / pull-to-refresh
surface.addEventListener('contextmenu', e => e.preventDefault());       // Android long-press menu
document.addEventListener('gesturestart', e => e.preventDefault());     // iOS pinch (non-standard event)
```

| Problem | Android Chrome | iOS Safari / installed PWA | Tag |
|---------|----------------|----------------------------|-----|
| Pull-to-refresh | `overscroll-behavior-y: none` on body is enough | WebKit bug report says `overscroll-behavior` did not disable it; add non-passive `touchmove` preventDefault and make the root non-scrollable (`position: fixed; inset: 0; overflow: hidden`) | [S][T] |
| Pinch zoom | `touch-action: none` | `touch-action: none` plus `gesturestart` preventDefault; viewport `user-scalable=no` is ignored by iOS | [S] |
| Double-tap zoom | `touch-action: manipulation` or `none` | same; meta tags alone are not enough | [S] |
| 300 ms tap delay | gone with a mobile viewport | gone with `touch-action: manipulation` | [K] |
| Text selection / magnifier on long-press | `user-select: none` | `-webkit-user-select: none` + `-webkit-touch-callout: none` | [K] |
| Edge swipe back (browser tab) | Android back gesture cannot be blocked; handle `popstate` with a "leave game?" sheet | In an installed standalone PWA there is no browser back swipe; in a Safari tab it cannot be blocked: keep controls 20+ px from the left/right edges | [K][T] |
| Bottom home-indicator swipe (iOS) | n/a | Cannot be blocked; keep controls above the safe-area inset | [K] |
| Notification shade / control centre swipe from the top | cannot be blocked | cannot be blocked; no gameplay targets in the top 40 px | [K] |

Layout facts for the installed PWA:

- Use `viewport-fit=cover` and pad with `env(safe-area-inset-*)`.
- Viewport height units are unreliable in iOS standalone mode: reports of `100dvh`/`svh`/`visualViewport.height`
  coming up short by the status-bar inset, and of the viewport staying shrunk after the keyboard closes [S][T].
  Size the game root with `position: fixed; inset: 0` and measure the wrapper with `ResizeObserver` instead of
  trusting `dvh`. Avoid text inputs on game screens (keyboard bugs); name entry happens before the game.
- Safe-area behaviour changed across iOS 18.6 / 26.0 / 26.1 / 26.2 per bug reports [S][T]: never hard-code insets.

---

## 4. Audio

### 4.1 Unlock rules

| Rule | Detail | Tag |
|------|--------|-----|
| A user gesture is required | Create or `resume()` the `AudioContext` inside a `pointerup`/`touchend`/`click` handler. Do it on the "Play"/"Ready" tap | [S] |
| One context for the whole app | Contexts are limited and expensive; the Game kit owns a singleton | [K] |
| It will be suspended again | Backgrounding, lock screen, phone call, Siri, headphone change: state becomes `suspended` or the non-standard iOS `interrupted` | [S] |
| Recovery | On `visibilitychange` (visible) and on **every** subsequent tap: `if (ctx.state !== 'running') ctx.resume()`. Reported workaround when stuck: `suspend()`, wait about 200 ms, `resume()` inside a gesture | [S][T] |
| `resume()` may resolve without sound | Reported on some iOS builds; recovery sometimes needed a lock/unlock cycle. Never block gameplay on audio | [S] |
| Ring/silent switch (iPhone) | Web Audio output is muted when the hardware switch is on silent [K][T]. Treat as expected: show nothing, rely on visuals | [K][T] |
| Autoplay on Android Chrome | Also needs a gesture (or prior engagement); same unlock code works | [K] |

Design consequence: **every sound must have a visual twin**. No audio-only cues, ever. Sound defaults on, with
one obvious mute toggle in the pause sheet; persist per device.

### 4.2 Synthesised sound recipes (WebAudio, no assets) [K]

Graph: `voice -> voiceGain (envelope) -> masterGain -> DynamicsCompressor -> destination`. The compressor stops
clipping when a cascade fires 10 sounds at once.

| Effect | Recipe |
|--------|--------|
| Tap / click | 1 triangle osc, 600 Hz, gain 0 -> 0.3 in 2 ms, exponential decay 40 ms |
| Pop (bubble, gem clear) | sine sweep 500 -> 900 Hz over 60 ms, decay 90 ms; add 15 ms of filtered noise for "air" |
| Cascade / combo ladder | same pop, pitch raised one pentatonic step per chain level (C D E G A ...): rising pitch is the core "juicy" feedback |
| Thud (piece lock, drop) | sine 150 -> 50 Hz in 80 ms + lowpassed noise burst 30 ms |
| Line clear / sweep | noise through a bandpass sweeping 400 -> 4000 Hz over 250 ms |
| Success jingle | 3-4 note arpeggio, triangle + quiet sine an octave up, 90 ms per note |
| Fail / buzz | two detuned square oscs (110 and 116 Hz) through a 600 Hz lowpass, 180 ms |
| Coin / shell | square 988 Hz for 60 ms then 1319 Hz for 200 ms, fast decay |
| Whoosh (swipe) | noise, bandpass 800 Hz Q 1, gain swell 100 ms |

Implementation notes:

- Noise: one pre-generated 1-second `AudioBuffer` of random samples, reused by all noise voices.
- Schedule with `ctx.currentTime + 0.005`, never `setTimeout`. Use `exponentialRampToValueAtTime` to a floor of
  0.0001 (not 0) and `stop()` voices so nodes are collected.
- Voice limit about 12; throttle identical sounds to one per 30 ms (40 simultaneous pops become noise and cost CPU).
- Reported: audio engines can tank frame rate on iOS Safari [S]; keep graphs tiny, no convolution reverb, no
  `ScriptProcessor`, no per-frame node creation storms.
- Music (if any): a sparse generative loop from a seeded note picker; off by default, because many couples play
  while watching something together.

---

## 5. Haptics, wake lock, power

### 5.1 Vibration

| Platform | `navigator.vibrate` | Notes | Tag |
|----------|--------------------|-------|-----|
| Android Chrome (tab and PWA) | Yes, after user activation | Respects the system vibration setting; patterns `[on, off, on]` in ms | [K] |
| iOS Safari / PWA | **No**, never shipped in WebKit | caniuse lists unsupported through iOS 26.5 | [S] |
| iOS workaround | Toggling a hidden `<input type="checkbox" switch>` produced a system tick on iOS 17.4/18.0 up to about 26.4 | A library README says programmatic triggering was closed in iOS 26.5; real user toggles still tick | [S][T] |

Policy: wrap in `haptics.tap()/success()/error()`; feature-detect; Android patterns about 8 ms (tick), 15 ms
(select), `[20, 40, 30]` (success), `[40, 30, 40]` (error). On iOS the call is a no-op. Optionally try the switch
trick behind a capability probe, but treat it as a bonus that can disappear. One partner may have haptics and the
other not: never make haptics carry information.

### 5.2 Screen wake lock

- API: `navigator.wakeLock.request('screen')` returns a sentinel; it is released automatically when the page is
  hidden, so re-request on `visibilitychange` (visible) [K].
- iOS: available in Safari from 16.4, but **broken in installed home-screen web apps until about iOS 18.4** [S][T].
- Request only during active realtime rounds or timed puzzles; release on pause, game over, and lobby screens.
- Fallback when unsupported: nothing (do not use the hidden-looping-video hack; it costs battery and breaks audio).

### 5.3 Battery and heat checklist [K]

- No rAF loop when nothing moves. Idle board = zero work.
- Cap DPR; overdraw is the main GPU cost.
- Stop the loop, timers, and realtime heartbeats when hidden.
- Channel traffic: send at 10-20 Hz at most, only on change; batch (Cloudflare's own guidance for game state is
  batching every 50-100 ms) [S].
- Prefer dark-ish backgrounds for long sessions (OLED), honour `prefers-reduced-motion` (cut shake, parallax, big
  particle bursts) and a "calm effects" toggle.

---

## 6. Seeded randomness and fairness

- Never use `Math.random()` for anything both phones must agree on.
- Small, fast, good-enough 32-bit generators in common JS use: **mulberry32** (1 word of state, fastest, short
  period 2^32) and **sfc32** (4 words, better quality, the usual library default) [S]. xoshiro128** is an
  alternative [S]. Hash a string seed (match id + round) into the state with a string-hash function.
- Use **integer-only** helpers so both phones agree bit-for-bit: `int(n)`, `pick(arr)`, `shuffle(arr)`
  (Fisher-Yates), `weighted(table)`. Avoid deriving shared decisions from float math (`Math.sin`, `Math.pow`
  can differ across engines); bitwise-integer PRNG output is safe [S].
- **Separate streams** per purpose: `rng('pieces')`, `rng('garbage')`, `rng('refill')`, `rng('cosmetic')`.
  Otherwise one extra cosmetic particle draw desynchronises the gameplay sequence.
- Seed sources: `matchId` for a duel; `raftId + localDate` for a "puzzle of the day" both partners share.
- Commit-reveal for hidden information without a server: the author writes a *private* document containing the
  secret and publishes a hash; at reveal time the document is made visible and the hash is checked. (Between two
  partners this is about delight and trust, not security.)
- Store `rulesVersion` with every match so a later balance change cannot corrupt a replay or an async race.

```ts
// mulberry32-style generator (public-domain algorithm; illustrative)
function rng32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
```

---

## 7. Puzzle algorithms

### 7.1 Match-3

**Board fill with no starting matches** (constructive, single pass, never loops) [S][K]:

```
for each cell (r, c) in row-major order:
    banned = {}
    if colour(r, c-1) == colour(r, c-2): banned += that colour
    if colour(r-1, c) == colour(r-2, c): banned += that colour
    colour(r, c) = rng.pick(colours - banned)        # needs >= 3 colours
```

**Guaranteed move** [S]: after any fill or settle, scan for a legal swap. For each cell, virtually swap with its
right and lower neighbour and test only the rows/columns touched; stop at the first hit. 8x8 = 112 swaps, trivial.
If none: **reshuffle the existing multiset of tiles** (Fisher-Yates), reject arrangements that contain a match or
have no move, retry (cap about 50, then regenerate). Reusing the same tiles keeps difficulty and objectives intact [S].
Stronger variant: plant one guaranteed move (two same-colour tiles plus a third one step away) then fill around it.

**Turn resolution state machine** (run to completion as pure logic, then animate the recorded steps):

```
swap -> if no match: swap back (invalid-move wiggle)
loop:
    groups = findRuns(len >= 3) merged across intersections (L/T shapes)
    if none: break
    chain += 1; score += base * size * chain
    spawn specials from group shape; apply blockers/objectives; clear
    gravity: per column compact downward
    refill from the 'refill' rng stream at the top
if no legal move: reshuffle
```

- Pure function `resolve(board, swap, rngState) -> { steps[], board', rngState' }`. Animation replays `steps`.
  This makes the game unit-testable, deterministic across both phones, and replayable from `{seed, moves}`.
- Input may be accepted during the *animation* of a settled board (the logic is already resolved), which keeps
  it feeling fast: a frequent quality marker in the genre.
- Hint: after about 6-8 s idle, pulse one legal move. Make it a setting; forced hints irritate experienced players.
- Special-piece vocabulary to design originally (structure only): run of 4 = line clearer (direction of the swap);
  L/T of 5 = area burst; run of 5 = colour clearer; combining two specials = bigger effect.
- Level objective categories seen across the genre: reach a score in N moves; collect N of a colour; clear all
  "coated" cells underneath tiles; bring objects to the bottom row; break multi-hit blockers; free trapped tiles;
  stop a spreading hazard; timed variants.
- **Level validation without hand-tuning**: run a greedy bot (and a random bot) a few hundred times per level
  from different seeds at build time; record win rate and average moves left. Target bands such as easy 85%+,
  medium 55-80%, hard 30-50% for the greedy bot. Reject levels that are unwinnable or trivially won.
- Fairness for two: both partners get the same level seed and the same refill stream, so a versus score race is
  decided by choices, not luck.

### 7.2 Sudoku [S]

1. **Full grid**: fill the three diagonal 3x3 boxes with shuffled 1-9 (independent), then complete by
   backtracking with randomised candidate order. Or take any valid grid and apply validity-preserving transforms
   (relabel digits, permute rows within a band, permute bands, same for columns, transpose).
2. **Dig holes**: visit cells in seeded random order (optionally in 180-degree symmetric pairs for a classic
   look); remove the clue, run a solver that **counts solutions up to 2**; if 2, put it back.
   Use bitmasks per row/column/box and a minimum-remaining-values heuristic: fast enough to generate on a phone
   in well under a second for most seeds; cap at about 300 ms per attempt and retry with seed+1, or generate in a
   Web Worker, or ship a pre-generated bank.
3. **Grade with a human-technique solver**, not by clue count [S]. Apply the cheapest technique that makes
   progress, repeat, record the hardest technique needed and the number of steps.

| Grade | Techniques required | Typical clues |
|-------|--------------------|---------------|
| Gentle | naked singles + hidden singles only, many available at once | 36-45 |
| Easy | singles only, fewer simultaneous openings ("bottlenecks") | 30-36 |
| Medium | + locked candidates (pointing / claiming), naked pairs | 27-32 |
| Hard | + hidden pairs, naked/hidden triples | 24-28 |
| Expert | + X-wing, swordfish, simple wings/chains | 22-26 |

- Research note [S]: within "singles only" puzzles humans still perceive big differences, driven by how many
  moves are available at each step. So grade on **hardest technique + number of bottleneck steps**.
- If the grade is off target, add back a clue or keep digging and re-grade.
- By-product: the technique solver powers a **hint that explains** ("this box can only hold a 7 here"), which
  players value far more than a revealed digit.
- For couples, also offer 6x6 (2x3 boxes) boards: 3-5 minute co-op puzzles.

### 7.3 Nonograms (picture-logic grids) [S]

- Clues are derived from the solution image: run lengths per row and column.
- **Line solver**: for one line with known cells, compute the cells common to *all* placements consistent with
  the clue. Efficient method: leftmost-valid and rightmost-valid placement, or a DP over (cell index, clue index)
  marking which cells can be filled / empty. Any cell that can only be one value is fixed.
- **Propagation**: queue all rows and columns; solve a line; when a cell changes, enqueue the crossing line;
  repeat to a fixed point.
- **Validation rule for shipping a puzzle: the line solver must finish the grid with no guessing.** If
  propagation completes every cell, the solution is unique [S] and the puzzle is fair for humans. General
  uniqueness checking is NP-complete [S], so we do not attempt it: we simply reject (or repair) anything that is
  not line-solvable.
- **Repair instead of reject** for hand-drawn pictures: flip one or two pixels near the unresolved region and
  retest; or pre-reveal a few cells as given hints [S].
- **Difficulty score**: number of propagation passes, number of line visits, and share of cells resolved by
  simple overlap versus edge reasoning. 5x5 gentle, 10x10 standard, 15x15 long (15 columns is about the limit
  for thumb accuracy at 360 px width; use a drag-to-paint gesture with axis lock plus a mode toggle fill / mark-empty).
- Typical density that tends to be line-solvable: 45-65% filled with contiguous shapes; random noise is rarely
  solvable, so **author pictures** (our own original pixel art: shells, kelp, boats, otter poses) and validate.
- Partner-authored puzzles: one partner draws, the app validates/repairs, the other solves. The validator makes
  this safe.

### 7.4 Jigsaw [S][K]

**Edge generation** (seeded, shared edges):

- Grid of `cols x rows`. For each *interior* edge generate once: `sign` (tab direction, +1 or -1) and a few
  jitter values (tab centre offset about +/-8% of the edge, neck width, head size, slight skew). Border edges are flat.
- A tab is a chain of about 3-4 cubic bezier segments in edge-local coordinates (0..1 along the edge, +/- outward):
  shoulder in, neck pinch, round head (wider than the neck: that is what makes it lock visually), neck out,
  shoulder out. Open generators use 3 or 4 curves per knob and expose `seed`, `tabSize` and `jitter` [S].
- The neighbour uses the **same control points traversed in reverse**, so pieces interlock exactly with no gaps [S].
- Optionally jitter the grid vertices too (about +/-6% of the cell) so pieces are not perfect squares.
- Piece path = four edges concatenated clockwise, transformed to piece space. Keep it as a `Path2D`.

**Rendering**: for each piece create an offscreen canvas of `cell + 2 * tabMargin` (tab margin about 30% of the
cell), `clip(path)`, draw the picture offset, stroke a soft edge highlight. Draw with `drawImage` afterwards.
Never clip per frame. With 1.5 MB photos, downscale the source to the board's device-pixel size first.
48 pieces (6x8) is a comfortable phone session; 24 for quick; 96 with zoom/pan is the practical ceiling.

**Interaction**:

- Pick the topmost piece under the finger using `ctx.isPointInPath(path, x, y)` in piece space (z-order list).
- Dragged piece rises to the top, is drawn about 48 px above the finger, with a drop shadow sprite.
- **Snapping**: every piece knows its solved position `home`. On release, for each grid neighbour not yet in the
  same group: if `|(posA - homeA) - (posB - homeB)| < tolerance` then translate the dragged group so the offsets
  match exactly and merge the groups (union-find). Tolerance about 20-25% of the cell size on touch (bigger than
  desktop habits). Snap to the board frame the same way for edge pieces.
- Rotation: off by default on phones; optional "expert" mode with 90-degree tap-rotate.
- Feedback on snap: click sound, brief scale pulse, tiny particle puff along the joined edge.

**Two players on one board**: state = `groupId -> {x, y}` plus membership. A drag claims a soft lock
(`heldBy`, expires after about 5 s without updates) broadcast over the realtime channel; the partner's held pieces
show their otter colour outline and move live (interpolated 10-15 Hz stream). Merges are committed to the synced
document (compare-and-set on the group document, or "last merge wins" since merges are idempotent). Works async
too: each partner places some pieces whenever they open it.

### 7.5 Bubble shooter [S]

- **Grid**: rows offset by half a cell on odd rows; row height = `d * sqrt(3)/2` (about 0.866 d). Store as
  `grid[row][col]`. Odd-row neighbours: `(r, c-1) (r, c+1) (r-1, c) (r-1, c+1) (r+1, c) (r+1, c+1)`; even-row
  neighbours use `c-1` instead of `c+1` on the adjacent rows. Precompute neighbour lists once.
- **Shot**: unit direction from the launcher; clamp the aim angle to about 8-172 degrees; reflect `vx` at side
  walls. Step the projectile in sub-steps no larger than about `d/3` per iteration (or sweep analytically) so it
  cannot tunnel at high speed.
- **Collision**: hit when the distance to any occupied cell centre is below about `0.85-0.9 d` (slightly
  forgiving so shots squeeze through gaps: a well-known feel trick) or when touching the ceiling.
- **Snap**: choose the *empty* cell nearest to the impact point among the hit cell's neighbours (and the
  projectile's own nearest cell). Animate a short settle.
- **Cluster**: flood fill (BFS/DFS) from the landed cell over same-colour neighbours; if size >= 3, pop [S].
- **Floaters**: flood fill from every bubble in the top row over all occupied neighbours; anything unvisited is
  disconnected: drop it with gravity for bonus points [S]. Run this only after a pop, not every frame [S].
- **Aim guide**: dotted trajectory with one predicted bounce; full prediction as an "easy" setting.
- **Fair colour queue**: only offer colours still present on the board; seeded queue; show the next bubble and
  allow a swap.
- **Pressure**: ceiling descends one row every N misses (not on a real-time clock in co-op: avoids latency
  unfairness and suits relaxed play).
- **Level generation**: random colours give noise; instead grow colour *clusters* (seeded region growing) and
  hang them from few anchor bubbles so big satisfying drops exist. Validate with a simple bot.

### 7.6 Other small algorithm notes [K]

- **Sliding / merge grids (2048-like)**: pure reducer `move(board, dir, rng)`; spawn from the seeded stream; a
  shared seed makes a fair race.
- **Minefield-style deduction**: generate after the first tap (first tap is always safe, with a 3x3 clear
  zone); for a no-guess variant run a constraint solver and regenerate until solvable from the start.
- **Word-search / crossword fills** belong to the word kit; same generate-then-verify principle.
- **Physics toys (brick-breaker, pinball-ish)**: fixed step, swept circle-vs-AABB, clamp ball speed, never let
  the ball go near-horizontal (nudge the angle), all in logical units.

---

## 8. Realtime netcode over a WebSocket relay (50-200 ms)

### 8.1 What the transport gives us

- Phone -> Worker/Durable Object -> phone. Two hops; one-way latency typically 25-100 ms each on good
  connections, with spikes on mobile data. WebSocket runs over TCP: ordered and reliable, so no lost or
  reordered inputs, but one delayed packet stalls everything behind it (bursts after a stall are normal).
- The Durable Object can hibernate; in-memory state is lost on eviction and **all sockets close when the object
  restarts**, so clients must reconnect and state must be reconstructible [S]. One object per Raft matches
  Cloudflare's "one object per logical unit" guidance [S].
- Cloudflare suggests batching high-frequency game updates every 50-100 ms [S]: do not send per frame.

### 8.2 Model comparison

| Model | How it works | Latency feel | Complexity | Fit for Otter Half |
|-------|-------------|--------------|------------|--------------------|
| **Turn-based compare-and-set** | Each move is a document write guarded by revision | Irrelevant | Lowest | All board, card, word and turn-based puzzle games (Match kit) |
| **Parallel boards + events** | Each phone simulates its *own* board locally with zero latency; sends compact events (score, garbage sent, objective progress) and a low-rate board snapshot for the partner's mini-view | Perfect locally; partner view about 150-300 ms behind | Low | Versus falling blocks, versus match-3, race puzzles, typing/speed duels |
| **Host-authoritative + snapshot interpolation** | One phone (host) runs the simulation; the guest sends inputs; host broadcasts state 10-20 Hz; guest renders remote entities interpolated about 100-150 ms in the past; each player moves their *own* avatar locally at once (owner-authoritative) | Own controls instant; shared objects slightly delayed for the guest | Medium | Co-op canvas games with shared objects (shared paddle arena, co-op catcher, air-hockey-like) |
| **Deterministic lockstep with input delay** | Both simulate identically; a tick advances only when both inputs for it have arrived; inputs scheduled D ticks ahead | Input lag = D (about half the round-trip or more); stalls on spikes | High: needs bit-exact determinism | Only for simple integer-state games; a deterministic *discrete* variant ("both submit, then resolve") is great for simultaneous-turn games |
| **Rollback** | Predict the remote input, re-simulate on mismatch | Best | Highest: state save/restore, re-sim budget | Not for v1. Works over WebSockets in open-source demos [S], but overkill for cozy games |

Reference thresholds from netcode write-ups [S]: pure input delay feels clean under about 50 ms ping; 50-150 ms
is where rollback helps; a typical delay rule is about half the median round trip; rollback is usually paired
with about 2 frames of delay. Classic client-server technique set [S]: client-side prediction for your own
entity, server reconciliation by replaying unacknowledged inputs, entity interpolation for others (render them
slightly in the past using only real data), lag compensation for hit tests.

**Recommendation:** design games so that latency does not matter instead of fighting it. In order of preference:
(1) turn-based; (2) parallel boards; (3) host-authoritative with owner-authoritative avatars; (4) discrete
simultaneous-turn lockstep. Avoid any design where both players must hit the same fast-moving shared object
with frame precision.

### 8.3 Host-authoritative details

- **Host election**: deterministic (for example the lower member id, or whoever created the session). Stored in
  the session document. **Host migration**: if host presence is lost for more than about 4 s, the guest promotes
  itself using its last snapshot and bumps an `epoch` counter (compare-and-set on the session document so both
  cannot become host). Messages from an older epoch are ignored.
- **Snapshots**: 10-15 Hz, compact arrays, quantised integers (positions in logical units x 10), include
  `tick`, `hostTime`, and `lastInputSeqProcessed` per player. Send a full snapshot every time at this scale
  (state is tiny); delta compression is unnecessary.
- **Guest rendering**: buffer snapshots; render at `serverTime - interpDelay` where `interpDelay` = about
  2 snapshot intervals + jitter margin (100-150 ms at 15 Hz). Lerp positions between the two bracketing
  snapshots; if the buffer runs dry, extrapolate at most 100 ms then hold.
- **Own avatar**: applied locally at once and reported to the host (owner-authoritative; no cheating concern
  between partners). If true reconciliation is needed: keep unacked inputs, on snapshot reset to the host state
  and replay them; correct small errors by blending over about 100 ms, snap if large.
- **Events** (score, pop, pickup) are sent as reliable discrete messages with ids so effects fire once.
- **Fairness trick**: for contested moments (both reach for the same item), the host resolves by *client
  timestamps on the shared clock* within a small tolerance, not by arrival order, so the guest is not penalised
  for relay latency. Ties favour the guest.

### 8.4 Clock sync [S]

- NTP-style ping: client sends `t0`; server (or host) replies with its time `ts`; client receives at `t1`.
  `rtt = t1 - t0`, `offset = ts - (t0 + t1) / 2`.
- Take 5-10 samples at session start (about 150 ms apart), then one every 5-10 s. Use the **median**, or the
  offset from the lowest-RTT sample; discard samples with RTT well above the median [S].
- Slew toward a new estimate gradually; never jump the game clock [S]. Use monotonic `performance.now()` locally [S].
- Limits: path asymmetry becomes offset error; buffering makes naive RTT/2 unreliable in single samples [S].
  Expect about +/-10-30 ms accuracy: fine for countdowns and scheduled events, not for frame-perfect judging.
- **Synced start**: host broadcasts `startAt = sharedNow + 3000`; both phones run the 3-2-1 off the shared clock.
  Same pattern for "round ends at T" and for timed hazards: schedule in the future, never "now".
- Show a small connection indicator (three dots) from RTT: < 120 ms good, < 250 ok, else poor.

### 8.5 Disconnects and backgrounding

| Event | Behaviour |
|-------|-----------|
| Partner presence lost (socket closed, app hidden) | Pause the shared simulation at once with a friendly otter "holding your spot" overlay; start a grace timer (about 45-60 s) |
| Partner returns within grace | Fresh clock sync, full state snapshot from the authority, synced 3-2-1 resume |
| Grace expires | Offer: keep waiting / continue solo (co-op: partner's role becomes a simple helper bot or is dropped; versus: bank the round as unfinished, no loss recorded) / save and finish later (convert to async where the game allows) |
| Own app backgrounded (`visibilitychange` hidden) | Send a "brb" message before the socket dies if possible; pause locally; on return assume the socket is dead, reconnect, resync |
| Host lost | Guest promotes via epoch compare-and-set (see 8.3) or the round pauses, depending on the game |
| Reconnect storm after a Durable Object restart | Exponential backoff with jitter (0.5 s, 1 s, 2 s, 4 s, max 8 s); resubscribe; request state |
| Message burst after a TCP stall | Process all inputs, but render only the latest snapshot; drop stale ephemeral messages by tick |

Other rules:

- Heartbeat every 2-3 s on the channel during live play; consider the partner away after about 2.5 missed beats.
- **Never record a loss caused by a disconnect.** A cozy couples app should make dropouts a non-event.
- Periodically (every 5-10 s and at round end) persist a compact checkpoint to a synced document, so a crash or
  a Durable Object eviction can resume the round instead of losing it.
- Parallel-board games need none of the pause logic: each board is self-sufficient; a disconnect only freezes
  the partner mini-view, and final results are written as documents and reconciled when both are back.

### 8.6 Message budget

- Inputs/events: on change only. Snapshots: 10-15 Hz. Cursor/drag streams: 10-15 Hz with interpolation.
  Mini-board previews: 2-4 Hz (a 10x20 board with 8 colours packs into about 80 bytes; send as a base64 string).
- Keep messages under about 1 KB; short keys or arrays; always include `v` (protocol version), `t` (tick or
  shared time) and `seq`.

---

## 9. What people love

- **Instant, forgiving controls.** Pieces that go where the thumb meant; generous snap distances; input accepted
  while animations are still playing; adjustable repeat speeds [S].
- **Juice**: rising-pitch cascades, squash-and-stretch, small particle pops, screen-shake used sparingly, a
  satisfying "click" on a jigsaw join. (Design consensus; only weakly evidenced in this pass.)
- **A lives system over an energy system**, and best of all no gating: reviewers explicitly praise the gentler
  model and call a good match-3 "a small piece of joy in my day" [S].
- **Fair randomness**: bag-style piece dealing with no droughts; deterministic, readable garbage in versus play
  is called "a very big plus" by players [S].
- **Co-op on one shared puzzle.** Working the same jigsaw together is the most-praised feature of online co-op
  jigsaw games [S]; reviewers who played co-op puzzlers with a spouse describe it as charming even when
  frustrating [S].
- **Hints that teach** rather than solve; difficulty labels that match how the puzzle actually feels [S].
- **Short sessions that can be resumed**: persistent progress in co-op is valued; its absence is called out [S].
- **Offline-friendly solo play** and a daily puzzle to compare with someone.

## 10. What people complain about

- **Lives / energy timers and wait-or-pay gates**: the second-largest complaint category in low-star puzzle
  reviews; half-hour waits for a life that is used up in two minutes [S]. (We have no monetisation: never add
  timers that block play.)
- **Difficulty tuned to sell**: levels that feel one move short; boards that open with "no more possible
  switches" and no explanation [S]. Our generator must guarantee a move and explain reshuffles.
- **Unfair or unreadable randomness**: piece droughts, random garbage holes.
- **Touch controls that fight the player**: slow auto-shift, instant lock, accidental hard drops, misfires from
  swipe ambiguity [S]; fingers covering the piece; tiny buttons; controls in the home-indicator zone.
- **Browser getting in the way**: pull-to-refresh mid-game, double-tap zoom, text selection bubbles, the page
  bouncing, long-press context menus [S].
- **Sound that does not work** (silent switch, context stuck after a call) or sound that cannot be muted quickly [S].
- **Battery drain and hot phones** from games that render at full rate while idle.
- **Co-op progress lost** on disconnect; no save in co-op sessions [S]; lag making shared-object games feel unfair.
- **Difficulty grades that lie** (a "medium" sudoku that needs advanced techniques) [S]; nonograms that require
  guessing; puzzles with multiple solutions.
- **Forced hints and interrupting pop-ups** that take control away.

---

## 11. Ideas for Otter Half

All names, mechanics and content below are original proposals. Module ids use the `arcade-` prefix.

1. **Tide Twins (parallel-board duel).** Each partner plays their own falling-block well from the *same seeded
   piece bag*. Clearing rows sends "driftwood" to the partner as a *telegraphed* delivery: it sits in a visible
   queue for one piece before landing, and the hole pattern is seeded, so it is readable and never random-cruel.
   A 3 Hz mini-view shows the partner's well. Async fallback: race the partner's recorded run (see 2).

2. **Ghost Current (async races from input logs).** Any seeded single-player run stores `{seed, rulesVersion,
   timestamped inputs}` as a small document. Later the partner plays the same seed while a translucent "ghost"
   of the first run replays alongside. Works for falling blocks, bubble shooter, merge grids, speed sudoku.
   Solves "never blocked by an absent partner" for every arcade game with one mechanism in the Game kit.

3. **Kelp Knot (co-op match-3 with complementary powers).** One shared board, alternating turns (compare-and-set
   on the board document). Partner A's matches of 4+ create row sweepers, partner B's create column sweepers;
   placing one of each adjacent makes a cross burst. Objectives need both. Pearls for boards cleared together.
   If the partner is away, play both hands with a small score penalty, or leave your move and get a "your turn" nudge.

4. **Same Tide, Two Shores (fair versus match-3).** Both get the identical board and refill stream. Each plays
   20 moves privately (private documents); results reveal side by side with a synced replay of each other's
   best cascade. Entirely async-safe; luck is equalised so bragging rights feel earned.

5. **Raft Jigsaw from your own memories.** Generate a seeded jigsaw from a photo in the couple's memories. Both
   can drag pieces live (soft locks, partner's pieces outlined in their otter colour) or contribute a few pieces
   whenever they open it. A "today I placed 12" line posts to the feed. Completing it reveals a hidden caption
   written by whoever picked the photo.

6. **Surprise Puzzle Gift.** One partner picks a photo and a private note; the other receives a wrapped jigsaw.
   The picture is unknown until enough pieces join (no box-art preview), and the note unlocks on completion.
   Uses private-until-revealed documents.

7. **Draw-Me-A-Nonogram.** Partner A paints a small pixel picture (10x10). The app runs the line solver; if it
   is not solvable without guessing, it suggests the smallest fix (flip a pixel or pre-reveal a few cells).
   Partner B solves it and the picture, with a title, lands in a shared gallery. Daily prompt ideas ("something
   from our week").

8. **Split-Clue Nonogram (true co-op).** One partner sees only the row clues, the other only the column clues.
   Both paint the same live grid. They must talk (or use built-in emote pings on rows/columns). Async variant:
   each takes a pass marking cells they are certain of from their clues alone, then they swap.

9. **Sudoku for Two: Territory.** Shared grid; each correct digit is tinted in the placer's colour and claims
   the cell. Mistakes cost a 5-second personal cooldown, not points. Co-op goal first (finish under a par time
   for Pearls), territory count as playful bragging. Hints explain the technique. 6x6 boards for 3-minute games.

10. **Relay Sudoku / Relay Puzzle (async co-op).** Each partner may place at most N digits (or pieces, or
    bubbles) per visit, then the puzzle passes to the other with a short doodle or note attached. A slow,
    letter-like co-op rhythm for couples in different time zones.

11. **Bubble Tandem.** A shared bubble ceiling with two launchers at the bottom corners. Partners alternate
    shots when both are online (turn handoff is latency-proof); each player's next bubble is visible to the
    other, and you can *pass* your bubble across once per turn. Ceiling descends per miss, not per second.
    Solo: control both launchers.

12. **Pass-the-Phone mode in every arcade game.** When presence shows both partners near each other (or by
    choice), games offer a same-device hot-seat mode with a handoff curtain. Zero netcode, zero latency, and it
    is how couples on a sofa actually play. Results still credit both members.

13. **Synced Start ritual.** A shared 3-2-1 built on the synced clock, where both otters high-five on "go" and
    both phones buzz (where supported) at the same instant. Reused by every live game: the moment of
    simultaneity is itself a small connection ritual.

14. **"Holding your spot" disconnect design.** When the partner drops, their otter falls asleep on the board and
    the game pauses; if the wait runs out, the session converts to an async save rather than a loss. No loss is
    ever recorded from a disconnect. Returning triggers a wave animation and a resynced countdown.

15. **Daily Tidepool.** One seeded daily challenge per Raft (`raftId + localDate`), rotating through puzzle
    types. Each partner plays it privately; results are hidden until both finish or the day ends, then reveal
    together with a combined "pair score". Both finishing the same day earns a Pearl. No streak shaming: missed
    days simply do not appear.

16. **Cozy / Spicy difficulty that is a pair setting.** Each game has a calm profile (longer lock delay, bigger
    snap radius, full aim guide, hints on) and a sharp one. In versus, each partner picks their *own* profile:
    a built-in handicap so a mismatched pair still has close games. Shown openly, never as a hidden assist.

17. **Echo Replay.** Because matches are `{seed, inputs}`, either partner can rewatch a finished round as a
    10-second highlight (biggest cascade, fastest finish) and send it into chat as a playable replay card.

18. **Driftwood Stack (co-op physics-lite).** Partners alternately drop seeded shapes onto a shared raft to
    reach a height line without toppling: turn-based, resolved by a deterministic integer-grid "settle" rule
    instead of float physics, so both phones always agree. Tension without twitch skill.

19. **Calm Mode for hands and ears.** Global arcade settings: reduce motion, calm effects, colour-blind-safe
    palettes with shapes/patterns on every tile, left-handed control mirror, adjustable repeat speeds, larger
    snap radius, sound and haptic toggles. Stored per device and per member.

20. **Otter Bot stand-ins.** For co-op canvas games, when the partner is away an otter helper with a simple,
    visibly imperfect script fills their role. The partner later sees "your otter covered for you" in the feed
    and can replay the round properly for the Pearl.

---

## 12. Suggested Game kit and Live kit surface (for the platform spec)

| Kit piece | Responsibilities |
|-----------|-----------------|
| `createLoop({ update, render, step })` | Fixed step, clamp, pause/resume on visibility, on-demand mode for idle boards |
| `fitCanvas` / `useGameCanvas` | DPR cap, iOS area limit, ResizeObserver, logical coordinate transform, safe-area aware letterbox |
| `GameSurface` component | Applies the CSS and listener set from section 3.4 while mounted; restores on unmount |
| `pointers` | Multi-pointer tracking, capture, gesture recognisers (tap, long-press, swipe, drag, flick), repeat-key helper with DAS/ARR |
| `VirtualPad` | Thumb buttons with slide-between, safe-area offsets, left-handed mirror |
| `audio` | Singleton context, unlock + recovery, voice limiter, recipe library, mute state |
| `haptics` | Feature-detected patterns, no-op fallback |
| `wakeLock` | Request/release/re-acquire wrapper |
| `rng(seed)` | Integer helpers, named sub-streams, string-seed hashing |
| `replay` | Record/playback of timestamped input logs keyed by seed + rulesVersion |
| `particles`, `tween` | Pooled, capped, quality-tier aware |
| Live kit: `clock` | NTP-style sync, median filter, slewed shared time |
| Live kit: `session` | Ready check, synced countdown, host election + epoch migration, heartbeat, pause/grace/resume, checkpointing |
| Live kit: `snapshots` | Send-rate limiter, interpolation buffer, event de-duplication |

Pure-logic units that need unit tests: match finder and cascade resolver, legal-move scanner and reshuffle,
sudoku solver/counter/grader, nonogram line solver and propagation, jigsaw edge generator (shared-edge equality)
and group snapping, hex neighbour table, cluster and floater detection, bag randomizer, PRNG determinism vectors,
clock offset estimator, interpolation buffer.

---

## 13. Open questions to verify on real devices

1. Does `overscroll-behavior: none` alone stop pull-to-refresh in the installed iOS PWA on current iOS? [T]
2. Is rAF 60 or 120 Hz on a 120 Hz iPhone in standalone mode today? [T]
3. Does the wake lock hold in the installed iOS PWA on the couple's actual iOS versions (needs about 18.4+)? [T]
4. Does the iOS switch-element haptic still fire on their iOS version? Treat as bonus only. [T]
5. How quickly does iOS kill the WebSocket after backgrounding, and does `visibilitychange` always fire first? [T]
6. Exact safe-area and viewport-unit behaviour in standalone mode on their devices. [T]
7. Does audio recover after a phone call without a lock/unlock cycle? [T]

---

## 14. Sources

Game loop and frame rate
- https://gafferongames.com/post/fix_your_timestep/
- https://jakubtomsu.github.io/posts/input_in_fixed_timestep
- https://medium.com/@tglaiel/how-to-make-your-game-run-at-60fps-24c61210fe75
- https://discourse.threejs.org/t/how-to-update-more-than-60-times-second/10797
- https://bugs.webkit.org/show_bug.cgi?id=215745 (Low Power Mode 30 fps)
- https://bugs.webkit.org/show_bug.cgi?id=173434 (120 Hz rAF)
- https://motion.dev/blog/when-browsers-throttle-requestanimationframe

Canvas and performance
- https://web.dev/articles/canvas-hidipi
- https://web.dev/articles/canvas-performance
- https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas
- https://developer.mozilla.org/en-US/docs/Web/API/Window/devicePixelRatio
- https://bugs.webkit.org/show_bug.cgi?id=145998 (iOS canvas size limit)
- https://bugs.webkit.org/show_bug.cgi?id=230887
- https://construct.net/en/tutorials/performance-tips-mobile-games-163

Touch, gestures, viewport
- https://developer.mozilla.org/Web/CSS/touch-action
- https://developer.chrome.com/blog/overscroll-behavior
- https://bugs.webkit.org/show_bug.cgi?id=275947 (overscroll-behavior vs pull-to-refresh)
- https://developer.apple.com/forums/thread/101810
- https://forum.playcanvas.com/t/cannot-disable-double-tap-zoom-ios/25015
- https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events
- https://caniuse.com/mdn-api_element_setpointercapture
- https://bugs.webkit.org/show_bug.cgi?id=220196 (iOS pointer capture bounds)
- https://web.dev/articles/add-touch-to-your-site
- https://bugs.webkit.org/show_bug.cgi?id=254868 (standalone viewport units)
- https://bugs.webkit.org/show_bug.cgi?id=301994 (safe-area regression)
- https://dev.to/cederhook/fixing-the-ios-standalone-pwa-keyboard-bug-that-shrinks-your-viewport-for-good-63d
- https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide

Audio
- https://bugs.webkit.org/show_bug.cgi?id=273511 (AudioContext stuck interrupted)
- https://bugs.webkit.org/show_bug.cgi?id=281566
- https://bugs.webkit.org/show_bug.cgi?id=283419
- https://bugs.webkit.org/show_bug.cgi?id=217606
- https://developer.apple.com/forums/thread/48815
- https://forum.babylonjs.com/t/audio-engine-tanking-fps-in-ios-safari/63232

Haptics and wake lock
- https://caniuse.com/vibration
- https://developer.mozilla.org/docs/Web/API/Vibration_API
- https://w3c.github.io/vibration/reports/implementation.html
- https://unpkg.com/ios-haptics@3.1.1/README.md
- https://bugs.webkit.org/show_bug.cgi?id=285120
- https://swmansion.com/blog/haptic-feedback-on-the-web-why-the-web-deliberately-refuses-to-be-as-tactile-as-native-apps
- https://bugs.webkit.org/show_bug.cgi?id=254545 (wake lock in home-screen web apps)
- https://progressier.com/pwa-capabilities/screen-wake-lock
- https://developer.chrome.com/docs/capabilities/web-apis/wake-lock

Randomness
- https://emanueleferonato.com/?p=15615 (mulberry32)
- https://jsr.io/@m4bwav/seeded-random-utilities
- https://npmjs.com/package/rand-seed

Puzzle algorithms
- https://bugnet.io/blog/how-to-fix-match-3-no-valid-moves-detection
- https://bugnet.io/blog/how-to-fix-match-3-shuffle-not-triggering-when-no-moves-remain
- https://www.lib.rs/crates/bevy_match3
- https://arxiv.org/pdf/2007.01137 (testing match-3 with bots)
- https://dev.to/dev_nash/most-free-mahjong-games-can-deal-you-a-board-you-cant-finish-i-built-mine-backwards-1cia
- https://www.SudokuWiki.org/Sudoku_Creation_and_Grading.pdf
- https://arxiv.org/pdf/1403.7373 (sudoku difficulty rating overview)
- https://math.swansea.ac.uk/staff/jhg/papers/MCM2008-Robert-Claire-Richard.pdf
- https://tn1ck.com/blog/how-to-generate-sudokus
- https://liacs.leidenuniv.nl/home/kosters/nvti2012.pdf (nonogram solving)
- https://liacs.leidenuniv.nl/home/kosters/constru.pdf (constructing nonograms)
- https://arxiv.org/html/2507.07283v2 (nonogram inference and uniqueness)
- https://pub.dev/documentation/nonogram_dart
- https://towardsdatascience.com/solving-nonograms-with-120-lines-of-code-a7c6e0f627e4
- https://docs.rs/crate/puzzle-paths/latest/source/src/lib.rs (jigsaw edge paths, seed and jitter)
- https://gist.github.com/nevernormal1/f808cffb897c63a8dd4e
- https://github.com/samchristywork/jigsaw-puzzle-generator
- https://engineered.at/articles/svg-jigsaw-generation-in-clojure
- https://phaser.io/news/2025/09/bubble-shooter-in-phaser-part-2
- https://gist.github.com/straker/afc5bedc7f4b4bc65ba8b05c435f6d32
- https://iq.opengenus.org/bubble-shooter-game-in-html
- https://construct.net/en/forum/construct-2/how-do-i-18/bubble-shooter-disconnected-55430

Falling-block handling and versus mechanics
- https://tetris.wiki/DAS
- https://harddrop.com/wiki/DAS
- https://tetrio.github.io/faq/mechanics.html
- https://harddrop.com/wiki/Guideline_compliant_game_differences
- https://winternebs.github.io/TETRIS-FAQ/versus
- https://tetris.wiki/TGM Versus Mode Guide

Netcode
- https://www.gabrielgambetta.com/client-server-game-architecture.html
- https://gabrielgambetta.com/client-side-prediction-server-reconciliation.html
- https://gabrielgambetta.com/entity-interpolation.html
- https://gabrielgambetta.com/lag-compensation.html
- https://meseta.medium.com/netcode-concepts-part-3-lockstep-and-rollback-f70e9297271
- https://words.infil.net/w02-netcode-p4.html
- https://edgegap.com/blog/how-to-mitigate-latency-in-multiplayer-games-input-delay-vs-rollback
- https://github.com/genxium/delaynomore (WebSocket rollback demo)
- https://en.wikipedia.org/wiki/Netcode
- https://bugnet.io/blog/how-to-set-up-server-clock-synchronization-for-multiplayer
- https://www.npmjs.com/package/clocksync
- https://github.com/guigrpa/clocksy
- https://developers.cloudflare.com/durable-objects/best-practices/websockets
- https://developers.cloudflare.com/durable-objects/examples/websocket-hibernation-server
- https://developers.cloudflare.com/durable-objects/best-practices/architecture-examples/

Player sentiment
- https://unstar.app/blog/candy-crush-royal-match-gardenscapes-homescapes-toon-blast-puzzle-games-ranked-2026
- https://www.androidauthority.com/nibblers-review-641535/
- https://store.steampowered.com/app/1478220/Puzzle_Together
- https://www.co-optimus.com/review/120/page/1/Puzzle_Arcade_Co-Op_Review.html
- https://thirdcoastreview.com/2019/10/31/game-review-we-were-here-together
- https://www.cbr.com/best-puzzle-games-to-play-with-a-partner/
