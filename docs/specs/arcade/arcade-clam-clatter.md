# Clam Clatter (`arcade-clam-clatter`)

Kind: feature · Size: M (upper edge) · Priority 2 · Depends on: `arcade-kit`, `arcade-board-kit`
Lives in `src/features/arcade-clam-clatter/`
Binding references: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/arcade/_overview.md`, `arcade-kit.md`,
`arcade-board-kit.md`.

Catalog entry this spec matches (owned by `arcade-kit`): genre label "breaker", icon 🐚, models `solo`,
`async-turns`, `async-duel`; variant `launch15` (points, higher is better, daily yes, duel yes, no ghost).
Section 11.4 lists two small catalog changes to request. Nothing here is blocked by them.

---

## 1. Summary and fantasy

A wall of clams is creeping down the beach, one row at a time, and every one of them is firmly shut. Your otter
crouches at the waterline with a shell cup full of pearls. Drag to aim, let go, and the whole stream clatters
away: off the rocks, off the lids, round a swirl of current, *tk-tk-tk-tk* up the scale until a clam gives in,
yawns open and floats off. Then the wall shuffles one row closer.

For two, there is one **Shared Wall**. You take one launch, then your partner takes one, for as many days as the
wall holds. Where your first pearl lands is where their otter has to stand, so every launch is also a small gift
or a small prank. You see each other's shots replayed, you can leave a chalk line saying "try this", and the
number at the end belongs to both of you.

**The first thirty seconds.** The lobby opens on both otters under a small wall of dozing clams. One tap on
Shared Wall, one drag, one release: six pearls rattle through three rows, the pitch climbs with every hit, two or
three clams pop, a bubble joins your cup, and the strip says "Over to Jo. You've left them on the left bank."

**After a month.** The joint record is a real number to push (section 11.3 gives typical depths). A shared
windowsill slowly fills with odd little finds. The daily and challenges give the same seeded wall to compare.
And both partners have learned the good trick: slip the stream behind the wall and let it rattle.

---

## 2. Modes and two-player model

| Mode id | Title | Model | Scored as | What it is |
|---|---|---|---|---|
| `wall` | Shared Wall | co-op, async alternating turns | joint record: rows held | One persistent wall for the couple. Partners alternate single launches. |
| `launch15` | Fifteen Launches | solo; async same-seed duel; Daily Dip | points | Fifteen launches at one seeded wall. |
| `endless` | Endless | solo | rows held | Launch until a clam reaches the bottom row. |

**What each partner does on the Shared Wall.**

| Moment | The partner whose turn it is (A) | The other partner (B) |
|---|---|---|
| Turn starts | Sees B's last launch replayed once, then the wall as it now stands, B's chalk line if there is one, and an aim line that follows A's finger | Sees the same wall with "A's launch"; can leave one chalk line, or go and play something else |
| A releases | The launch is worked out in full and committed with compare-and-set *before* the pearls fly; then A watches it | With the wall open: within about a second B watches the same launch. Otherwise: one "your launch" inbox item |
| Pearls land | The wall advances one row; the strip says where A has left B standing | It is B's turn |
| A clam reaches the bottom row | Both see the wall come ashore, the rows held and who opened how many; either can start the next wall | Same |

**Why both phones agree.** A launch is one integer (the aim). The simulation is fixed-step and uses only
`+ − × ÷`, `sqrt`, `floor` and `round`, so the same wall, launch position, pearl count and aim give the same
result on every phone. The document also stores the resulting wall, and the stored wall always wins. The replay
is theatre and can never corrupt the game.

**Partner away or offline.**

- Take your launch and leave. The wall waits as long as it likes. No nudge button, no expiry, no "waiting" copy.
- Off turn, the Shared Wall screen offers "Play Fifteen Launches", "Play Endless" and the chalk line.
- **Cover for me.** A switch that counts only when *both* partners turned it on
  (`useMutualOptIn('arcade-clam-clatter.cover')`). If it has been the partner's turn for a full day (24 h), I may
  take one launch for them. It is the only way to take two launches in a row. Rules in 4.8.
- Endless and free Fifteen Launches work offline. Shared Wall launches need the server; when offline the otter
  lowers the cup, nothing is spent, and the screen says so.
- Not paired yet: solo modes work; the Shared Wall card and the challenge button show `PartnerGate`.

**Same-seed duels.** Challenges (blind or chase) and the Daily Dip use `launch15` through `arcade-kit`. Both
partners get the same rows in the same order. Sealing, reveal, drift and rewards belong to the kit.

**Both online at once.** There is no separate live mode in v1. The wall document arrives in about a second, so
turns flow quickly and each phone shows the other's launch as it happens.

---

## 3. Screens and flows

| Path | Screen |
|---|---|
| `/` | Lobby |
| `/play/launch15`, `/play/endless` | Solo play (free, daily or challenge) |
| `/wall` | Shared Wall |
| `/sill` | The Windowsill (finds) and the list of past walls |

Deep links arrive at `/` and are read only through `useArcadeLaunch('arcade-clam-clatter', RULES_VERSION)`:
`daily` or `challenge` in state `play` starts that `launch15` run; any other daily or challenge state renders
`<LaunchNotice>`; `mode` = `wall | launch15 | endless` and `match` = anything (there is only one wall) go to the
matching route with `replace: true`.

### 3.1 Lobby (`/`)

`<ArcadeLobby gameId modes hero extras howTo describeComfort />`. The kit renders today's dip, open challenges,
bests, rivalry, comfort and how-to-play.

- **Hero:** a 120 px canvas strip: two rows of dozing clams, both otters (`drawArcadeOtter`, pose `aim`) below. If
  a Shared Wall is running, the strip shows its lowest two occupied rows. Static, drawn once.
- **Mode cards, in order:**
  1. *Shared Wall* (`async-turns`): "One wall, two otters, a launch each." Badge: "Start one", "Your launch",
     "Jo's launch", "Cover one?" (4.8) or "Ashore at row 34" (ended, not yet opened by me).
  2. *Fifteen Launches* (`async-duel`, `variantId: 'launch15'`, `needsPartner: false`): "Fifteen goes at one wall.
     Same wall for both of you." Badge "Resume 7/15" when a free run is saved.
  3. *Endless* (`solo`): "Hold the beach as long as you can." Badge "Resume, row 12" or "Best: 31 rows".
- **Extras:** one row "Windowsill · 7 of 24 finds · deepest wall 34 rows", opening `/sill`. Hidden until the first
  Shared Wall exists.
- **Comfort lines** (`describeComfort`):
  - calm: "Aim line shows two bounces" · "Start with 9 pearls instead of 6"
  - rolling: "Aim line shows one bounce" · "Start with 6 pearls"
  - choppy: "Short aim line, no bounces" · "Clams toughen faster in Endless and on the Shared Wall" · "Dips and
    challenges always use the standard wall"
- **States:** cached data at once, no spinners. Unpaired: gate on the Shared Wall card only.

### 3.2 The playfield (all modes)

One `GameCanvas`, logical size **360 × 540**, `fit="contain"`, inside `ArcadeShell`.

| Region (logical units) | Contents |
|---|---|
| x 12–348, y 8–440 | The field: 7 columns × 9 rows of 48-unit cells. Rows 0–7 hold clams. Row 8 is the shallows: always clear during play, with a rope line along its top edge |
| y 440–540 | The sand strip: launcher otter centred on the launch position, pearl count beside the cup ("× 8"), and the overlaid DOM controls |

Simulation coordinates are field-local: x 0–336, y 0–432, y grows downward. Draw at `(12 + x, 8 + y)`. At 360 × 640
the HUD (48) and a challenge banner (32) leave 560 px, so the canvas runs at scale 1.

**Aiming.** The mode is chosen at pointer-down and does not change during the drag.

- **Point** (finger goes down in the field): the line runs from the launch position toward the finger, computed
  with `aimFromPoint` (4.3). Dropping the finger below the launch line holds fire.
- **Dial** (finger goes down in the sand strip): the line starts at my last aim (straight up at first) and turns
  with horizontal movement: `aim = clamp(aimAtDown + round(4 * dx), -839, 839)`, `dx` in logical units. That is
  about half a degree per unit and never needs a stretch or a covered line.
- **Release launches.** A total movement under 6 units never launches. While a finger is down, a "Hold fire" zone
  (72 × 44, bottom-left of the strip) appears; releasing there launches nothing. `pointercancel` launches nothing.
- **Button mode** (setting "Launch with a button"): release leaves the line in place. Below the canvas: "◀", a
  `Slider` labelled "Aim", "▶" (4 aim steps a tap, repeating every 80 ms while held) and a primary "Launch".
  Keyboard: left and right nudge, Enter launches, in every mode.

**The aim line** is a dotted path of the *first* pearl, produced by the real simulation, so it never lies. Dots
every 12 units, a ring at each bounce, currents included. Its length follows the viewer's own comfort level in
every mode:

| Level | Ends at the earliest of |
|---|---|
| calm | 48 units after the 2nd bounce · the 3rd bounce · 900 units |
| rolling | 96 units after the 1st bounce · the 2nd bounce · 600 units |
| choppy | the 1st bounce · 160 units |

A bounce is any contact: side wall, ceiling or clam.

**Phases:** `aim → windup → flying → advance → aim`, or `→ ended`. Input is ignored outside `aim`.

- **windup** (at least 220 ms, otter pose `aim` with a small crouch): the outcome is computed and committed (5.2).
  On failure the phase returns to `aim` with the same line, and nothing is spent.
- **flying:** the simulation plays at 60 steps a second. After 3 s (180 steps) a "Faster ▸▸" button (44 px, bottom
  right of the strip) runs 3 steps per update until the pearls are down. "Always speed up" applies it from step 60.
- **advance** (320 ms): rows slide down one cell, the new row drops in, the otter waddles to the new position.
- **Toes in the water.** Any clam standing in row 7 in phase `aim` will come ashore if it survives this launch. It
  wobbles, gets a "!" pip, and the rope line turns `warn`. The end is therefore never a surprise.

**HUD** (`<Hud>`). Fifteen Launches: score, best, objective "7 / 15". Endless: rows
(`spec: { unit: 'rows', better: 'higher' }`) and best. Shared Wall: 3.4. No timer anywhere.

### 3.3 Solo play (`/play/:variant`)

Inside `<ArcadeShell gameId hud paused onPausedChange onQuit howTo settings context>`.

- Entering a free variant with a saved run resumes it. The pause sheet offers "Start over" (free runs only, with a
  confirm once a launch has been made).
- **End of a Fifteen Launches run:** after the 15th launch lands (no further advance), or earlier if a clam comes
  ashore. Call `submitRun` and show `<ResultsScreen result outcome onRetry onExit canChallenge extra>` in the same
  frame. `extra` lists clams opened, best clatter, bubbles caught and pearls at the end.
- **End of an Endless run:** the shore moment (section 8, tap to skip), then results as in 4.10.
- "Dip again" starts a fresh free run in place within 300 ms.
- A sealed run (daily or challenge) has no "Start over". Leaving keeps it, and reopening the link resumes it.
- **States:** a saved run from another `rulesVersion` is discarded with the toast "Fresh wall after an update."
  Loading is a field-shaped `Skeleton`. Offline changes nothing except a line in sealed contexts: "We'll send your
  score when you're back."

### 3.4 Shared Wall (`/wall`)

`ArcadeShell` with its `hud` slot showing: both avatars with presence dots, a turn pill ("Your launch" / "Jo's
launch"), "Row 23", and "Best 34". A one-line caption strip sits above the field.

- **No wall yet:** `EmptyState`, "One wall, held by both of you, a launch each." Button "Start a Shared Wall". The
  partner who taps it launches first.
- **My turn.** If the latest launch is my partner's and I have not seen it, it replays once from the stored
  "before" wall ("Jo's launch · Skip"; Faster is available at once). Then the wall advances, the caption sums it up
  ("Jo opened 4 and caught a bubble.") and I can aim. The partner's chalk line, if valid, shows as a dashed line in
  their member colour with their initial and an "Idea from Jo" chip that hides or shows it.
- **Partner's turn.** The wall, their pill, and three actions: "Leave a chalk line", "Play Fifteen Launches",
  "Play Endless". Chalk mode uses the same aiming; the confirm button reads "Leave this line". A new line replaces
  my old one.
- **Cover available** (4.8): a quiet card, "Cover is on for you both. Take one for Jo?", button "Take one".
- **Ashore:** "The wall came ashore at row 34." Then: "Jo opened 61 · You opened 58", best clatter with who made
  it, any new record, finds from this wall, "Build another", and "Windowsill". No line says whose launch was last.
- **Offline:** cached wall and caption "The Shared Wall needs a connection to pass the turn. Solo walls work
  anywhere."
- **Conflict** (`ConflictError`): re-read; caption "The wall changed while you were aiming. Have another look."
- **Rules mismatch.** Wall older than this build: "This wall was built before an update", button "Bring it ashore
  as it stands". Wall newer: "Jo's app is a little newer. Refresh to keep playing", button Refresh. No launches in
  either case.
- **Pause sheet rows:** "Cover for me" (`Switch`; helper "Works once you both switch it on. After a full day,
  either of you may take one launch for the other."), "Launch with a button", "Always speed up", "Bring this wall
  ashore now" (either partner, confirm with the rows held).

### 3.5 The Windowsill (`/sill`)

`Screen` titled "The Windowsill". Top: a 4-column grid of 24 spots; earned finds show an emoji tile and a name,
unearned ones an empty ring. Tapping a find opens a small `Sheet` with its line. Below, "Walls we've held", newest
first, at most 30 rows: "Wall 7 · 34 rows · best clatter 9". Empty state: "Nothing on the sill yet. Every ten rows
you hold together, something washes up."

---

## 4. Rules and mechanics

Everything in this section is pure, takes seeds and times as arguments, and is unit-tested. `RULES_VERSION = 1`;
bump it for any change to the simulation, the generator or scoring.

### 4.1 The field

- 7 columns × 9 rows, 63 cells, `index = row * 7 + col`, row 0 at the top.
- Each cell has a **kind** (0–4) and **hits** (0–250; non-zero only for clams).

| Kind | Name | Effect on a pearl |
|---|---|---|
| 0 | empty | none |
| 1 | clam | solid; bounces the pearl and loses 1 hit; at 0 it opens and the cell is empty at once |
| 2 | bubble | not solid; the first pearl whose centre comes within 21 units of the cell centre collects it |
| 3 | left current `↺` | not solid; turns the pearl 30° counter-clockwise, once per visit |
| 4 | right current `↻` | not solid; turns the pearl 30° clockwise, once per visit |

- Clams fill their whole 48-unit cell for collisions, so pearls cannot snag on a seam. They are *drawn* 2 units
  smaller on each side.
- Currents are never used up. Turns are relative to the pearl's own heading.

### 4.2 Constants (`logic/constants.ts`)

```ts
export const COLS = 7, ROWS = 9, CELL = 48;
export const FIELD_W = 336;                 // 7 * 48
export const PEARL_R = 7;
export const LAUNCH_Y = 425;                // 9 * 48 - PEARL_R: pearls start and land here
export const SPEED = 10;                    // units per step, constant
export const RELEASE_GAP = 4;               // steps between two pearls of a stream
export const MAX_CONTACTS = 4;              // per pearl per step; leftover distance is dropped
export const MAX_STEPS = 2400;              // 40 s safety cap
export const AIM_MAX = 839;                 // 80 degrees either side of straight up
export const MIN_DY = 0.17364817766693033;  // sin 10 degrees
export const MAX_DX = 0.984807753012208;    // cos 10 degrees
export const TURN_COS = 0.8660254037844386, TURN_SIN = 0.5;   // 30 degrees
export const PEARLS_START = 6, PEARLS_CALM_EXTRA = 3, PEARLS_MAX = 60;
export const LAUNCH_X_START = 168, LAUNCH_X_MIN = 12, LAUNCH_X_MAX = 324;
export const HITS_MAX = 250, START_ROWS = 3;
```

### 4.3 Aim

An aim is an integer `a` in `-839 .. 839`; negative is left, 0 is straight up. With `t = a / 1000` the starting
direction is `(2t / (1 + t²), -(1 - t²) / (1 + t²))`, a unit vector without trigonometry.
Check: `a = 500` gives `(0.8, -0.6)`.

`aimFromPoint(dx, up)`, with `dx` = finger x minus launch x and `up` = launch y minus finger y: if `up <= 8` or
the finger is under 28 units from the launch position, return `null` (hold fire). Otherwise
`round(1000 * dx / (up + sqrt(dx² + up²)))`, clamped. This runs only on the aiming phone; only the integer is shared.

### 4.4 The launch simulation (`logic/sim.ts`)

This is reference code, not a sketch. The vectors in 4.11 were produced by it. The builder may restructure it, but
the order of operations must not change.

```ts
// logic/sim.ts
export interface WallCells { kinds: Uint8Array; hits: Uint8Array }          // 63 each
export interface Pearl { x: number; y: number; dx: number; dy: number; live: boolean; tile: number }
export type SimEvent =
  | { t: 'hit'; cell: number; left: number; x: number; y: number }
  | { t: 'open'; cell: number; nth: number }                                // nth clam of this launch, from 0
  | { t: 'bubble'; cell: number } | { t: 'turn'; cell: number }
  | { t: 'edge'; x: number; y: number } | { t: 'land'; x: number; first: boolean };

const EPS = 1e-6;
const C = { t: 0, cell: -2, nx: 0, ny: 0 };      // contact scratch: cell -2 = none, -1 = field edge

export function dirOf(aim: number): [number, number] {
  const t = aim / 1000, q = 1 + t * t;
  return [(2 * t) / q, -(1 - t * t) / q];
}

/** Earliest contact of a pearl travelling s units. Later candidates win only when strictly earlier. */
export function contact(kinds: Uint8Array, x: number, y: number, dx: number, dy: number, s: number): typeof C {
  let best = s, cell = -2, nx = 0, ny = 0;
  if (dx < 0) { const t = (PEARL_R - x) / dx; if (t < best) { best = t < 0 ? 0 : t; cell = -1; nx = 1; ny = 0; } }
  if (dx > 0) { const t = (FIELD_W - PEARL_R - x) / dx; if (t < best) { best = t < 0 ? 0 : t; cell = -1; nx = -1; ny = 0; } }
  if (dy < 0) { const t = (PEARL_R - y) / dy; if (t < best) { best = t < 0 ? 0 : t; cell = -1; nx = 0; ny = 1; } }
  const ex = x + dx * s, ey = y + dy * s;
  const c0 = Math.max(0, Math.floor((Math.min(x, ex) - PEARL_R) / CELL));
  const c1 = Math.min(COLS - 1, Math.floor((Math.max(x, ex) + PEARL_R) / CELL));
  const r0 = Math.max(0, Math.floor((Math.min(y, ey) - PEARL_R) / CELL));
  const r1 = Math.min(ROWS - 1, Math.floor((Math.max(y, ey) + PEARL_R) / CELL));
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const i = r * COLS + c;
    if (kinds[i] !== 1) continue;
    const L = c * CELL, T = r * CELL, Rt = L + CELL, B = T + CELL;
    if (dx !== 0) {                                             // left or right face
      const t = ((dx > 0 ? L - PEARL_R : Rt + PEARL_R) - x) / dx;
      if (t >= -EPS && t < best) {
        const yy = y + dy * t;
        if (yy >= T && yy <= B) { best = t < 0 ? 0 : t; cell = i; nx = dx > 0 ? -1 : 1; ny = 0; }
      }
    }
    if (dy !== 0) {                                             // top or bottom face
      const t = ((dy > 0 ? T - PEARL_R : B + PEARL_R) - y) / dy;
      if (t >= -EPS && t < best) {
        const xx = x + dx * t;
        if (xx >= L && xx <= Rt) { best = t < 0 ? 0 : t; cell = i; nx = 0; ny = dy > 0 ? -1 : 1; }
      }
    }
    for (let k = 0; k < 4; k++) {                               // corners: TL, TR, BL, BR
      const qx = k & 1 ? Rt : L, qy = k & 2 ? B : T;
      const mx = x - qx, my = y - qy, b = mx * dx + my * dy;
      if (b >= 0) continue;
      const disc = b * b - (mx * mx + my * my - PEARL_R * PEARL_R);
      if (disc < 0) continue;
      const t = -b - Math.sqrt(disc);
      if (t < -EPS || t >= best) continue;
      const xx = x + dx * t, yy = y + dy * t;
      if ((xx >= L && xx <= Rt) || (yy >= T && yy <= B)) continue;   // a face owns this point
      best = t < 0 ? 0 : t; cell = i; nx = (xx - qx) / PEARL_R; ny = (yy - qy) / PEARL_R;
    }
  }
  C.t = best; C.cell = cell; C.nx = nx; C.ny = ny;
  return C;
}

/** Back to unit length, and never closer than 10 degrees to horizontal. */
function settle(p: Pearl): void {
  const l = Math.sqrt(p.dx * p.dx + p.dy * p.dy);
  p.dx /= l; p.dy /= l;
  if (p.dy < MIN_DY && p.dy > -MIN_DY) {
    p.dy = p.dy < 0 ? -MIN_DY : MIN_DY;
    p.dx = p.dx < 0 ? -MAX_DX : MAX_DX;
  }
}

export interface LaunchSim {
  readonly kinds: Uint8Array; readonly hits: Uint8Array; readonly pearls: Pearl[];
  steps: number; landed: number; nextX: number | null;
  hitCount: number; opened: number[]; bubbles: number;          // opened: cells in opening order
  done(): boolean;
  step(emit?: (e: SimEvent) => void): void;
}

export function createLaunch(wall: WallCells, launchX: number, aim: number, count: number): LaunchSim {
  const kinds = Uint8Array.from(wall.kinds), hits = Uint8Array.from(wall.hits);
  const [dx0, dy0] = dirOf(aim);
  const sim: LaunchSim = {
    kinds, hits, pearls: [], steps: 0, landed: 0, nextX: null, hitCount: 0, opened: [], bubbles: 0,
    done: () => sim.landed >= count || sim.steps >= MAX_STEPS,
    step(emit) {
      if (sim.done()) return;
      if (sim.steps % RELEASE_GAP === 0 && sim.pearls.length < count)
        sim.pearls.push({ x: launchX, y: LAUNCH_Y, dx: dx0, dy: dy0, live: true, tile: -1 });
      for (const p of sim.pearls) {                             // release order, always
        if (!p.live) continue;
        let left = SPEED, n = 0;
        while (left > 0 && n < MAX_CONTACTS) {
          const h = contact(kinds, p.x, p.y, p.dx, p.dy, left);
          p.x += p.dx * h.t; p.y += p.dy * h.t; left -= h.t;
          if (h.cell === -2) break;
          n++;
          if (h.cell >= 0) {
            hits[h.cell]!--; sim.hitCount++;
            emit?.({ t: 'hit', cell: h.cell, left: hits[h.cell]!, x: p.x, y: p.y });
            if (hits[h.cell] === 0) {
              kinds[h.cell] = 0; sim.opened.push(h.cell);
              emit?.({ t: 'open', cell: h.cell, nth: sim.opened.length - 1 });
            }
          } else emit?.({ t: 'edge', x: p.x, y: p.y });
          const k = 2 * (p.dx * h.nx + p.dy * h.ny);
          p.dx -= k * h.nx; p.dy -= k * h.ny;
          settle(p);
        }
        if (p.dy > 0 && p.y >= LAUNCH_Y) {                      // landed
          p.live = false; sim.landed++;
          const first = sim.nextX === null;
          if (first) sim.nextX = Math.min(LAUNCH_X_MAX, Math.max(LAUNCH_X_MIN, Math.round(p.x)));
          emit?.({ t: 'land', x: p.x, first });
          continue;
        }
        const c = Math.min(COLS - 1, Math.max(0, Math.floor(p.x / CELL)));
        const r = Math.min(ROWS - 1, Math.max(0, Math.floor(p.y / CELL)));
        const i = r * COLS + c;
        if (kinds[i] === 2) {
          const ax = p.x - (c * CELL + 24), ay = p.y - (r * CELL + 24);
          if (ax * ax + ay * ay <= 441) { kinds[i] = 0; sim.bubbles++; emit?.({ t: 'bubble', cell: i }); }
        }
        if (kinds[i] === 3 || kinds[i] === 4) {
          if (p.tile !== i) {
            p.tile = i;
            const s = kinds[i] === 4 ? TURN_SIN : -TURN_SIN;
            const dx = p.dx * TURN_COS - p.dy * s, dy = p.dx * s + p.dy * TURN_COS;
            p.dx = dx; p.dy = dy;
            settle(p);
            emit?.({ t: 'turn', cell: i });
          }
        } else p.tile = -1;
      }
      sim.steps++;
    },
  };
  return sim;
}
```

What the code guarantees, in words:

- Constant speed; at most 4 contacts per pearl per step; pearls never touch each other.
- The next launch position is where the **first pearl to land** touches down, rounded and clamped to 12–324. If the
  cap is reached and nothing has landed, the launch position stays put.
- At `MAX_STEPS` the pearls still in flight wash home (drawn falling over 200 ms). All they did still counts.
- `runLaunch(...)` steps the simulation to the end with no `emit`. The animation, the replay and the aim line use
  the same `createLaunch`. The aim line runs it with one pearl on the current wall.

### 4.5 The wall generator (`logic/rows.ts`)

Row `n` (1-based) is a pure function of `(seed, n, ramp)`. A wall document stores only the seed and the last row
number. `ramp` is `'standard'` or `'choppy'`. Rows are grouped in **tides** of ten: `tide = floor((n - 1) / 10)`,
`i = (n - 1) % 10`.

```ts
const COUNTS = [[2,3,3,3,3,3,3,4,4,4], [3,3,3,3,4,4,4,4,4,5], [3,3,4,4,4,4,4,5,5,5]];   // clams per row; last repeats
const BUBBLES = [9, 8, 7];                                                                // rows of ten with a bubble

export function baseHits(n: number, ramp: Ramp): number {
  return ramp === 'choppy' ? Math.floor((800 + 450 * n + 5 * n * n) / 400)
                           : Math.floor((200 + 90 * n + n * n) / 100);
}
export function makeRow(seed: number, n: number, ramp: Ramp): { kinds: Uint8Array; hits: Uint8Array } {
  const tide = Math.floor((n - 1) / 10), i = (n - 1) % 10, root = rng(seed);
  const count = root.fork('tide-' + tide).shuffle(COUNTS[Math.min(tide, 2)]!)[i]!;
  const r = root.fork('row-' + n);
  const cols = r.shuffle([0, 1, 2, 3, 4, 5, 6]);
  const kinds = new Uint8Array(7), hits = new Uint8Array(7), base = baseHits(n, ramp);
  for (let k = 0; k < count; k++) {
    kinds[cols[k]!] = 1;
    hits[cols[k]!] = Math.max(1, Math.min(HITS_MAX, base + r.int(-1, 1)));
  }
  const old = r.int(1, 100) <= (n < 8 ? 0 : Math.min(30, 10 + n));
  if (old) hits[cols[0]!] = Math.min(HITS_MAX, base * 2);                 // an "old clam"
  if (root.fork('bub-' + tide).shuffle([0,1,2,3,4,5,6,7,8,9])[i]! < BUBBLES[Math.min(tide, 2)]!) kinds[cols[count]!] = 2;
  const current = r.int(1, 100) <= 30, side = r.int(0, 1);                // always draw both numbers
  if (n >= 6 && current) kinds[cols[count + 1]!] = side === 1 ? 4 : 3;
  return { kinds, hits };
}
```

Why it is fair: clam counts and bubbles come from shuffled tens, so there are no droughts; no row has more than 5
clams, so every row has at least two cells a pearl can pass; the first currents appear at row 6 and the first old
clams at row 8.

Base hits, standard / choppy: row 1: 2/3 · 5: 6/7 · 10: 12/14 · 20: 24/29 · 30: 38/47 · 40: 54/67 · 50: 72/89.

### 4.6 Wall advance and the end rule

- **Start:** advance three times from an empty field with rows 1, 2 and 3. Row 1 then sits in field row 2. The
  launch position is 168; pearls 6, or 9 with calm.
- **After every launch** (except the 15th of `launch15`), in this order: `pearls = min(60, pearls + bubbles)`; every
  cell moves down one row; row `rowNo + 1` arrives in field row 0; bubbles and currents that reach row 8 drift off.
- **End rule:** if any clam is now in row 8 the wall has **come ashore** and the run is over. Otherwise
  `rows += 1`. "Rows held" is that counter.
- So a row that arrives during play gets exactly **8 launches** before it can come ashore. The three starting rows sit
  lower: row 1 gets 6, row 2 gets 7 and row 3 gets 8.
- `launch15` ends as `complete` right after its 15th launch, without an advance.
- An empty field is not an end. The next row simply arrives.

### 4.7 Scoring (`launch15` only)

| Part | Points |
|---|---|
| Each hit | 1 |
| Each clam opened in field row `r` | `10 × (8 − r)`: 80 at the very top, 10 in row 7 |
| **Clatter**: the `k`-th clam opened in one launch, `k` from 0 | `+10 × min(k, 8)` |
| **Clean sweep**: no clam left on the field after a launch | `+150` |
| **All fifteen**: the 15th launch completes | `+200` |

"The farther the clam, the better the pearl" is the strategy: getting behind the wall pays. Unused bubbles,
currents and pearls pay nothing. A run that comes ashore early keeps its score. **Clatter** is also the name of the
count itself (clams opened in one launch) and is tracked in every mode.

### 4.8 Shared Wall turns

- Seat 0 is the partner who started the wall and launches first. `turn` is a seat. After a normal launch,
  `turn = other seat` and `turnSince = now()`.
- A launch is legal only if the wall is `playing`, `doc.rulesVersion === RULES_VERSION`, and `turn` is my seat **or**
  `canCover` is true.
- `canCover = turn !== mySeat && coverActive && now - turnSince >= 86_400_000`, where `coverActive` is `active`
  from the mutual opt-in.
- After a cover launch the turn **stays** with the partner and `turnSince = now()`. So I get at most one cover per
  full day of theirs, and they still have their own launch when they return.
- Either partner may switch cover off at any time; it applies at once. A cover launch already committed stands.
- The app never shows how long a turn has been open. The card simply appears.
- **Comfort is fixed at creation**, the calmer of the two: 9 starting pearls if either is on calm, the choppy ramp
  only if both are on choppy, otherwise standard with 6. The aim line still follows each viewer's own level.
- **Finds.** When a launch brings `rows` to a multiple of ten, the couple earns one find (section 6.2), until all 24
  are on the sill. Find number `k` (from 0) is `rng(seedFrom('clam-finds', spaceId)).shuffle(FINDS)[k]`, so both
  phones show the same order.
- **High-tide marks.** The first time ever that a couple's wall reaches 10, 20, 30, 40, 50, 60, 80 or 100 rows is a
  milestone (section 7).

### 4.9 Chalk lines

One per member. It stores `{ wallNo, moveNo, aim }` and is valid only while both numbers equal the wall's, so any
launch wipes it. It is drawn with the rolling length on both phones. It never notifies and is never scored.

### 4.10 Comfort in solo, and Endless results

- `launch15` always uses the standard ramp. Calm's extra pearls and aim line do apply, in dailies and challenges
  too: the comfort level is the open, visible handicap the kit describes, and it changes nothing the seed generates.
- Endless uses the choppy ramp on choppy. A run keeps the level it started with, except the aim line.
- **Endless results.** If the installed catalog has an `endless` variant, submit it with `submitRun` and show
  `ResultsScreen`. If not, show the module's own `ShoreCard` (rows, best, clams, best clatter, "Dip again", "Back"),
  keep the best in `useMySetting('arcade-clam-clatter.endlessBest', 0)`, and call `stats.record(…, { result: 'done',
  vs: 'solo', mode: 'endless' })` and `rewardMoment('run.first-of-day', { gameId })`. One function,
  `endlessIsCatalogued()`, decides.

### 4.11 Reference vectors (all from the code above with the platform `rng`)

`contact` with one clam in column 3, row 4 (index 31; box x 144–192, y 192–240):

| Call `(x, y, dx, dy, s)` | Result |
|---|---|
| `168, 250, 0, -1, 10` | `t 3, cell 31, normal (0, 1)` |
| `130, 216, 0.8, -0.6, 20` | `t 8.75, cell 31, normal (-1, 0)` |
| `140, 247, 0.8, -0.6, 20` | corner: `t 1.174247, cell 31, normal (-0.437229, 0.899350)` |
| `130, 250, 0, -1, 10` | no contact (`cell -2, t 10`) |
| `192, 250, 0, -1, 10`, with a second clam at index 32 | `t 3, cell 31, normal (0, 1)`: seams act as flat faces |
| `325, 200, 0.8, -0.6, 10`, empty field | right edge: `t 5, cell -1, normal (-1, 0)` |

Whole launches from x 168:

| Field | Aim, pearls | Steps | Hits | Next x | Notes |
|---|---|---|---|---|---|
| empty | 0, 1 | 84 | 0 | 168 | up and back |
| empty | 500, 1 | 140 | 0 | 14 | |
| empty | 839, 1 | 482 | 0 | 251 | the shallowest aim still comes home |
| clam at 31 with 3 hits | 0, 1 | 36 | 1 | 168 | |
| clam at 31 with 3 hits | 0, 4 | 96 | 3 | 168 | opens; the 4th pearl flies through |
| right current at 31 | 0, 1 | 94 | 0 | 115 | |
| left current at 31 | 0, 1 | 94 | 0 | 221 | mirror image |
| bubble at 31 | 0, 3 | 92 | 0 | 168 | one bubble, collected once |

Rows for `seed = 1` (`.` empty, `o` bubble, `<` left current, `>` right current):

| n | standard | choppy |
|---|---|---|
| 1 | `2 . . 2 o 1 .` | `3 . . 3 o 2 .` |
| 2 | `4 3 . 3 . o 4` | `5 4 . 4 . o 5` |
| 3 | `. 5 3 . . 3 o` | `. 6 4 . . 4 o` |
| 7 | `7 9 < . o . 7` | `9 11 < . o . 9` |
| 8 | `8 o 8 . 18 . .` | `10 o 10 . 22 . .` |
| 11 | `> . . . 14 14 26` | `> . . . 16 16 30` |
| 20 | `> 25 25 25 o 48 23` | `> 30 30 30 o 58 28` |

A golden game: `seed 1`, standard, 6 pearls, start position 168:

| # | Aim | From x | Hits | Opened (cells, in order) | Bubbles | Next x | Steps | Points | Pearls after |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 300 | 168 | 12 | 19, 5, 17, 10 | 2 | 129 | 133 | 342 | 8 |
| 2 | −420 | 129 | 0 | none | 1 | 98 | 148 | 0 | 9 |
| 3 | 0 | 98 | 9 | 22, 16, 15 | 0 | 248 | 93 | 209 | 9 |
| 4 | 150 | 248 | 9 | 34 | 1 | 299 | 100 | 49 | 10 |
| 5 | −700 | 299 | 35 | 42, 20, 24, 12 | 2 | 39 | 229 | 295 | 12 |
| 6 | 612 | 39 | 39 | 24, 29, 42, 17, 22, 13, 21 | 1 | 181 | 277 | 589 | 13 |

After launch 6 and its advance, rows 0–3 read `9 . o 11 11 . .`, `8 o 8 . 13 . .`, `7 5 < . . . .` and
`. 1 . . . . .`; rows 4–8 are empty.

### 4.12 Edge cases

| Case | Behaviour |
|---|---|
| App closed while pearls are flying | The outcome was already committed. Reopening shows the wall after the launch; there is no second try |
| Two devices of one member launch at once | Compare-and-set lets one through; the other re-reads |
| Both partners tap "Start a Shared Wall" | One wins; the other phone shows the winner's wall |
| Replay result differs from the stored wall | Show the stored wall at once, no message; `console.warn` in development |
| I open the wall after several launches | Only the latest partner launch replays; with a cover the caption adds "Jo covered one too." |
| 60 pearls already | Bubbles still pop, with "Cup's full" |
| Phone rotated or resized mid-flight | Only the scale changes; the simulation is in logical units |
| Pause during flight | Animation freezes; the result is unaffected |
| Partner joins later | The Shared Wall card unlocks; solo data is untouched |

---

## 5. Data model

### 5.1 Collections

| Collection | Doc id | Private | Writer | Write style |
|---|---|---|---|---|
| `arcade-clam-clatter.walls` | `shared` | no | both | **compare-and-set** on every write |
| `arcade-clam-clatter.chalk` | `<memberId>` | no | that member | plain `set` |
| `arcade-clam-clatter.log` | `w<wallNo padded to 5>` | no | whoever ends the wall | `set`, in the ending batch |
| `arcade-clam-clatter.shelf` | `total` | no | both | atomic `inc` only, in the launch batch |
| `arcade-clam-clatter.runs` | `<memberId>.<slot>` | yes (`private: true`) | that member | plain `set` (optimistic, offline-safe) |

`slot` is `launch15`, `endless`, `daily-<raftDay>` or `c-<challengeId>`. There is no realtime channel traffic in v1.
`usePresence()` is read for the avatar dots only.

```ts
export type Seat = 0 | 1;
export type Ramp = 'standard' | 'choppy';

export interface CoreState {
  seed: number; ramp: Ramp;
  kinds: string;              // packCells(63 values 0..4, 3 bits): 32 characters
  hits: string;               // packCells(63 values 0..250, 8 bits): 84 characters
  rowNo: number;              // last row generated
  rows: number;               // rows held
  launches: number;           // launches made
  launchX: number; pearls: number;
  score: number;              // launch15 only; stays 0 elsewhere
  opened: number; bubbles: number; bestClatter: number;
  status: 'playing' | 'ashore' | 'complete';
}

export interface LastLaunch {
  moveNo: number; seat: Seat; cover?: true; aim: number;
  before: { kinds: string; hits: string; launchX: number; pearls: number };   // enough to replay it
  hits: number; opened: number; bubbles: number; at: number;
}

/** arcade-clam-clatter.walls/shared */
export interface WallDoc {
  v: 1; rulesVersion: number; wallNo: number;            // 1, 2, 3 …
  comfort: ComfortLevel;                                 // fixed at creation
  seats: [string, string];                               // member ids; seat 0 started the wall
  turn: Seat; turnSince: number;
  core: CoreState;
  by: { launches: [number, number]; opened: [number, number] };
  clatterBy: Seat | null;                                // who made core.bestClatter; first to reach it keeps it
  moveNo: number;                                        // +1 on every launch
  last: LastLaunch | null;
  startedAt: number; finishedAt?: number;
}

/** arcade-clam-clatter.chalk/<memberId> */
export interface ChalkDoc { wallNo: number; moveNo: number; aim: number }
/** arcade-clam-clatter.log/w00007 */
export interface WallLogDoc { wallNo: number; rows: number; bestClatter: number; launches: number; endedAt: number }
/** arcade-clam-clatter.shelf/total */
export interface ShelfDoc { finds: number }              // may exceed 24; the screen clamps
/** arcade-clam-clatter.runs/<memberId>.<slot> */
export interface RunDoc {
  v: 1; rulesVersion: number; variant: 'launch15' | 'endless'; context: RunContext; comfort: ComfortLevel;
  runId: string; core: CoreState; activeMs: number; startedAt: number; submitted?: true;
}
```

Every document is under 2 KB. The full hit count of a clam (used to draw how far its lid is open) is not stored: the
clam in field row `r` belongs to generated row `rowNo − r`, so `makeRow` gives it back.

Settings: `useMySetting` keys `arcade-clam-clatter.fireMode` (`'release'` | `'button'`), `.autoFast` (false), `.seen`
(`{ wallNo, moveNo }`, last launch watched) and `.endlessBest` (0). `useMutualOptIn` key: `arcade-clam-clatter.cover`.

### 5.2 Writes

**Solo.** On release: `next = applyLaunch(core, aim, limit)`, then `db.set(runs, id, doc, { private: true })`, then
animate. Saving *before* the animation means closing the app cannot re-roll a launch. `activeMs` adds the time spent
on each launch (aim plus flight), at most 60 s per launch, paused time excluded.

**Cleaning up runs.** Set `submitted: true` in the same step as `submitRun`; a submitted run is never resumed. Delete
the document when the results screen or `ShoreCard` is left or "Dip again" is tapped. On lobby mount, delete my own
runs that are submitted, `daily-*` runs from a Raft day before yesterday, and `c-*` runs not written for 14 days.

**Shared Wall launch.** During `windup`:

```ts
await db.batch([
  { op: 'set', coll: WALLS, id: 'shared', data: nextDoc, opts: { ifRev: doc.rev } },
  ...(foundOne ? [{ op: 'inc', coll: SHELF, id: 'total', field: 'finds', by: 1 }] : []),
  ...(ashore ? [{ op: 'set', coll: LOG, id: logId, data: logDoc }] : []),
]);
```

Resolved: the pearls fly. `ConflictError` or `OfflineError`: back to `aim`, with the captions of 3.4. If the server
takes longer than 600 ms the otter keeps winding up ("Steady…"). Never animate a launch that is not committed.

**Start a wall:** `db.set(WALLS, 'shared', fresh, { ifRev: 0 })`, or `{ ifRev: doc.rev }` when replacing a finished
one, with `wallNo + 1` and `seed = newSeed()`. A `ConflictError` is swallowed.

**Bring ashore early:** compare-and-set `core.status = 'ashore'` and `finishedAt`, with the log entry in the batch.

**Why not the Match kit.** Its matches are seat against seat with a winner. This is one joint board without one, so
it uses the overview's fallback (section 5.1 there): one packed compare-and-set document plus notifications.

---

## 6. Content needed

All content lives in `content.ts`. Nothing is fetched.

### 6.1 How-to steps (5, final text, each with a small drawn illustration)

1. "Drag to aim, let go to launch. In the sand strip, slide your thumb to turn the line."
2. "The number on a clam is how many knocks it needs. At zero it opens and floats off."
3. "Bubbles add a pearl to your cup for next time. Currents turn a passing pearl."
4. "After each launch the wall steps one row closer. If a clam reaches the bottom row, the wall has come ashore."
5. "Your first pearl home marks the next launch spot. On the Shared Wall, that's where your partner stands."

### 6.2 Finds (24)

Structure `{ id, emoji, name, line }`. Name 2–5 words; line at most 90 characters. Small, slightly absurd things a
tide might bring: warm, never gross, no brands, nothing that assumes how the couple lives. Emoji must be widely
supported. Examples (the builder writes the other 16):

| id | Emoji | Name | Line |
|---|---|---|---|
| `button` | 🔘 | A Very Good Button | "Belongs to a coat neither of you has met." |
| `spoon` | 🥄 | Spoon, Slightly Bent | "It has seen soup. It will not discuss it." |
| `key` | 🗝️ | Key to Something | "Opens nothing here. Lovely weight, though." |
| `ticket` | 🎟️ | Two Damp Tickets | "The show has ended. You had the best seats anyway." |
| `sock` | 🧦 | The Other Sock | "So this is where it went." |
| `bell` | 🔔 | A Bell With Opinions | "Rings once whenever somebody mentions lunch." |
| `map` | 🗺️ | Half a Map | "The useful half is presumably out there having fun." |
| `candle` | 🕯️ | Candle, Still Hopeful | "Lit once, in high winds, by an optimist." |

### 6.3 Caption lines

Three to five variants per situation, picked with `rng(seed).fork('cosmetic-' + moveNo)` so both phones read the
same one. Avoid "lose", "fail", "game over", "streak", "waiting" and "your fault" in any form.

| Situation | Examples |
|---|---|
| Launch summary, partner's | "Jo opened 4 and caught a bubble." · "Jo went for the ceiling. Bold." |
| Nothing opened | "Softened them up nicely." · "A warning rattle." |
| Clatter of 5 or more | "Six in one go. That's a clatter." |
| Clean sweep | "Not a clam in sight." |
| Turn passes | "Over to Jo. You've left them on the left bank." · "Over to Jo. Dead centre, you're welcome." |
| Toes in the water | "That one's got its toes in." |
| Ashore | "The wall came ashore at row 34." · "Thirty-four rows. The clams would like a word, and a nap." |
| Cover launch | "Took one for Jo. The wall's still up." |
| Cap reached | "The tide brought the last few home." |

Position words for the turn line, from the next x: under 84 "the left bank", under 144 "left of the middle", up to
192 "dead centre", up to 252 "right of the middle", else "the right bank".

No hand-made levels are needed. The generator is the content.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

**Rewards** (all through `arcade-kit`; amounts and caps live there):

| Moment | When | Call |
|---|---|---|
| Fifteen Launches: first of day, best, daily, challenge | any run | inside `submitRun` |
| First Shared Wall launch of my day | after a committed launch | `rewardMoment('run.first-of-day', { gameId })` |
| A wall came ashore | first time each phone sees it ended, if each partner made at least 5 launches | `rewardMoment('coop.win', { gameId, key: 'clam-wall:' + wallNo })` and `recordOutcome({ gameId, kind: 'coop', key: 'clam-wall:' + wallNo })` |
| High-tide mark (10, 20, 30, 40, 50, 60, 80, 100 rows) | on the launching phone, when `rows` equals a mark | `rewardMoment('coop.milestone', { gameId, key: 'clam-mark:' + rows, big: rows >= 50 })` |

Every key pays once per Raft, ever, so a mark cannot be farmed and both phones may call safely. A `ShoreCard` run
grants only what 4.10 lists.

**Notifications** (event-driven; `feature: 'arcade-clam-clatter'`, `link: link('arcade-clam-clatter', '/wall')`):

| Event | Kind | Title and body | Key |
|---|---|---|---|
| Turn passes to the partner | `turn` | "Your launch in Clam Clatter" · "Mara opened 4. Row 23 and holding." | `arcade-clam-clatter:turn:<partnerId>` |
| I cover for the partner | `turn` | "Your launch in Clam Clatter" · "Mara covered one for you. Your turn's still here." | same key (replaces the item) |
| The wall comes ashore on my launch | `info` | "Your wall came ashore at row 34" · "Come and see what you held." | `arcade-clam-clatter:ashore:<wallNo>` |

On launching, call `notify.clear('arcade-clam-clatter:turn:<myId>')`. On ashore, clear both turn keys. Starting a
wall, chalk lines, finds and marks do not notify. Challenge and daily items belong to the kit.

**Activity feed:** (1) Wall ashore: "held a clam wall for 34 rows", plus ", a new joint best" when it is one;
`together: true`, icon 🐚, key `arcade-clam-clatter:wall:<wallNo>`, only when each partner launched at least 5
times. (2) High-tide mark: "reached row 30 on the Shared Wall for the first time", `together: true`, key
`arcade-clam-clatter:mark:30`. Everything else is posted by the kit.

**Stats and records:**

- `launch15` result detail: `{ opened, clatter, bubbles, pearls, launches }`; `durationMs = activeMs`; `runId` from
  the run document.
- Joint records, by each phone that first sees the wall ended: `submitCoopRecord(gameId, 'wall-rows', rows,
  'higher')` and `submitCoopRecord(gameId, 'wall-clatter', bestClatter, 'higher')`. "Best" on the wall screen is
  `useCoopRecord(gameId, 'wall-rows')`.
- Each member once per ended wall: `stats.record('arcade-clam-clatter', { result: 'done', vs: 'partner',
  mode: 'wall', key: 'wall:' + wallNo })`. No `score`: rows and points must not share one maximum.
- Per-partner clam counts are shown only on the end card of that wall, side by side, never as a running table.

---

## 8. Juice and delight

- **The clatter.** Each hit plays `sfx.tone(chainFrequency(floor(hitsSoFar / 6)), 0.05, { type: 'triangle',
  volume: 0.45 })`, at most one every 45 ms, so a long rattle climbs the scale. The clam squashes 6% for 70 ms and
  its number ticks down.
- **Lids.** Four openness steps from `hits / fullHits`. At 3 hits or fewer two sleepy eyes peek out.
- **Opening.** The clam yawns wide (120 ms), pops with `playChainPop(nth)`, floats up and fades. `<ScorePop>` shows
  the points in `launch15`; in the other modes it shows "×3" from the second clam of a launch on.
- **Clatter of 5 or more:** the caption, the otter cheers (`useShellOtter().cheer()`), `sfx.play('combo')`.
- **Old clams** have barnacles and a moustache of seaweed. They grumble (a low 90 Hz tone) on the first hit.
- **Bubbles** wobble and pop into the cup along a short arc with `sfx.play('pop')`; the pearl count bumps.
- **Currents** are slow spirals with two arrowheads. A turned pearl trails a tiny wake for 200 ms.
- **Wall advance:** a grinding rumble (`sfx.tone(70, 0.25, { type: 'triangle', slideTo: 50 })`),
  `shakeSpec('small')`, `haptics.medium()`, puffs of sand under the lowest row.
- **Landing:** the first pearl plants a small flag where it lands and the otter waddles over to it. On the Shared
  Wall the flag is in the *partner's* colour, because that is their spot now.
- **Changing places:** at the turn change my otter hands the shell cup to my partner's otter (400 ms, tap to skip).
- **Coming ashore is not sad.** The wall slides onto the sand, every clam opens at once, looks around, and shuffles
  back into the sea while both otters wave (1.8 s, tap to skip). `sfx.play('splash')`, never `'lose'`. A new joint
  best adds `celebrate('shells')`.
- **A find** rolls up the sand and hops onto a small sill at the edge of the strip, `sfx.play('coin')`.
- **Hits never vibrate individually:** `haptics.light()` on an opened clam, at most every 90 ms.
- **Calm effects** (`useCalmEffects()`): no shake, squash or waddle; pops become 150 ms fades; the hit sound stays
  on one low pitch; still water. Pearls still fly, because that is the game.

---

## 9. Accessibility and settings

- **No clock, no reaction test.** Aim for as long as you like. Release-to-launch can be replaced entirely by
  "Launch with a button": nudge buttons, a labelled slider and a Launch button, all at least 44 px.
- **Keyboard** and switch users: arrow keys and Enter. After each launch focus returns to the aim slider when button
  mode is on.
- **Colour is never the only signal.** Clams carry numbers; bubbles, left and right currents differ in shape; toes
  in the water have a pip and text; a chalk line has an initial and a dash pattern.
- **Text on the field:** hit numbers are 17 px bold (15 px for three digits) with a dark outline, contrast at least
  4.5:1 on every shell tint in both themes.
- **Screen reader:** the canvas is `role="img"` with a live label after each launch: "Row 23 held. 14 clams, 1 at the
  water's edge. 11 pearls. Your launch." Every caption is `aria-live="polite"`. The aim slider reads "42 degrees
  left".
- **Reduced motion and calm effects** as in section 8. Skip is available on every replay and ceremony.
- **Left-handed** (`arcade.leftHanded`): the Faster button and the hold-fire zone swap sides.
- **Settings** (pause sheet): Launch with a button · Always speed up · Calm effects (`CalmEffectsRow`, only if the
  shell does not already render that row) · Start over (free solo runs) · Cover for me and Bring this wall ashore
  now (Shared Wall).

---

## 10. Acceptance checklist

1. The field is 7 × 9. A clam loses one hit per bounce, opens at zero, and the next pearl passes through the space.
2. Every vector in 4.11 passes: contacts, launches, rows and the golden game.
3. The same `(wall, x, aim, pearls)` gives identical results for the headless run, the animation, 3× speed and the
   partner's replay.
4. The aim line's first bounce is exactly where the first pearl bounces, in all three comfort levels, including
   through a current.
5. No launch exceeds 40 s; no pearl ever travels closer than 10° to horizontal; none ends inside a clam or outside
   the field.
6. The wall advances one row per launch; a clam reaching row 8 ends the run; bubbles and currents reaching it do
   not; a row that arrives during play comes ashore on its 8th launch, starting rows 1 and 2 on their 6th and 7th.
7. "Faster" appears 3 s into a launch and changes nothing about the outcome.
8. Releasing in the hold-fire zone, moving under 6 units, or a cancelled pointer launches nothing and spends
   nothing. Button mode can play a complete run without a single drag.
9. Fifteen Launches ends after exactly 15 launches or when a clam comes ashore, scores as in 4.7, submits once, and
   "Dip again" starts within 300 ms.
10. Killing the app mid-flight and reopening shows the wall *after* that launch, in every mode.
11. `?daily=` and `?challenge=` start the right seed with the right context. Calm gives 9 pearls there; choppy does
    not change the rows.
12. **Two phones, Shared Wall.** A starts a wall and launches. Within about two seconds B's screen replays the same
    launch, shows the same wall, launch position and pearl count, reads "Your launch", and B has one inbox item. A
    cannot launch. B launches; the turn returns to A and B's inbox item is gone.
13. **Two phones, chalk.** On B's turn A leaves a chalk line; B sees it from the current launch position with A's
    initial; it disappears on both phones after B launches.
14. **Two phones, cover.** With only one switch on, the cover card never appears. With both on and an injected clock
    24 h later, A may launch exactly once; it is still B's turn afterwards, and a second cover needs another 24 h.
15. Two phones writing at once: exactly one launch is stored, the other phone re-reads with the friendly caption,
    and no pearls fly for the refused launch.
16. When the wall comes ashore both phones show the same rows and counts; joint record, feed post, rope and rewards
    each happen once; either partner can start the next wall.
17. Reaching row 10 puts one identical find on both phones' windowsills; reaching it again on a later wall adds the
    next find but does not pay the row-10 mark again.
18. Offline: Endless and free Fifteen Launches play and save; a Shared Wall launch is refused kindly and the aim is
    kept. Unpaired: solo works, the Shared Wall card shows the gate.
19. 360 × 640: the whole playfield fits without scrolling; both themes are legible; no console errors; 60 fps with
    30 pearls in flight on a mid-range phone.
20. `node scripts/check.mjs arcade-clam-clatter` and `node scripts/play.mjs arcade-clam-clatter` pass, and the
    screenshots have been looked at.

---

## 11. Build notes

### 11.1 Size, files and order

About 1,500 lines without tests and content.

| File | Contents |
|---|---|
| `feature.ts` | id, title "Clam Clatter", tagline "Bounce pearls, open clams, hold the beach", icon 🐚, `shelf: 'arcade'`, `models: ['coop', 'versus', 'async-turns', 'shared-state']`, `minutes: [1, 6]`, `soloPlay: 'full'`, `offlineSolo: true` |
| `App.tsx` | routes, launch handling |
| `logic/constants.ts`, `logic/sim.ts` | 4.2 to 4.4 |
| `logic/rows.ts` | `baseHits`, `makeRow`, `advance`, `startWall` |
| `logic/run.ts` | `newCore`, `applyLaunch(core, aim, limit)`, scoring, pack and unpack |
| `logic/turns.ts` | `newWall`, `launchOnWall`, `canCover`, comfort merge, chalk validity, finds and marks |
| `logic/aim.ts` | `aimFromPoint`, dial, `tracePreview`, position words |
| `data/store.ts` | documents, batches, once-only end effects |
| `view/Field.tsx`, `view/draw.ts`, `view/effects.ts` | canvas, cached clam sprites, events to sound and particles |
| `view/AimBar.tsx`, `view/ShoreCard.tsx` | button mode, end card |
| `screens/Lobby.tsx`, `Solo.tsx`, `Wall.tsx`, `Sill.tsx` | screens |
| `content.ts`, `README.md`, `e2e.play.mjs` | copy and finds, notes, two-phone scenario |

Build order: simulation with vectors → generator and advance → `applyLaunch` → field and aiming → Fifteen Launches
with `submitRun`, daily and challenges → Endless → Shared Wall with replay → cover → chalk → windowsill.

### 11.2 Unit tests

- **Collision and reflection:** the contact table; all four faces and corners; seams; two contacts in one step;
  a contact at distance 0; the horizontal guard.
- **Replay determinism:** the golden game; headless equals stepped with `emit`; 500 random walls and aims finish
  under the cap with a next x within 12–324.
- **Generator:** the row table; 200 seeds × 30 rows: 2–5 clams, at least 2 passable cells, bubbles exactly 9, 8, 7
  per tide, no current before row 6, no old clam before row 8; hits within `base ± 1` or doubled, at most 250.
- **Advance and end:** clam, bubble and current reaching row 8; the 8-launch rule; the 15th launch does not advance.
- **Pickups:** a bubble counts once and applies from the next launch; the 60 cap; a current turns once per visit.
- **Scoring:** the golden game's points; clatter cap; clean sweep; all fifteen.
- **Turns:** alternation; refusal off turn; `canCover` at 24 h minus 1 ms and at 24 h, with one, both and no
  switches; the turn after a cover; comfort merge for all nine pairs; chalk validity; find order; marks.
- **Aim:** `aimFromPoint(80, 60) = 500`; clamps; dead zones; the three preview lengths.
- **Codec:** round trip of a full `CoreState`; lengths 32 and 84.

### 11.3 Balance (measured with the reference code)

Bots chose the best of *k* random aims over 60 seeds (16 for the strongest), rolling comfort. The working guess, to be
checked with real play, is that most people land between the first two rows.

| Bot | Endless rows, median (10th–90th) | `launch15` points, median (10th–90th) |
|---|---|---|
| one random aim | 16 (9–20) | 3,200 (1,800–4,000) |
| best of 4 | 28 (21–35) | 4,900 (4,400–5,200) |
| best of 12 | 44 (30–48) | 5,700 (5,200–6,200) |

Calm adds roughly 0–4 rows and 400–700 points; choppy takes away 4–12 rows in Endless. A median launch lasts 3–7 s.
Couples taking one launch each a day will keep a wall for two to three weeks.

Keep a 40-line bot test that asserts loose bands (random aim: median 10–24 rows; best of 4: 20–40), so a later
change cannot quietly break the ramp.

### 11.4 Requests to file (neither blocks the build)

`docs/requests/arcade-kit--clam-clatter-catalog.md`:

1. Add variant `endless`, "Endless": `{ unit: 'rows', better: 'higher' }`, about 300 s, daily no, duel no, ghost no,
   par 10 → 45. Until it exists, 4.10's fallback applies.
2. Change the `launch15` par band from 500 → 5000 to **1500 → 6000**, which fits 11.3. The band in
   `arcade-daily-dip.md` section 6.1 (500 to 3,000) should follow.

### 11.5 Risks and bindings

- **Frame cost of the headless run.** A 60-pearl launch at row 45 took up to about 130 ms in an unoptimised desktop
  prototype. Run it after the first windup frame has painted, keep `contact` allocation-free, and skip rows without
  clams through a 9-bit row mask. If a mid-range phone still needs over 250 ms, split it across windup frames. Do not
  move it after the animation.
- **Never use `Math.sin`, `cos`, `pow`, `hypot` or `Math.random` in `logic/`.** Add a test that scans the source text
  for them.
- **Draw between steps** by interpolating previous and current positions with `alpha`. Never write interpolated
  values back into a pearl.
- **Aiming feel is the product risk.** Test both aiming modes on a real 360 px phone before polishing. If the dial
  feels slow or jumpy, tune its factor (3 to 6); it does not affect the rules.
- **Sprites:** pre-draw clams per tint and openness to offscreen canvases and draw numbers separately. The board
  kit's `drawBoardFrame`, `drawWater`, `drawArcadeOtter`, `otterColors`, `packCells`, `chainFrequency`,
  `playChainPop`, `shakeSpec` and `useCalmEffects` are used as published. Its layout is a constant here:
  `{ x: 12, y: 8, cell: 48, cols: 7, rows: 9, w: 336, h: 432, hex: false, rowPitch: 48 }`.
- **End effects** (records, rewards, rope, feed, stats) run on each phone the first time it shows an ended wall,
  guarded by keys and by `.seen`. If the next wall has already replaced the document, the `log` entry has the rows
  for the message, and the effects of the phone that ended the wall stand.
- **Two-phone script.** The field is a canvas, so in development builds expose
  `window.__clamClatter = { state(), launch(aim), setClockOffset(ms) }` behind `import.meta.env.DEV`. Scenario: A
  starts a wall and calls `launch(300)`; expect B's "Your launch" and an equal `state()` on both; B leaves the
  replay, launches; A leaves a chalk line; then A plays Fifteen Launches in button mode for three launches.

### 11.6 Scope

**v1:** the simulation, the generator, Endless, Fifteen Launches with daily and challenges, Shared Wall with replay
and turn notification, cover for me, three comfort levels, point, dial and button aiming, chalk lines, the
windowsill and wall list.

**If time runs short, cut in this order:** the wall list on `/sill`, the windowsill, chalk lines. Never cut: commit
before animating, the replay, button mode, the vectors in 4.11.

**Later:** special clams (splitters that release two pearls, armoured lids open from one side only); a boss row
every 25 rows; live co-op with both otters aiming from opposite banks; the partner's aim line shown live over a
channel; a once-per-wall sandbag that holds the bottom row for one launch; themed tides; a home-screen widget
showing whose launch it is; replaying the best clatter from the wall list.

---

## Changes

Review pass, for anyone who has already started from this file:

- 5.2: added when a solo run document is deleted. Before this, daily and challenge runs piled up for ever.
- Nothing else changed. All of 4.11 was run again with the platform `rng` and holds; `db.batch` accepts `opts.ifRev`.
