# Hold Paws (`arcade-hold-paws`)

Kind: feature · Size: L · Priority: 1 · Depends on: `arcade-kit`, `arcade-board-kit` (plus `@/core/*`)
Route: `/f/arcade-hold-paws` · Lives in: `src/features/arcade-hold-paws/` · Genre word in UI: **one-button swimmer**
· Catalog variant: `drift` (meters, higher is better, par 100 → 1500)

Binding references: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/arcade/_overview.md` (module contract),
`arcade-kit.md`, `arcade-board-kit.md`. Where this file gives a number or a code block in section 4, it is the
rule; change one only together with `RULES_VERSION`.

Hold Paws is an original game in the generic one-button-runner genre. Its physics, river, obstacle set, holding
rule, scoring, names and art are defined here. Do not copy the look, level shapes, obstacles, sounds, texts or
tuning of any existing product: no gates made of pipes, no flapping bird, no endless desert or city.

**Tiers.** *Must-have:* Drift with echo race and challenges, Echo Swim, helper otter, practice. *Next:* live
Side by Side. *Later:* weekly river relay, same-phone two-thumb mode, seasonal river skins.

---

## 1. Summary and fantasy

Sea otters hold paws so they do not drift apart. This game is that, with one thumb. Hold anywhere and your otter
dives; let go and it rises, bursts through the surface and leaps. The river scrolls by with kelp arches,
driftwood, rocks and jumping fish, and it gently speeds up.

Alone it is a quick, honest "how far can I get" swim, with your partner's best run gliding beside you as an echo.
Together it is a different game: the two otters are joined by a sparkling line, and as long as you stay within
reach, glints count double and every 100 linked meters send out a ripple. Bump into something while
holding paws and your partner simply tows you along until you shake it off. Let go at the wrong moment and nobody
is there to catch you. The skill is not only dodging, it is choosing the line your partner is going to choose.

**First thirty seconds.** Tap the card, tap "Echo Swim", and an otter in your partner's color is already in the
water, swimming exactly the way they swam on Tuesday, hesitations and all. The paws link with a small chime. You
bump a rock, expect the end, and get towed instead. That is the hook.

**After a month.** The rivers are different every time; your partner's echo changes whenever they swim; the
together record and longest link are real targets; and every linked meter the two of you ever swim adds to one
long shared river with twelve landmarks to pass.

---

## 2. Modes and two-player model

| # | Mode (id) | Tier | Model | Counts as | What it is |
|---|---|---|---|---|---|
| 1 | **Drift** (`drift`) | must | solo | variant `drift` | One otter, one river, one bump ends it |
| 1b | **Race their echo** (`race`) | must | async ghost race | variant `drift` | Drift on the seed of your partner's best run, with that run beside you |
| 2 | **Echo Swim** (`echo`) | must | async co-op | co-op record | Hold paws with a replay of your partner's recorded run; helper otter if there is none |
| 3 | **Side by Side** (`live`) | next | live co-op | co-op record | Both phones, same river, same moment |
| – | **Practice** (`practice`) | must | solo | nothing | Same controls, bumps never end it, 300 m long |

What each partner sees and does:

- **Drift.** One phone. The partner sees nothing until the run is finished, then only what the kit shows (best,
  rivalry line, feed). The Daily Dip and blind and chase challenges use this mode through the kit.
- **Race their echo.** One phone. The echo is a translucent otter in the partner's color at the place it really
  was at that time, so it can be ahead or behind. It never touches you and does not affect the score. The partner
  is not told you raced; if you set a new personal best, the kit reports that as usual.
- **Echo Swim.** One phone, two otters. You steer yours; the other replays the partner's recorded inputs. The
  rules treat it as a real companion: it can tow you, and it can be towed by you. The partner gets one quiet
  "swam with your echo" note per day, and the shared river grows for both.
- **Side by Side.** Both phones. Each phone simulates only its own otter, with no input delay, and streams its
  position. Each player sees their own otter in front and the partner's slightly behind. The holding rules
  run identically on both phones from the same two streams (section 4.8), so both always reach the same result.

**When the partner is away.** Drift, Race and Echo Swim need nobody online. Side by Side shows the lobby with an
invite and offers Echo Swim directly under it. **When a partner drops mid-swim**, both rivers freeze, "Holding
your spot" appears, and after 12 s (or on tap) the helper otter takes over their place, tinted as their echo, and
the swim goes on. A drop is never a loss and never ends a run.

**Offline.** Drift, Race, Echo Swim and Practice work fully offline from cached echoes. Results queue
(section 5.4). Side by Side is disabled with "Needs a connection".

**Unpaired.** Drift, Practice and Echo Swim with the helper otter work. Race and Side by Side show the kit's
partner gate.

---

## 3. Screens and flows

### 3.1 Lobby (`<ArcadeLobby gameId="arcade-hold-paws">`)

- **Purpose:** choose a mode in one tap.
- **Hero:** 160 px tall canvas strip, two arcade otters in member colors floating belly-up, paws linked by the
  sparkle line, on `drawWater`. Under it the shared river line: "Your river: 14.2 km together · next: Lantern
  Reeds at 15 km" with a thin progress bar. Unpaired: one otter and the helper.
- **Mode cards, in order:**

| Card | Blurb | Card states |
|---|---|---|
| Echo Swim | "Hold paws with Jo's swim from Tuesday." | No echo: "Hold paws with Pip, the helper otter." Badge "New" when the partner's echo is one you have not swum with |
| Drift | "One otter, one river. How far?" | `variantId: 'drift'` shows both bests |
| Race their echo | "Same river as Jo's best: 412 m." | Hidden until the partner has a drift echo with my `RULES_VERSION` |
| Side by Side | "Both here? Same river, same moment." | `needsPartnerOnline: true`; hidden until the live tier ships; `disabledReason: 'Needs a connection'` offline |

- **Extras slot:** "Our river" card (opens 3.6) and a "Practice" text button. The kit adds challenges, comfort
  picker, how-to and rivalry.
- **How to (3 steps):** 1 "Hold to dive" / "Let go to rise. Rise fast and you leap." 2 "Stay in reach" / "Paws
  linked: glints count double, and a bump only gets you towed." 3 "Three grips" / "Each tow uses one. Swim 300
  linked meters to win one back."
- **`describeComfort`:** calm: "Wider gaps", "Slower river", "Speeds up very gently"; rolling: "The standard
  river"; choppy: "Tighter gaps", "Faster from the start".
- **Loading:** kit skeleton; cards appear from cache. **Empty:** as in the table. **Error:** an echo that cannot
  be decoded is treated as missing, silently; never an error screen.

### 3.2 Swim screen (`<ArcadeShell>` + `GameCanvas`)

Used by all modes. `wakeLock` true; `resumeCountdown` true except live.

- **View.** `GameCanvas width={400} height={600} fit="contain"`, background from the water palette so letterbox
  bars are invisible. World to canvas: `cx = 96 + (worldX − myX)`, `cy = 150 + worldY`. Surface at `cy 150`, bed
  at `cy 510`. That leaves about 300 units of look-ahead.
- **Draw order:** sky, far reeds (parallax 0.25), `drawWater`, light shafts, river bed, obstacles behind,
  glints, companion or echo, sparkle line, own otter, foreground kelp tips (alpha 0.5, never over the 120 units
  around the own otter), particles, score pops.
- **Input:** pointer down anywhere on the playfield = hold, last pointer up or cancel = release. Second and later
  fingers do not change the state. Space, Enter and ArrowDown also hold. Read in the event handler into a
  `held` flag; the next fixed step consumes it. A press and release between two steps still counts as one held
  step (keep a `tapped` latch, cleared by the step).
- **HUD (kit `<Hud>`):** solo: score in meters, my best. Co-op: together meters; `objective` holds the grip pips
  (3 paw glyphs, filled or outline) and the link ring (progress to the next ripple). Icon and number always
  appear together.
- **State line** under the HUD, one line, `aria-live="polite"`, at most one change per 1.5 s: "Paws linked",
  "Drifting apart", "Reach for them", "Jo is towing you", "You are towing Jo".
- **Start:** the otter bobs at `y = 150`; a hint "Hold to dive" fades in. In Drift, Race, Echo and Practice the
  river starts at the first press, and that press is step 1. Live starts from the shared clock.
- **End:** 700 ms washed-ashore beat (section 8), then results. A tap after 300 ms skips it.
- **Loading:** none; everything is generated. **Error:** if the canvas context is unavailable, show the kit's
  error panel with "Back to the lobby".

### 3.3 Results

- **Drift and Race:** kit `<ResultsScreen>` immediately, `submitRun` in the background. `extra`: two chips, "18
  glints" and, in Race, "34 m past Jo's echo" / "12 m short of Jo's echo". `detail: { glints, swam, bumped }`
  where `bumped` is the obstacle name. "Dip again" starts a **new seed**; in Race it repeats the same seed.
  In challenge and daily contexts the kit governs repeats.
- **Echo Swim and Side by Side:** own `SwimResults` panel built from UI-kit cards (`RunResult` is for single
  runs only). It shows: "Together 642 m" large, "New record for us" badge if so, then three rows: swam 540 m,
  longest link 310 m, tows (you 1, Jo 2). Then the river bar growing by the linked meters, and any landmark
  reached. Buttons: "Dip again" (primary, accepts taps from 300 ms), "Back". End line by cause:

| Ledger `end` | Copy |
|---|---|
| `apart`, me | "Tide's out. No paw in reach that time." |
| `apart`, partner (live) | "Tide's out. Jo was just out of reach." |
| `both` | "Tide's out. Both washed ashore, side by side." |

- **"Dip again" in Echo Swim** uses the same echo (same river). A second button "New river with Pip" starts a
  fresh seed with the helper.
- **Practice:** "That's the whole trick." with buttons "Echo Swim" and "Drift".

### 3.4 Side by Side lobby (`/live`, next tier)

`useLiveSession` + the Live kit's `<LiveLobby session={session}>`. Above it our panel shows both otters, both
comfort levels ("Jo swims calm, you swim rolling. The river runs calm; each of you sees your own gaps.") and the
together record. Below: "Swim with their echo instead". States: partner elsewhere in the app (Live kit's invite),
partner in a solo round (`partnerBusy`: "Jo is mid-swim"), offline (disabled, with Echo Swim offered), different
`RULES_VERSION` (section 5.5: "One of you needs to refresh the app").

### 3.5 Pause

- Solo and Echo modes: shell pause sheet, 3-beat resume countdown. The simulation simply does not step.
- Live: opening the sheet does **not** stop the river; the sheet says "The river keeps moving while this is
  open. To pause for both, switch away or lock your phone." Leaving asks for confirmation ("Pip will take your
  place"). A phone going to the background freezes both through the live engine. When `document.hidden` causes
  `onPausedChange(true)` in live, ignore it, so no sheet is left open on return.

### 3.6 Our river (`/river`)

A vertical scroll strip of twelve landmarks (section 6.3) along one winding line, two otters at the current
position. Passed landmarks show name, line and the date reached; the next one shows name and distance; later ones
show only a silhouette. Below: together record, longest link, count of swims, and the last ten swims (date, who
with, together meters). **Empty:** "Your river starts with the first linked meter." **Loading:** skeleton of
three landmarks. **Offline:** cached values, no banner.

---

## 4. Rules and mechanics

### 4.1 Units, clock, determinism

- World unit = 1 logical canvas unit. All simulation state is **integers in sub-units**, `U = 256` per unit.
  Allowed in `logic/`: `+ − ×`, integer division through `Math.floor` or `Math.trunc`, `Math.min/max/abs`. No
  `Math.sin`, `pow`, `random`, `Date` or floats carried between steps.
- 60 steps per second. `x` right, `y` down, surface `y = 0`, bed limit `y = 346`.
- **10 units = 1 meter.** `meters = floor(x / 2560)`.
- A **beat** is 4 steps (15 per second). Co-op rules run on beats.
- `RULES_VERSION = 1`. Bump it for any change to constants, generator, collision, ledger or scoring.

### 4.2 The course (`logic/course.ts`, normative)

The course depends on the seed only, never on comfort. Import `rng` from `@/core/gamekit`; draw order matters.

```ts
export const U = 256;
export type ObstacleKind = 'arch' | 'rock' | 'log' | 'fish' | 'snag';
/** left, right (relative to x), top, bottom, pad the top edge?, pad the bottom edge? */
export type Rect = readonly [number, number, number, number, 0 | 1, 0 | 1];
export interface Gate { i: number; kind: ObstacleKind; x: number; half: number; line: number; rects: Rect[]; }
export interface Glint { x: number; y: number; i: number; }

export function* gates(seed: number): Generator<Gate, never> {
  const g = rng(seed).fork('gates');
  let d = 600, c = 150, i = 0;
  let last = '' as ObstacleKind | '';
  for (;;) {
    const lvl = Math.min(100, Math.floor(d / 90));
    const kind = g.weighted<ObstacleKind>([
      ['arch', 50], ['rock', 20],
      ['log', d >= 1000 && last !== 'log' ? 16 : 0],
      ['fish', d >= 2000 && last !== 'fish' ? 10 : 0],
      ['snag', d >= 3000 && last !== 'snag' ? 14 : 0],
    ]);
    const a = g.int(0, 1000), b = g.int(0, 1000);
    let half = 10;
    let rects: Rect[] = [];
    if (kind === 'arch') {
      const reach = 40 + Math.floor((75 * lvl) / 100);
      const h = Math.floor((196 - Math.floor((80 * lvl) / 100)) / 2);
      c = Math.max(h + 16, Math.min(344 - h, c + Math.floor(((2 * reach + 1) * a) / 1001) - reach));
      half = 13;
      rects = [[-13, 13, -120, c - h, 0, 1], [-13, 13, c + h, 400, 1, 0]];
    } else if (kind === 'rock') {
      const h = 60 + Math.floor((81 * a) / 1001) + Math.floor((40 * lvl) / 100);
      half = 20; rects = [[-20, 20, 360 - h, 400, 1, 0]]; c = Math.min(c, 300 - h);
    } else if (kind === 'log') {
      const z = 22 + Math.floor((25 * a) / 1001);
      half = 35; rects = [[-35, 35, -12, z, 0, 1]]; c = Math.max(c, z + 60);
    } else if (kind === 'snag') {
      const m = 135 + Math.floor((81 * a) / 1001), h = 30 + Math.floor((13 * b) / 1001);
      half = 22; rects = [[-22, 22, m - h, m + h, 1, 1]];
      c = c < m ? Math.max(40, m - h - 45) : Math.min(320, m + h + 45);
    } else {
      c = Math.max(c, 60);
    }
    yield { i, kind, x: d, half, line: c, rects };
    last = kind; i++;
    d += (230 + Math.floor((80 * lvl) / 100) + g.int(-15, 25)) * (i % 8 === 0 ? 2 : 1);
  }
}

export function* glints(seed: number, gate: (i: number) => Gate): Generator<Glint, never> {
  const g = rng(seed).fork('glints');
  for (let i = 0; ; i++) {
    const p = gate(i), q = gate(i + 1);
    const on = g.chance(0.6), n = g.int(3, 5), up = g.chance(0.25);
    if (!on) continue;
    for (let k = 0; k < n; k++) {
      const x = p.x + Math.floor(((q.x - p.x) * (k + 2)) / (n + 3));
      const y = up && p.line < 130 && q.line < 130 ? -22
        : p.line + Math.floor(((q.line - p.line) * (k + 2)) / (n + 3));
      yield { x, y, i };
    }
  }
}

/** Lazy, cached view of one river. */
export class Course {
  private readonly gateGen: Generator<Gate, never>;
  private readonly glintGen: Generator<Glint, never>;
  private readonly gateList: Gate[] = [];
  private readonly glintList: Glint[] = [];
  constructor(seed: number) {
    this.gateGen = gates(seed);
    this.glintGen = glints(seed, (i) => this.gate(i));
  }
  gate(i: number): Gate {
    while (this.gateList.length <= i) this.gateList.push(this.gateGen.next().value);
    return this.gateList[i]!;
  }
  glint(i: number): Glint {
    while (this.glintList.length <= i) this.glintList.push(this.glintGen.next().value);
    return this.glintList[i]!;
  }
}
```

| Kind | On screen | How you pass it | From |
|---|---|---|---|
| `arch` | Two kelp columns with a gap, 196 units tall at first, 116 at full difficulty | Through the gap; it reaches too high to leap over | start |
| `rock` | Mossy rock on the bed | Over it | start |
| `log` | Driftwood on the surface | Under it, or a well-timed leap over it | 100 m |
| `fish` | A silver fish hopping out of the water toward you | Under it | 200 m |
| `snag` | A drifting tangle of branches in mid-water | Above or below; the two of you may choose differently | 300 m |

After every eighth obstacle comes a **still pool**: a gap twice as long, a place to breathe and re-link.

### 4.3 The swimmer (`logic/swim.ts`, normative)

One function advances one otter by one step. It depends only on the course, its own state and the held flag, so an
echo is exact. **A towed otter follows the river's safe line, not the other otter's position**; that keeps every
swimmer independent of its companion.

```ts
export type Level = 0 | 1 | 2;                                   // calm, rolling, choppy
export const PACES = [
  { v0: 597, cap: 960, every: 16 }, { v0: 683, cap: 1237, every: 10 }, { v0: 747, cap: 1408, every: 8 },
] as const;
export const PADS = [16, 0, -8] as const;
export const COOP_PAD = 8;
export const HELPER_PAD = 24;
export const DAZE_BEATS = 35;
export const SHIMMER_STEPS = 48;
const R = 11 * U, BED = 346 * U, VMAX = 1408, GLINT_R = 26;

export interface Swimmer {
  pace: Level; pad: number; step: number; x: number; y: number; vy: number; hold: 0 | 1;
  gi: number; li: number; taken: Set<number>; glints: number; got: number;
  daze: number; shimmer: number; hits: number;
}
export const speedAt = (pace: Level, step: number): number =>
  Math.min(PACES[pace].cap, PACES[pace].v0 + Math.floor(step / PACES[pace].every));
export const newSwimmer = (pace: Level, pad: number): Swimmer => ({
  pace, pad, step: 0, x: 0, y: 150 * U, vy: 0, hold: 0, gi: 0, li: 0, taken: new Set(), glints: 0, got: 0,
  daze: 0, shimmer: 0, hits: 0,
});
/** Fish height by horizontal distance (units) to the swimmer. */
export const fishY = (u: number): number => (u > 120 || u < -120 ? 40 : -40 + Math.floor((80 * u * u) / 14400));

/** The solid shape of a rect for this pad, or null. Draw exactly this. */
export function solid(kind: ObstacleKind, r: Rect, pad: number): { top: number; bottom: number } | null {
  const top = r[2] + (r[4] ? pad : 0);
  let bottom = r[3] - (r[5] ? pad : 0);
  if (kind === 'log') bottom = Math.max(12, bottom);
  return bottom <= top ? null : { top, bottom };
}

function touches(w: Swimmer, q: Gate): boolean {
  for (const r of q.rects) {
    const s = solid(q.kind, r, w.pad);
    if (!s) continue;
    const nx = Math.max((q.x + r[0]) * U, Math.min((q.x + r[1]) * U, w.x));
    const ny = Math.max(s.top * U, Math.min(s.bottom * U, w.y));
    const dx = w.x - nx, dy = w.y - ny;
    if (dx * dx + dy * dy < R * R) return true;
  }
  if (q.kind === 'fish') {
    const dx = w.x - q.x * U, dy = w.y - fishY(q.x - Math.floor(w.x / U)) * U, r = (21 - w.pad / 2) * U;
    return dx * dx + dy * dy < r * r;
  }
  return false;
}

/** Advance one step. Returns true when the otter bumps into something on this step. */
export function stepSwimmer(w: Swimmer, c: Course, held: boolean, tows: boolean): boolean {
  w.x += speedAt(w.pace, w.step);
  w.step++;
  w.hold = held ? 1 : 0;
  while ((c.gate(w.gi).x + c.gate(w.gi).half + 12) * U < w.x) w.gi++;
  if (w.daze > 0) {
    w.daze--;
    w.y += Math.trunc((c.gate(w.gi).line * U - w.y) / 16);
    w.vy = 0;
    if (w.daze === 0) w.shimmer = SHIMMER_STEPS;
  } else {
    const a = w.y < 0 ? (held ? 117 : 78) : held ? 64 : -64;      // air : water
    w.vy = Math.max(-VMAX, Math.min(VMAX, w.vy + a));
    w.y += w.vy;
    if (w.y > BED) { w.y = BED; w.vy = 0; }                      // the bed is soft sand, not an obstacle
  }
  while ((c.glint(w.li).x + GLINT_R) * U < w.x) w.taken.delete(w.li++);
  w.got = 0;
  if (w.daze === 0) {
    for (let k = w.li; c.glint(k).x * U < w.x + GLINT_R * U; k++) {
      if (w.taken.has(k)) continue;
      const dx = w.x - c.glint(k).x * U, dy = w.y - c.glint(k).y * U;
      if (dx * dx + dy * dy < GLINT_R * U * (GLINT_R * U)) { w.taken.add(k); w.glints++; w.got++; }
    }
  }
  if (w.daze > 0) return false;
  if (w.shimmer > 0) { w.shimmer--; return false; }              // 0.8 s of safety after a tow
  if (touches(w, c.gate(w.gi)) || touches(w, c.gate(w.gi + 1))) {
    w.hits++;
    if (tows) w.daze = DAZE_BEATS * 4;
    return true;
  }
  return false;
}
```

`tows` is false in Drift and Race (the first bump ends the run) and true everywhere else. In Practice the pad is
`PADS[level] + COOP_PAD`, bumps daze and nothing ends it; the swim finishes at 300 m.

### 4.4 The helper otter (`logic/helper.ts`, normative)

Pip is the arcade helper (`BOT_OTTER_COLORS`, yellow scarf). It is a script, not an AI, and it is honest about
being one: "Pip swims a simple line".

```ts
export function aim(w: Swimmer, c: Course): number {
  const q = c.gate(w.gi), y = w.y / U;
  if (q.kind === 'snag') {
    const up = q.rects[0]![2] - 45, down = q.rects[0]![3] + 45;
    return Math.abs(y - up) < Math.abs(y - down) ? Math.max(40, up) : Math.min(320, down);
  }
  if (q.kind === 'rock') return Math.min(Math.max(90, y), q.rects[0]![2] - 60);
  if (q.kind === 'log') return Math.max(y, q.rects[0]![3] + 45);
  if (q.kind === 'fish') return Math.max(y, 60);
  return q.line;
}
/** Decides every third step; `w.step` is the step count BEFORE the coming step. */
export const helperHold = (w: Swimmer, c: Course): boolean =>
  w.step % 3 !== 0 ? w.hold === 1 : w.y + w.vy * 9 < aim(w, c) * U;
```

The helper always swims with `HELPER_PAD`. With these numbers it made no bump in 3000 m on 150 test seeds at each
of the three paces.

### 4.5 Comfort

Comfort changes two levers only: **pace** (`PACES`) and **gaps** (`PADS`, plus `COOP_PAD` in co-op modes). The
order of obstacles, their positions and the glints never change.

| | Calm | Rolling | Choppy |
|---|---|---|---|
| Speed at the start → top (m/s) | 14.0 → 22.5 | 16.0 → 29.0 | 17.5 → 33.0 |
| Time to top speed | 97 s | 92 s | 88 s |
| Each gap edge | 16 units wider | as generated | 8 units tighter |

- **Drift, Race:** my pace, my gaps.
- **Echo Swim with an echo:** the **echo's** pace (from its header), my gaps + 8. The start screen says "Jo swam
  this one calm" when the pace differs from mine. With the helper: my pace.
- **Side by Side:** the **gentler** pace of the two, each with their own gaps + 8. The other player's gaps may be
  drawn differently on their phone; the helper text in 3.4 says so.
- The level is read when the run starts and never changes during it.

### 4.6 Scoring

- **Drift score = meters swum + 2 per glint.** `submitRun` gets that integer. The HUD shows the same number.
- **Together meters = meters swum + bonus.** Bonus: 2 m per glint taken by either otter, 4 m while paws are
  linked, and 10 m for every ripple (each 100 linked meters without a break or tow). Both otters can take the
  same glint.
- Glints are little lights in the water. Never call them pearls, shells or coins; Pearls are the app's currency.

### 4.7 Holding paws (`logic/ledger.ts`, normative)

The ledger advances one beat at a time from one row per otter. `y` is the otter's height at the last step of the
beat; `hit` and `glints` collect all four steps.

```ts
export const BREAK = 130, JOIN = 80, GRACE = 8, GRIPS = 3, RIPPLE = 1000;
export interface Row { y: number; hit: boolean; glints: number; }
export interface Ledger {
  live: boolean; beat: number; x: number; held: boolean; sep: number; near: number; grip: number;
  chain: number; best: number; linked: number; ripples: number; bonus: number;
  until: [number, number]; tows: [number, number]; breaks: number;
  end: 'both' | 'apart' | null; by: 0 | 1 | null;
}
export const newLedger = (live: boolean): Ledger => ({
  live, beat: 0, x: 0, held: true, sep: 0, near: 0, grip: GRIPS, chain: 0, best: 0, linked: 0, ripples: 0,
  bonus: 0, until: [0, 0], tows: [0, 0], breaks: 0, end: null, by: null,
});

/** `x` is the shared river position of this beat (the same for both otters). */
export function stepLedger(L: Ledger, x: number, rows: readonly [Row, Row]): void {
  if (L.end) return;
  const b = ++L.beat, dx = x - L.x;
  L.x = x;
  const dazed = [b < L.until[0], b < L.until[1]];
  const hit = [rows[0].hit && !dazed[0], rows[1].hit && !dazed[1]];
  const letGo = () => { L.held = false; L.sep = 0; L.near = 0; L.chain = 0; L.breaks++; };
  const tow = (i: 0 | 1) => { L.grip--; L.tows[i]++; L.chain = 0; L.until[i] = b + DAZE_BEATS; dazed[i] = true; };

  if (L.live) {
    if ((hit[0] && hit[1]) || (hit[0] && dazed[1]) || (hit[1] && dazed[0])) { L.end = 'both'; return; }
    if (hit[0] || hit[1]) {
      const i = hit[0] ? 0 : 1;
      if (!L.held || L.grip === 0) { L.end = 'apart'; L.by = i; return; }
      tow(i);
    }
  } else if (hit[0]) {                                           // index 0 is me, 1 is the echo or helper
    if (hit[1] || dazed[1]) { L.end = 'both'; return; }
    if (!L.held || L.grip === 0) { L.end = 'apart'; L.by = 0; return; }
    tow(0);
  } else if (hit[1]) {                                           // an echo's bump never ends the swim
    const canTow = L.held && L.grip > 0 && !dazed[0];
    if (canTow) tow(1);
    else {
      L.until[1] = b + DAZE_BEATS; dazed[1] = true;
      if (L.held) letGo();
    }
  }

  if (!dazed[0] && !dazed[1]) {
    const apart = Math.abs(rows[0].y - rows[1].y);
    if (L.held) {
      L.sep = apart > BREAK * U ? L.sep + 1 : 0;
      if (L.sep >= GRACE) letGo();
    } else {
      L.near = apart <= JOIN * U ? L.near + 1 : 0;
      if (L.near >= GRACE) { L.held = true; L.near = 0; }
    }
    if (L.held) {
      const before = Math.floor(L.chain / (RIPPLE * U));
      L.chain += dx; L.linked += dx; L.best = Math.max(L.best, L.chain);
      if (Math.floor(L.chain / (RIPPLE * U)) > before) {
        L.ripples++; L.bonus += 10;
        if (L.ripples % 3 === 0) L.grip = Math.min(GRIPS, L.grip + 1);
      }
    }
  }
  L.bonus += (rows[0].glints + rows[1].glints) * (L.held ? 4 : 2);
}
```

In words:

1. You start linked. More than 130 units apart for 8 beats (0.53 s) breaks the hold; within 80 units for 8 beats
   restores it. The gap between the two numbers stops flicker.
2. Bump while linked: you are dazed and towed for 35 beats (2.3 s), one of three grips is used, and the current
   link chain restarts. You get 0.8 s of safety afterward. Input is ignored while towed.
3. The swim ends when an otter bumps while not linked, with no grip left, or while the other is still dazed, and
   (live) when both bump in the same beat.
4. Every third ripple gives one grip back, up to three.
5. An echo or helper that bumps never ends your swim. It is towed if you can tow it; otherwise the hold breaks.
6. While either otter is dazed the hold cannot break or form, and the chain does not grow.

### 4.8 Side by Side: two phones, one ledger

- **Start.** `useLiveSession({ feature: 'arcade-hold-paws', init, dropTimeoutMs: 12000, onDrop: 'solo' })`. `init`
  returns `LiveSetup` (section 5.3): pace, both levels, rules version. The round seed is `session.seed`. No
  `reduce` or `tick`; the shared state is only that setup.
- **Step clock.** `target = floor(session.elapsed() × 60 / 1000) − lag`. Each frame step my swimmer up to `target`,
  at most 2 steps per frame. If more than 8 steps behind, add the excess to `lag` instead of catching up. On
  every resume from a freeze add 120 to `lag`, so the river restarts after 2 s with a "2, 1" beat.
- **Stream.** After each beat, append my `BeatRow` and send one message on `channel('arcade-hold-paws.swim')`
  with all rows the partner has not acknowledged, at most 45. Every message carries how many of their rows I have.
  Lost messages repair themselves; there is no separate resend.
- **Settling.** A beat is settled when both rows are known. Both phones feed settled beats, in order, to
  `stepLedger(L, x, rows)`, with rows **ordered by sorted member id**. Same input, same ledger, on both phones.
  Held state, ripples, grips and the end shown on screen always come from the ledger.
- **Own bump.** Ouch and daze play at once from my own swimmer (they do not depend on the partner). If the ledger
  then ends the swim, the washed-ashore beat follows, typically 0.1 to 0.4 s later.
- **Staying together.** If I am more than 8 beats ahead of the partner's newest row for 30 steps, add 1 to `lag`
  every 10 steps until the lead is 5. Never step while more than 30 beats ahead; freeze and add the frozen time to
  `lag`.
- **Drawing the partner.** Draw them where they were `D` steps ago, interpolating between beat rows. `D` starts at
  10, stays within 10 to 24, follows (my step − their newest step + 4), and moves by at most 1 per 15 steps. River
  position is a function of the step, so an otter drawn 10 steps back is naturally 23 to 55 units behind mine **and
  correctly placed among the obstacles**. If a row is missing, extrapolate with `vy` for 6 steps, then hold.
  Echo Swim uses a fixed `D = 10`, so both modes look the same.
- **Freeze.** When `session.paused`, stop stepping; show `ReconnectOverlay`.
- **Drop.** When `session.solo` becomes true mid-swim: build the companion from the partner's last row (`x` and
  speed by replaying `speedAt` to that step, `y`, `vy`, remaining daze from `L.until`; `gi` and `li` by the same
  while loops), set its pad to `HELPER_PAD`, run it with `helperHold` up to my step while feeding the ledger, set
  `L.live = false`, and continue as an Echo Swim. If I was index 1, first swap the two entries of `until` and
  `tows`, so index 0 is me. A partner who comes back later finds the lobby.
- **End.** The phone whose ledger ends calls `session.end(result)`; both calls carry the same result.

### 4.9 Input log and echoes

- Events use the kit's codec: `encodeInputs`, `decodeInputs`, `createInputLog` and `ghostCursor` from
  `@/kits/arcade-kit`. Codes: `0` release, `1` press,
  `2` end of run, `8 + pace + 3 × gaps + 9 × coop` the header at step 0 (`gaps` is the level index, `coop` 1 when
  `COOP_PAD` applied).
- A press or release is logged with the step count **before** the step that consumes it. Log on change only. Input
  is still logged while dazed (it has no effect).
- Replay: read the header, build the swimmer (`pad = PADS[gaps] + coop × 8`), apply events with
  `step === w.step`, call `stepSwimmer(w, c, held, true)`. A Drift echo ends at its first bump.
- When an echo's log is over, the companion does not vanish: it blows a goodbye bubble, "Jo's echo swam 412 m.
  Pip takes over", and the same swimmer continues with `helperHold`, `HELPER_PAD` and helper colors. If the log
  ended on a bump, the takeover starts with `shimmer = 48` and that bump is not reported to the ledger.
- In **Race**, the echo is only drawn. At its end it floats asleep beside a small buoy; passing it plays a chime
  and "Past Jo's mark".
- A log over 8192 decoded bytes is not stored (about 20 minutes of play).

### 4.10 Edge cases

| Case | Rule |
|---|---|
| Backgrounded solo or Echo | Paused; resume countdown; the log is unaffected because steps, not time, are logged |
| App killed mid-run | The run is gone. No penalty; sealed runs follow the kit's rules |
| Holding while the countdown ends (live) | Counts as held from step 1 |
| Pointer cancel, lost focus | Release |
| Echo has another `RULES_VERSION` | Treated as no echo; helper used |
| Echo shorter than 60 m | Never stored |
| Partner leaves the Raft | Echo docs stay readable; Race and live gate as unpaired |
| Both tap "Dip again" after live | `session.reset()`, both must be ready again |
| `x` at very long runs | Safe: 2 hours of play stays far below 2^53, also when squared as local differences |

---

## 5. Data model

All collections are prefixed `arcade-hold-paws.`. Nothing here is private or sealed; sealed runs live in the kit.

### 5.1 Collections

| Collection | Doc id | Written by | How |
|---|---|---|---|
| `.echoes` | `<memberId>.drift`, `<memberId>.coop` | its member only | `db.set`, plain, offline-safe |
| `.swims` | `swimId` | either phone | create-only (`ifRev: 0`) inside the settle batch |
| `.river` | `total` | either phone | `inc` inside the settle batch |
| `.landmarks` | landmark id | either phone | `db.set` with `ifRev: 0`; a conflict means done |

```ts
export interface EchoDoc {
  v: 1; by: string; seed: number; rulesVersion: number;
  inputs: string;                    // section 4.9, base64url
  meters: number; score: number; steps: number;
  source: 'drift' | 'echo' | 'live';
  at: number;                        // now()
}
export interface SwimDoc {
  v: 1; kind: 'live' | 'echo' | 'helper';
  by: string;                        // who settled it
  members: string[];                 // who was really swimming: 2 for live, 1 otherwise
  seed: number; day: string;         // day.today()
  meters: number; together: number; chain: number; linked: number;   // whole meters
  tows: Record<string, number>;      // memberId, or 'companion'
  end: 'both' | 'apart'; at: number;
}
export interface RiverDoc { linked: number; swims: number; }
export interface LandmarkDoc { at: number; swimId: string; }
```

Local only (`useMySetting` / device storage): `seenEcho` (the `at` of the partner echo last swum with),
`practiced` (boolean), `pending` (unsettled `SwimDoc`s with ids, at most 20, oldest dropped).

### 5.2 Echo writes

- **`.drift`:** after a **free** run (Drift or Race) of at least 60 m whose score beats the stored one, or when
  the stored one has another `RULES_VERSION`.
- **`.coop`:** after every Echo Swim or live swim of at least 60 m: my own inputs only.
- **Never** from a daily or challenge run, so a sealed score cannot leak through an echo.
- **Which echo Echo Swim uses:** the newer (`at`) of the partner's two docs with my `RULES_VERSION`; otherwise the
  helper with a fresh `newSeed()`.
- **Kit ghosts:** pass `ghost` to `submitRun` for every Drift run, and in a chase
  challenge draw `useGhost(..., { challengeId })`. Daily and blind runs never show an echo. Race always uses our
  own doc.

### 5.3 Live (ephemeral)

```ts
export interface LiveSetup { rv: number; pace: 0 | 1 | 2; levels: Record<string, 0 | 1 | 2>; }
export interface LiveResult { meters: number; together: number; end: 'both' | 'apart'; by: string | null; }
/** y, vy (sub-units), flags: bit 0 hit, bit 1 dazed, bits 2+ glints taken in this beat */
export type BeatRow = [y: number, vy: number, flags: number];
export interface SwimMsg {
  k: number;          // round key: session.seed; ignore messages with another key
  f: number;          // index of the first row in d (0 = beat 1)
  h: number;          // how many of YOUR rows I have, without gaps
  d: number[];        // BeatRow values, flattened
}
```

Typical message 60 to 150 bytes at 15 Hz; worst case (45 rows) under 1 KB. A receiver accepts a row only if it is
the next one it needs, and ignores the rest.

### 5.4 Settling a co-op swim (`settle.ts`)

`swimId`: live `live-<session.startAt in base 36>-<seed in base 36>`; after a drop add `-<memberId>`; echo and
helper `newId()`. A swim under 10 m is not settled.

```ts
db.batch([
  { op: 'set', coll: SWIMS, id: swimId, data: swim, opts: { ifRev: 0 } },
  { op: 'inc', coll: RIVER, id: 'total', field: 'linked', by: swim.linked },
  { op: 'inc', coll: RIVER, id: 'total', field: 'swims', by: 1 },
]);
```

- Both phones settle a live swim. `ConflictError` means the other phone did it: treat as success.
- `OfflineError`: keep it in `pending`, retry on mount and whenever `useConnection().online` turns true.
- After success: check landmarks, `submitCoopRecord`, `recordOutcome`, rewards (section 7). All are idempotent by
  key, so a crash between them is repaired by running them again; remove the entry from `pending` last.
- Results are shown from local values at once; never wait for the batch.
- If more than 60 swims exist, the settling phone deletes the oldest down to 60. The total is unaffected.

### 5.5 Version skew

If `LiveSetup.rv` differs from my `RULES_VERSION`, do not start: show "One of you needs to refresh the app" with
a refresh button and Echo Swim. The guest checks during the countdown and calls `session.reset()`.

---

## 6. Content needed

Tone: warm, short, a little silly. Never blame. Avoid the words lives, game over, lose, fail, streak.

### 6.1 Copy lines (builder writes the full set)

| Set | Count | Examples |
|---|---|---|
| Washed ashore, solo | 16 | "The rock was there first." · "Washed ashore, mostly dignified." · "That log had plans too." |
| Towed | 10 | "Got you." · "Paw. Now." · "Jo is doing the swimming for a bit." |
| Re-linked | 8 | "There you are." · "Found your paw." |
| Ripple | 8 | "100 m, paw in paw." · "Smooth as kelp." |
| Pip | 10 | "Pip swims a simple line." · "Pip packed a scarf." |

No line repeats within the last five shown from its set. `{name}` is the partner's display name; lines must also
read well with a long name and with "your partner".

### 6.2 Obstacle names for `detail.bumped`

"kelp arch", "mossy rock", "driftwood", "jumping fish", "branch tangle". At most 24 characters.

### 6.3 River landmarks (complete)

| id | At | Name | Line |
|---|---|---|---|
| `pebble-bend` | 1 km | Pebble Bend | "Where you both stopped to pick a favorite stone." |
| `lantern-reeds` | 3 km | Lantern Reeds | "They glow a little when two otters pass." |
| `ferry-rope` | 6 km | The Old Ferry Rope | "Still tied. Nobody remembers to what." |
| `sleepy-weir` | 10 km | Sleepy Weir | "The water hums here." |
| `heron-post` | 15 km | Heron's Post | "She pretends not to be impressed." |
| `two-islands` | 21 km | Two Small Islands | "Close enough to hold paws." |
| `moss-bridge` | 28 km | Moss Bridge | "Best shade on the river." |
| `echo-gorge` | 36 km | Echo Gorge | "It answers in both your voices." |
| `cloud-pool` | 45 km | Cloud Pool | "You swam through the sky for a while." |
| `salt-gate` | 60 km | Salt Gate | "The first taste of sea." |
| `long-sandbar` | 80 km | The Long Sandbar | "A good place for a nap. You took it." |
| `open-water` | 100 km | Open Water | "All that river, and you never let go for long." |

Past 100 km the bar shows the total only.

### 6.4 Art

All canvas, drawn in code: five obstacles (each with 3 seeded cosmetic variants from `fork('cosmetic')`), glint,
sparkle line, buoy, foreground kelp, twelve landmark vignettes (simple 80 px shapes, one silhouette form each).
Day and night palettes from `boardTheme()`. Otters only through `drawArcadeOtter`.

---

## 7. Rewards, notifications, feed, stats

**Rewards** (the kit sets the amounts). `rewardMoment('coop.win')` pays the couple part once but the personal
Shells **only to the phone that calls it**, so each phone must call it for itself: right after settling, and
again from an effect over `.swims` in the lobby for every `echo` or `live` swim with `linked >= 100` whose `day` is
`day.today()`. So the partner whose echo was used is paid too, if they look in that day. Never call it for an older
swim: the kit's "first co-op win of the day" Pearl is keyed by the calling day, so an old key would mint a new Pearl.

| When | Call | Key |
|---|---|---|
| Drift or Race finished | `submitRun(...)` pays itself | `runId` |
| Echo or live swim with a link of at least 100 m, real echo or partner | `rewardMoment('coop.win', …)` | `arcade-hold-paws:<swim.day>`: once per day for each partner |
| Landmark reached | `rewardMoment('coop.milestone', { …, big: at >= 60 km })` | `river:<landmark id>` (the kit adds the game id) |

Helper swims grow the river but do not pay `coop.win`. Practice pays nothing.

**Together meter and rivalry count:** `recordOutcome({ gameId, kind: 'coop', key })` for a live swim of at least
100 m (`key: 'arcade-hold-paws:' + swimId`) and for the first such Echo Swim of the day
(`key: 'arcade-hold-paws:echo:' + day`). These keys are shared by all games, hence the prefix.

**Co-op records:** `submitCoopRecord('arcade-hold-paws', key, value, 'higher')` with keys `live.together`,
`echo.together`, `chain`. Helper swims set no records.

**Notifications:**

| Event | Call |
|---|---|
| I finished an Echo Swim of at least 100 m with their real echo, first of the day | `notify.partner({ feature: 'arcade-hold-paws', kind: 'info', key: 'arcade-hold-paws:echo', title: 'Someone held your paw', body: '{me} swam 540 m with your echo.', link: '/f/arcade-hold-paws?mode=echo' })` |
| Invite to Side by Side | Live lobby's own invite; nothing extra |

`notify.clear('arcade-hold-paws:echo')` when the lobby opens. No reminders, no "waiting for you".

**Activity feed:** at most one routine post per day (`key: 'arcade-hold-paws:day:' + day`, `together: true`): "Ana and Jo swam 1,204
m paw in paw." Always: a new together record ("New record: 1,611 m together") and landmarks ("Reached Lantern
Reeds: 3 km paw in paw"). Personal bests are posted by the kit.

**Stats:** `stats.record('arcade-hold-paws', { result: 'done', vs, mode, score })` with `vs: 'partner'` for echo and
live, `'ai'` for helper; Drift is recorded by the kit.

---

## 8. Juice and delight

| Moment | Look | Sound and touch |
|---|---|---|
| Dive, rise | Otter tilts with `vy` (at most 35°), bubble trail | none while holding; soft `tone` slide 260→200 Hz at volume 0.15 on press |
| Break the surface | Splash ring, 8 droplets | `splash` at volume 0.4, `haptics.light` |
| Glint | Small burst; linked: burst leaves both otters | `playChainPop(n)`, n rises within 1 s |
| Paws link | Line draws itself paw to paw, both otters look at each other for 300 ms | two tones, 523 then 659 Hz; `haptics.medium` |
| Reach getting far (over 100 units) | Line thins, turns dashed, starts to tremble | rising quiet tick every 200 ms |
| Hold breaks | Line snaps into sparks that sink | one falling tone, 440→294 Hz |
| Ripple (100 m) | Ring from the middle of the line across the whole river; reeds sway as it passes | `chainFrequency(ripples)` chord; `haptics.success` |
| Towed | Dazed otter on its back, three stars circling, pulled by the line | `slide`; `haptics.heavy` once |
| Leaping at the same time (both above water within 6 beats) | "Together!" and a heart between them, at most once per 10 s; no score | `pop` at pitch 1.5 |
| Washed ashore | 700 ms: time slows, otter slides onto sand, shakes, sits up. Co-op: the other paddles over and sits down beside it | `fail` at volume 0.4, then a soft chord |
| New together record | `celebrate('hearts')` | `win` |
| Landmark | Landmark vignette rises behind the results | `celebrate('shells')`, `levelup` |

Extra charm: in still pools the otters float on their backs if nobody presses for 1 s. After sunset (night theme)
the sparkle line lights the water around it. Pip waves when taking over. Music: `music` mood `play` at the shell's
volume, no change of tempo with speed.

Draw budget: 60 fps on a mid-range phone; at most `particleBudget(60)` particles; no allocation per step in
`logic/` apart from the course caches.

---

## 9. Accessibility and settings

- **One input only**, anywhere on the playfield; no timing double-taps, no left or right hand dependence. Keyboard
  works (Space, Enter, ArrowDown; Escape pauses).
- **Toggle to dive** (setting, off by default): one tap starts holding, the next stops it. Same log codes, so it
  is fully fair. Shown in the shell's settings slot and in how-to step 1.
- **Color is never alone.** Linked is a solid line with paw glyphs; far is dashed; broken is no line and an
  outlined paw over each otter. Own otter carries a small white ring under it; the companion a name tag for the
  first 3 s and whenever the hold breaks. Glints are four-point stars. Every obstacle has its own silhouette and a
  2-unit dark outline at contrast 3:1 or more in both themes.
- **What you see is what you hit:** obstacles are drawn at `solid(...)` for the viewer's own pad.
- **Calm effects or reduced motion:** no parallax, screen shake, slow motion or tremble; ripple becomes a 200 ms
  brightening; the river itself still scrolls, because it is the game. Results appear after 200 ms.
- **Sound off** loses nothing: every sound in section 8 has a visual twin. Haptics only repeat what is shown.
- **Screen readers:** lobby, results, river and settings are fully labelled; the state line is polite live text.
  The canvas has `label="River swim. Hold to dive, release to rise."`. Results read as one sentence.
- Buttons at least 44 px; text at least 14 px; layout holds at 360 px and with 200 % text (HUD wraps, never
  overlaps the otter).
- **Settings:** toggle to dive; the kit's comfort, calm effects, sound. Nothing else.

---

## 10. Acceptance checklist

1. First press starts the river; release makes the otter rise and leap; a bump in Drift ends the run; results are
   visible within 1 s and "Dip again" is swimming again within 300 ms of the tap.
2. Unit tests reproduce every vector in 11.3, on Node and in a browser.
3. The same seed gives the same obstacles and glints at all three comfort levels; only pads and pace differ.
4. The reachability test (11.4) finds a path for 1600 m on 30 seeds in all six pace and pad combinations.
5. Recording a run and replaying its log gives the same `x`, `y`, `glints` and `hits` at every step, for Drift
   and for co-op with tows, including a pause and a 30 fps frame rate in the middle.
6. **Echo Swim:** with a partner echo, the companion follows it exactly, then hands over to Pip at its end; without
   one, Pip swims from the start.
7. Drifting more than 130 units apart for 0.53 s breaks the line; coming within 80 for 0.53 s restores it; a bump
   while linked uses a grip and tows; a bump while apart ends the swim with the matching copy.
8. **Race:** the echo appears at its true river position; the result says how far past or short; the partner gets
   no notification.
9. Daily and blind runs show no echo and write no echo doc; only a chase shows a ghost.
10. **Two phones, async:** A swims Drift for at least 60 m. Within about a second B's lobby offers "Hold paws with
    A's swim". B swims it past 100 m: A gets one inbox note; both phones show the same river total, record and
    rewards. A second swim on the same day adds river meters, but no second note and no second `coop.win`.
11. **Two phones, live (next tier):** both get ready, see the same countdown and the same river. Both see the same
    held state, grips and together meters throughout. The swim ends on both within 1 s of each other with
    identical numbers, and `.swims` gains exactly one doc.
12. **Two phones, live drop:** B goes offline mid-swim. A freezes, sees the reconnect overlay, and after 12 s (or
    on tap) continues with a helper tinted as B; nothing says anyone lost. If B returns within 12 s, both restart
    after a 2-beat lead and the ledgers stay equal.
13. The lockstep test (11.4) with 65 to 270 ms delay and 8 % loss ends with identical ledgers on 60 seeds.
14. Offline: Echo Swim and Drift work; the finished swim is in `pending` and is counted exactly once after
    reconnecting, also after a reload.
15. Crossing a landmark on both phones at once grants it once and posts it once.
16. Backgrounding pauses a solo run and it never resumes by itself; in live no pause sheet is left open.
17. Toggle to dive works in every mode; keyboard works; two fingers do not double-trigger.
18. No horizontal scroll at 360 px; both themes; calm effects on and off; screenshots reviewed.
19. `node scripts/check.mjs arcade-hold-paws` and `node scripts/play.mjs arcade-hold-paws` pass. The play scenario
    covers 6, 7 and 10, using a dev-only `?seed=` and an exposed autopilot (`helperHold`) in dev builds.
20. No copy uses the avoided words, and glints are never called pearls.

---

## 11. Build notes

### 11.1 Manifest

```ts
defineFeature({
  id: 'arcade-hold-paws', title: 'Hold Paws', icon: '🦦', tagline: 'One button, two otters, one river',
  shelf: 'arcade', models: ['coop', 'async-turns', 'realtime'], minutes: [1, 5],
  needsPartner: false, soloPlay: 'full', offlineSolo: true,
  tags: ['arcade', 'swim', 'co-op', 'quick'],
  description: 'Hold to dive, let go to leap. Swim a river alone, with a recording of your partner, or side by side, and stay close enough to hold paws.',
  quickActions: [
    { id: 'echo', label: 'Echo Swim', icon: '🦦', link: '/f/arcade-hold-paws?mode=echo' },
    { id: 'drift', label: 'Drift', icon: '🌊', link: '/f/arcade-hold-paws?mode=drift' },
  ],
  load: () => import('./App'),
});
```

Bind field names to `docs/PLATFORM.md` where they differ. Until the live tier ships, leave `'realtime'` out.
The kit catalog already lists the game with par 100 → 1500; keep it unless playtests say otherwise.

### 11.2 Files (about 2400 lines)

| File | Contents | Lines |
|---|---|---|
| `App.tsx` | Routes `/`, `/live`, `/river`; `useArcadeLaunch`; mode switch | 170 |
| `logic/course.ts`, `swim.ts`, `helper.ts`, `ledger.ts` | Section 4 code | 330 |
| `logic/log.ts` | Header codes, recorder, replayer (the kit's codec) | 90 |
| `logic/rows.ts` | Live row packing, ack window, settle queue, lag control (pure) | 170 |
| `logic/*.test.ts` | Section 11.4 | 420 |
| `useSwim.ts` | Fixed-step driver for solo, race, echo, practice | 190 |
| `useLiveSwim.ts` (next) | Session, channel, clock, drop conversion | 230 |
| `SwimCanvas.tsx`, `draw.ts` | View, obstacles, line, effects | 420 |
| `Lobby.tsx`, `SwimResults.tsx`, `River.tsx` | Screens | 280 |
| `settle.ts`, `content.ts` | Section 5.4, 7; copy and landmarks | 200 |
| `e2e.play.mjs`, `README.md`, `feature.ts` | | 150 |

### 11.3 Pinned vectors

- **Course, seed 20260214**, gates 0–9 as `[kind, x, line]`: `[arch,600,136] [arch,842,110] [arch,1072,110]
  [log,1327,110] [arch,1585,107] [arch,1843,126] [rock,2110,126] [rock,2365,126] [arch,2909,151]
  [arch,3167,206]`.
- **Glints, same seed**, first five as `[x, y, i]`: `[1157,110,2] [1199,110,2] [1242,110,2] [1400,109,3]
  [1437,108,3]`.
- **Swimmer, seed 1, pace 1, pad 0**, held while `stepBefore % 40 < 18`, as `step: x, y, vy`:
  `1: 683, 38464, 64` · `18: 12302, 49344, 1152` · `40: 27380, 58496, −256` · `60: 41130, 66432, 768` ·
  `120: 82620, 67968, −768`.
- **Helper, seed 20260214, pad 24, 3600 steps**, as `pace: x, y, vy, glints, hits`: `0: 2552400, 24576, 0, 27, 0` ·
  `1: 3105000, 30336, 1152, 30, 0` · `2: 3497400, 47616, 0, 32, 0`.
- **Ledger, live, x grows by 2732 per beat**, heights in units:
  1. 94 beats at 100 and 150: `ripples 1, bonus 10, chain 256808`.
  2. One beat, otter 0 hits: `grip 2, until [130, 0], chain 0, end null`.
  3. 34 beats at 100 and 400: beat 129, still held.
  4. 8 beats at 100 and 300: beat 137, `held false, breaks 1`.
  5. 8 beats at 100 and 150: `held true, chain 2732`.
  6. One beat, otter 0 takes 3 glints: `bonus 22`.
  7. 8 beats at 0 and 300, then one beat where otter 1 hits: `end 'apart', by 1`, beat 155, 165 m.

### 11.4 Pure logic that needs tests

1. All vectors above. Property: gates are at least 215 units apart; every `line` is inside the river.
2. **Reachability:** breadth-first search over (y, vy) buckets of 8 units and 160 sub-units, trying hold and
   release for 8 steps at a time. Pace and pad pairs: (0,16), (1,0), (2,−8), (0,0), (2,16), (0,24). Prune states by
   bucket. A full run takes minutes, so keep 3 seeds in the unit test and 30 behind an environment flag.
3. **Replay:** random inputs over 5000 steps, record, encode, decode, replay, compare every step.
4. **Ledger:** each rule of 4.7 as its own case, both index orders, simultaneous hits, no grips left, grip
   recovery at the third ripple and its cap.
5. **Lockstep:** two simulated phones with delay of 4 to 16 steps, 8 % loss and reordering; ledgers deep-equal.
6. **Drop conversion** for member index 0 and 1; **lag control** never steps backwards and never leaps.
7. **Settle:** both phones, conflict, offline queue, crash between batch and rewards.

### 11.5 What was checked while writing this

A throwaway prototype of section 4 ran these numbers. The search in 11.4.2 found a path on all 30 seeds × 6 pairs
to 1600 m. Two simulated phones ended with identical ledgers on 60 of 60 seeds, at most 7 beats unsettled. The table
shows medians over 150 seeds for scripted "players" with reaction delay and aiming error (co-op columns at
rolling). They are only a rough guide: **no
person has played it yet**, so expect to tune by hand (and before release, since tuning changes the vectors).

| Scripted player | Drift calm / rolling / choppy (score) | Live, both alike (together m) | With helper (together m) |
|---|---|---|---|
| Beginner | 133 / 84 / 88 | 146 | 621 |
| Regular | 363 / 214 / 158 | 456 | 1561 |
| Skilled | 1821 / 629 / 379 | 1747 | 4670 |

Playtest questions: are the first 60 m long enough to learn the dive; does a beginner reach 100 m within five
tries on calm; does the hold break feel like a choice and not an accident. First knobs: arch opening (196) and
`BREAK`.

### 11.6 Order and risks

Order: logic and tests → Drift in the shell → results and `submitRun` → log and echoes → Echo Swim → settle, river →
Race → Practice → polish → live.

| Risk | Mitigation |
|---|---|
| Phones disagree on physics | Integers only, vectors, `rng` from core only; never put view math in `logic/` |
| The first runs are too short | Practice on first launch (until `practiced`), hint, calm suggested after three runs under 60 m |
| Live feels detached | Own otter never waits; partner drawn back in time at the right river spot; line hides small errors |
| Live engine details differ from this text | `docs/api/live.md` and `useLiveSession.ts` win on API; the ledger rules here win on game rules |
| Reward farming with idle swims | `coop.win` and echo outcomes once per day; helper pays none |

### 11.7 Later (not v1)

- **River relay:** each week, one shared map filled by both partners' linked meters, with a picture revealed.
- **Same phone:** two thumb zones, left and right half, same ledger with `live: true` and no network.
- **Seasonal river skins:** palette and prop swaps only; never a change to shapes or rules.
- Share a favorite swim as a replay card; duet echoes that replay both otters of a past swim.

---

## Changes

- Section 7: each phone claims `coop.win` for itself, from `.swims` as well as after settling; reward, outcome, feed
  and notification keys carry the game id; the echo note has `feature` and a full in-app `link`.
- 4.9, 5.2, 11.2: the kit's input codec and ghosts exist, so there is no local copy and no `KIT_CAPS` check.
- The vectors in 11.3 were re-run from the listings here against the repository's `rng`; all match.
