# Tidepool Drop (`arcade-tidepool-drop`)

Kind: feature · Size: L · Priority 2 · Depends on: `arcade-kit`, `arcade-board-kit`
Binding references: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/arcade/_overview.md`.

Catalog entry this spec must match (owned by `arcade-kit`): icon 🌕, genre "drop-merge"; variants `drops30`
("Thirty drops": points, higher is better, daily yes, duel yes, no ghost) and `endless` ("Endless": points,
higher, daily no, duel yes, no ghost); play models `solo`, `async-turns`, `async-coop`, `async-duel`.

---

## 1. Summary and fantasy

You and your partner keep a tide pool. An otter floats at the top with something small in its paws: a sand
grain, a pebble, a cockle. Let go and it tumbles down a **sloping sandy floor** and settles in the deep end. Two
of the same thing touching become the next thing up, through an eleven-step sea ladder: sand grain, pebble,
periwinkle, cockle, scallop, starfish, urchin, crab, turtle, otter and, when two otters finally meet, the
**moon**, which lifts out of the water and hangs over the pool for good. Every eighth drop a gentle **swell** you
were warned about leans on the whole pile.

For two, the heart of it is the **Shared Pool**: one pool that lasts for days. You drop one, they drop one. When
the pile climbs over the brim nobody has failed: your partner gets a call for help and dives in to lift one
piece somewhere better. For the competitive mood there is **Thirty drops**: the same thirty pieces for both of
you, compare scores.

What is ours: this ladder and its order, the lopsided sand floor, the telegraphed swell, the partner's rescue
lift and the moon that leaves the pool. Do not add fruit, faces copied from another product, a box-shaped jar,
or any other product's ladder, sizes or sounds.

---

## 2. Modes and two-player model

| Mode id | Title | Model | Variant | What it is |
|---|---|---|---|---|
| `shared` | Shared Pool | async alternating turns, co-op | none (joint record) | One persistent pool. Partners alternate single drops, rescue each other's spills and raise moons. |
| `drops30` | Thirty drops | solo, async same-seed duel | `drops30` | Exactly 30 drops from one seed. Used by the Daily Dip and by blind or chase challenges. |
| `endless` | Endless | solo (duel by challenge) | `endless` | Drop until the pool brims over. |
| `log` | Tide log | shared gallery | none | The ladder you have discovered, your moons and your keepsakes. |

**Same-seed duels.** Both partners get the identical queue and the identical swell directions. Outcomes differ
only by where and when each piece is dropped. Sealing, chasing and reveals belong to `arcade-kit`; this module
plays the run and calls `submitRun`.

**Shared Pool, step by step.**

1. Either partner starts a pool. It opens with a few big pieces already resting on the sand (section 6.2). The
   starter drops first.
2. On your turn the otter in your member colour holds the current piece. The strip shows the next two, each
   ringed in the colour of whoever will drop it, so you can plan for each other.
3. You release. Your phone works out the whole outcome (the physics is deterministic, section 4), commits the
   settled pool with one compare-and-set write, and plays the animation. The turn passes at the commit, not when
   the animation ends, so closing the app mid-tumble loses nothing.
4. Your partner's phone replays the same drop from the same starting pool, so they see the real tumble and not
   just the result.
5. If the pool rests over the brim, their turn is a **rescue lift** instead of a drop (section 4.8).

**Both online at once.** The waiting phone shows the partner's otter sliding along the top with the piece in its
paws. This uses `useEphemeralState('arcade-tidepool-drop.aim', …)` at 15 Hz and is decoration only: nothing in
the rules reads it. After release the waiting phone starts its replay when the document arrives, normally within
a second.

**When the partner is away.**

- Endless and Thirty drops are complete alone and offline.
- On the Shared Pool, take your drop and leave. The pool waits for as long as it takes. There is one turn
  notification and no follow-up.
- On their turn, the Shared Pool screen offers "Dip for thirty drops" and "Play Endless".
- **Cover for me** (`useMutualOptIn('arcade-tidepool-drop.cover')`). If both partners switched it on and the
  turn has waited 24 hours, the present partner may take the absent partner's turn. After the first covered turn
  they can keep alternating with themselves without another wait, up to **6 covered turns in a row**; any move by
  the absent partner resets this. A covered drop is credited to the person who made it.
- Not paired (`usePartner() === null`): solo modes and the log work; the Shared Pool card shows `PartnerGate`.

**Why not the Match kit.** The Shared Pool has no winner, no resigning and no end date, and its outcome is
computed by the acting phone. It follows overview section 5.1 instead: one small document, compare-and-set,
platform notifications (the same choice as the Shared Deck in Raftwright).

---

## 3. Screens and flows

| Path | Screen |
|---|---|
| `/` | Lobby |
| `/play/drops30`, `/play/endless` | Play screen |
| `/shared` | Shared Pool |
| `/log` | Tide log |

Deep links at `/`, parsed by `useArcadeLaunch` and redirected with `replace`: `?daily=<raftDay>` →
`/play/drops30?daily=…`; `?challenge=<id>` → `/play/<its variant>?challenge=<id>`;
`?mode=shared|drops30|endless|log` → that screen; `?match=<anything>` → `/shared`. Every other launch state
(`waiting-for-pace`, `done`, `closed`, `update-needed`, `not-found`, `past`) renders the kit's `LaunchNotice`.

### 3.1 Lobby

`<ArcadeLobby gameId="arcade-tidepool-drop" modes hero extras howTo describeComfort />`.

- **Hero:** the live Shared Pool drawn small and still (this module's own renderer), with your moons above it.
  With no pool: a sample pool with both otters floating over it.
- **Mode cards, in order:**
  1. *Shared Pool*. "One pool, a drop each. It keeps for days." Badge: "Start one" · "Your drop" · "Your lift"
     · "<Name>'s drop" · "<Name>'s lift" · "Tide's in: see how it went".
  2. *Thirty drops*. "The same thirty for both of you. Send it as a challenge." Badge "Resume (12/30)".
  3. *Endless*. "Keep going until the pool brims over." Badge "Resume".
- **Extras:** the ladder strip: eleven small circles, discovered ones drawn, the rest as silhouettes with "?".
  Caption "8 of 11 found · 2 moons". Opens `/log`.
- **Comfort lines** (`describeComfort`):
  - calm: "A guide shows where your piece first touches" · "Softer swells" · "A higher brim"
  - rolling: "A dotted line shows where you are aiming" · "Regular swells"
  - choppy: "No guide" · "A lower brim" · "Same pieces as everyone else"

### 3.2 Play screen (`/play/:variant`)

Inside `<ArcadeShell>`. Portrait layout, top to bottom:

1. **HUD** (`Hud`): score, my best; in `drops30` the objective reads "12 / 30".
2. **Context line** (daily or challenge only): `ChallengeBanner`, or "Today's dip · sealed until you both finish".
3. **Queue strip** (44 px): left, "Next" with the next two pieces at one shared scale; right, the **swell
   gauge**: eight small pips that fill per drop. When 7 are full it turns into an arrow and the words "Swell
   after this drop →" (or "←").
4. **Pool** (`GameCanvas`, logical 320 × 456, `fit: 'contain'`): the otter floats at the top holding the piece,
   the brim is a rope with cork floats, the sand slopes to the deep end right of centre.
5. **Button row** (only when "Drop buttons" is on): "Left", "Drop", "Right".

**Input.** Touch or press anywhere on the pool and the otter slides to that x; dragging moves it; lifting the
finger drops. Dragging up out of the pool, or a `pointercancel`, cancels without dropping. Keyboard: left and
right move 4 units per step while held, Space or Enter drops. With "Drop buttons" on, touching the pool only
aims and the Drop button releases. If the pool is not ready (section 4.4) a release is ignored, the piece bobs
once, and nothing is queued.

**End of a run.** The pool holds still for 600 ms, then `ResultsScreen` appears with score, best, biggest find,
best chain and, for free runs, `ChallengeButton`. A brim-over reads "The pool brimmed over"; thirty drops used
reads "That's thirty". "Dip again" gives a playable pool within 300 ms with a new seed. Sealed runs have no dip
again and no start over.

**Pause.** The shell pauses on hide and never resumes by itself. While paused the canvas shows the pool, still.

### 3.3 Shared Pool (`/shared`)

Header: "Pool 3", both avatars with presence, joint score, best joint score, and the lifts left drawn as one or
two otter paws. Below: queue strip, pool, status line.

| State | Status line and controls |
|---|---|
| No pool | Six opening names as a preview carousel, "Start a pool" |
| My drop | "Your drop." Aim and release as in 3.2 |
| Their drop | "<Name>'s drop next." The two solo buttons. If live, their otter is visible aiming |
| My lift | "It's over the brim. Pick a piece to lift." Eligible pieces get a white ring |
| Their lift | "Over the brim. <Name> has the lift." |
| Cover available | "<Name> said you can cover." Button "Drop for <Name>" |
| Tide in | "The tide came in." Joint result card, "Start pool 4" |
| Not connected | "The pool needs a connection. Your solo games don't." Aiming is disabled |

**Catching up.** On opening, if the latest move is not one I have seen, the pool shows the state before it and
replays it once at normal speed (tap to skip to the end). If several moves happened (covering), only the last is
replayed, after the line "3 drops while you were away". Then control passes to me.

**My rescue.** Tap a ringed piece (44 px minimum hit area; the nearest eligible centre within 28 units wins).
The otter dives, brings it up and holds it. Tapping another piece swaps the choice. Aim and release as usual.
Nothing is committed until release.

**Overflow menu:** "Cover for me" switch with its explanation ("If a turn waits a day, the other can take it.
Works when you have both said yes."), how-to-play, "Drop buttons".

### 3.4 Tide log (`/log`)

Three sections: **Ladder** (eleven rows: art or silhouette, name, one line of text, how many you have made
together, who found it first and when), **Moons** (one lantern per moon raised in a Shared Pool, with date and
who made the drop) and **Keepsakes** (section 6.3). Empty state: "Nothing in the log yet. The first starfish is
a good place to start."

### 3.5 First thirty seconds

No tutorial screen. In the player's first free run a ghost paw slides once along the top over the pool and lets
go; the hint disappears on the first touch. The first pair of matching pieces to touch gets the caption "Two of
a kind make the next one up". At the seventh drop the swell gauge gets a caption, "A swell is coming". Each
caption shows once ever per person (`useMySetting('arcade-tidepool-drop.hints', [])`).

---

## 4. Rules and mechanics

All rules live in `engine/`, import nothing from React or the DOM, and use only `+ − × ÷`, `Math.sqrt`,
`min`, `max`, `floor` and `round`. No `Math.random`, no trigonometry, no clock. The two phones must agree bit for
bit. `RULES_VERSION = 1`; any change to a number or to the order of operations in this section raises it.

### 4.1 The pool

Logical units, y grows downward. Width 320. Walls at x = 0 and x = 320, straight up without end. The floor is two
planes meeting at the **deep point (200, 440)**: the long slope falls from (0, 403.3) and the short slope from
(320, 398.9). Pieces are released with their centre at y = 48. Everything visible is between y = 0 and y = 456.

### 4.2 The ladder

| Step | Piece | Radius | Points when made | Silhouette (never colour alone) |
|---|---|---|---|---|
| 1 | Sand grain | 10 | – | speckled bead with one glint |
| 2 | Pebble | 14 | 10 | two pale stripes |
| 3 | Periwinkle | 18 | 20 | single spiral |
| 4 | Cockle | 23 | 40 | straight ribs |
| 5 | Scallop | 29 | 70 | fan with two ears |
| 6 | Starfish | 35 | 120 | five arms on a round tide-worn stone |
| 7 | Urchin | 42 | 200 | ring of short blunt spines |
| 8 | Crab | 50 | 320 | two claws folded in front |
| 9 | Turtle | 59 | 500 | shell of hexes, head tucked in |
| 10 | Otter | 69 | 800 | curled asleep, tail over nose |
| 11 | Moon | 80 | 1500 | rises and leaves; never a body in the pool |

Physics shapes are always circles of the listed radius. Art fills the circle to within 2 units, so what you see
touching is touching.

### 4.3 The queue and the swell

- Queue: `makeBag(items, rng(seed).fork('drops'), { skip })` from `arcade-board-kit`.
  - Solo recipe (cycle of 12): `[1,1,2,2,2,3,3,3,4,4,5,5]`
  - Shared Pool recipe (cycle of 10): `[1,2,3,3,4,4,4,5,5,5]`, richer so a pool of alternating single drops moves
  - `skip` is the number of drops already made. Lifts do not consume the queue.
- The player sees the held piece and the next two. Comfort never changes the queue.
- Swell `i` (0-based) comes after drop `8 × (i + 1)`. Direction:
  `(rng(seed).fork('swell').fork(i).uint32() & 1) ? 1 : -1`, where 1 pushes right. It pushes every piece sideways
  at 520 units/s² times the swell scale for 48 ticks. It starts when the pool has rested, or 90 ticks after the
  eighth drop if the pile is still moving.

### 4.4 Dropping

- `x` is clamped to `[radius, 320 − radius]` and rounded to 1/8 unit before release, so it can be logged exactly.
- `canDrop = t ≥ readyAt && no swell running && no swell pending && !over && bodies < 60`. `readyAt` is 30 ticks
  after a release and 30 ticks after a swell ends. In solo you may drop while earlier pieces still roll. On the
  Shared Pool there is one drop per turn.
- 60 bodies is a safety cap. At rest with 60 bodies a solo run ends as if it brimmed; a Shared Pool counts as
  over the brim.

### 4.5 One tick (1/60 s), normative

This listing is the rule. Port it to strict TypeScript without reordering anything; the fixtures in 4.11 were
produced by exactly this code. `s.bodies` stays in creation order. A body is `{ id, k, x, y, px, py, vx, vy, r,
gr, cool, touched, over }`; `makeBody` fills `px = x, py = y`, zeros, `r = R[k]`, `touched = false`.

```ts
const R = [0, 10, 14, 18, 23, 29, 35, 42, 50, 59, 69, 80];
const POINTS = [0, 0, 10, 20, 40, 70, 120, 200, 320, 500, 800, 1500];
const swellPending = (s) => Math.floor(s.drops / 8) > s.swellsDone;

export function release(s, k, x, counts = true) {     // counts = false for a rescue lift
  const r = R[k];
  s.bodies.push(makeBody(s.nextId++, k, Math.min(320 - r, Math.max(r, x)), 48));
  s.calm = 0; s.quietAt = s.t; s.lastDropAt = s.t; s.readyAt = s.t + 30;
  s.chain = 0; s.lastFuseAt = -1000;
  if (counts) s.drops++;
}

const NX = [1, -1, 11 / 61, -12 / 37];            // left wall, right wall, long slope, short slope
const NY = [0, 0, -60 / 61, -35 / 37];
const ND = [0, -320, NX[2] * 200 + NY[2] * 440, NX[3] * 200 + NY[3] * 440];
const DT = 1 / 60;

export function step(s) {
  const B = s.bodies, n = B.length;
  // 1 swell trigger
  if (!s.swell && !s.over && swellPending(s) && (s.calm >= 30 || s.t - s.lastDropAt >= 90)) {
    s.swell = { dir: swellDir(s.seed, s.swellsDone), left: 48 }; s.calm = 0; s.quietAt = s.t + 48;
  }
  // 2 forces, growth, cooldown
  const quiet = s.t - s.quietAt;
  const drag = quiet > 90 ? Math.max(0.8, 0.998 - (quiet - 90) * 0.002) : 0.998;
  for (const a of B) {
    a.vy += 1400 * DT;
    if (s.swell) a.vx += s.swell.dir * 520 * s.swellScale * DT;
    a.vx *= drag; a.vy *= drag; a.px = a.x; a.py = a.y;
    if (a.r < R[a.k]) a.r = Math.min(R[a.k], a.r + a.gr);
    if (a.cool > 0) a.cool--;
  }
  if (s.swell && --s.swell.left === 0) { s.swell = null; s.swellsDone++; s.readyAt = s.t + 30; }
  // 3 contacts, always in array order; `near` keeps pairs within 12 units for steps 6 and 7
  const C = [], near = [], Z = { vx: 0, vy: 0 };
  for (let i = 0; i < n; i++) {
    const a = B[i];
    for (let p = 0; p < 4; p++) {
      const sep = NX[p] * a.x + NY[p] * a.y - ND[p] - a.r;
      if (sep < 0.5) C.push({ a, o: null, nx: NX[p], ny: NY[p], sep, jn: 0, jt: 0, ia: 1 / a.r, ib: 0, bounce: 0 });
    }
    for (let j = i + 1; j < n; j++) {
      const o = B[j], rr = a.r + o.r, dx = a.x - o.x, dy = a.y - o.y, d2 = dx * dx + dy * dy;
      if (d2 >= (rr + 12) * (rr + 12)) continue;
      near.push([a, o]);
      if (d2 >= (rr + 0.5) * (rr + 0.5)) continue;
      const d = Math.sqrt(d2), nx = d > 1e-6 ? dx / d : 0, ny = d > 1e-6 ? dy / d : -1;
      C.push({ a, o, nx, ny, sep: d - rr, jn: 0, jt: 0, ia: 1 / a.r, ib: 1 / o.r, bounce: 0 });
    }
  }
  for (const c of C) {
    c.a.touched = true; if (c.o) c.o.touched = true;
    const o = c.o ?? Z, vn = (c.a.vx - o.vx) * c.nx + (c.a.vy - o.vy) * c.ny;
    c.bounce = vn < -60 ? -0.12 * vn : 0;
  }
  // 4 velocity solver: 10 passes, accumulated impulses, inverse mass 1/r, friction 0.08
  for (let it = 0; it < 10; it++) for (const c of C) {
    const a = c.a, o = c.o ?? Z, w = 1 / (c.ia + c.ib);
    const vn = (a.vx - o.vx) * c.nx + (a.vy - o.vy) * c.ny, gap = c.sep > 0 ? c.sep / DT : 0;
    const jn = Math.max(0, c.jn + (c.bounce - vn - gap) * w), dn = jn - c.jn; c.jn = jn;
    a.vx += c.nx * dn * c.ia; a.vy += c.ny * dn * c.ia;
    if (c.o) { o.vx -= c.nx * dn * c.ib; o.vy -= c.ny * dn * c.ib; }
    const tx = -c.ny, ty = c.nx, vt = (a.vx - o.vx) * tx + (a.vy - o.vy) * ty, cap = 0.08 * jn;
    const jt = Math.min(cap, Math.max(-cap, c.jt - vt * w)), dt = jt - c.jt; c.jt = jt;
    a.vx += tx * dt * c.ia; a.vy += ty * dt * c.ia;
    if (c.o) { o.vx -= tx * dt * c.ib; o.vy -= ty * dt * c.ib; }
  }
  // 5 integrate, speed cap 900
  for (const a of B) {
    const v2 = a.vx * a.vx + a.vy * a.vy;
    if (v2 > 810000) { const k = 900 / Math.sqrt(v2); a.vx *= k; a.vy *= k; }
    a.x += a.vx * DT; a.y += a.vy * DT;
  }
  // 6 positional correction: 6 passes
  for (let it = 0; it < 6; it++) {
    for (const [a, o] of near) {
      const dx = a.x - o.x, dy = a.y - o.y, lim = a.r + o.r - 0.25, d2 = dx * dx + dy * dy;
      if (d2 >= lim * lim) continue;
      const d = Math.sqrt(d2), nx = d > 1e-6 ? dx / d : 0, ny = d > 1e-6 ? dy / d : -1;
      const ia = 1 / a.r, ib = 1 / o.r, q = (lim - d) * 0.4 / (ia + ib);
      a.x += nx * q * ia; a.y += ny * q * ia; o.x -= nx * q * ib; o.y -= ny * q * ib;
    }
    for (const a of B) for (let p = 0; p < 4; p++) {
      const pen = a.r - (NX[p] * a.x + NY[p] * a.y - ND[p]);
      if (pen > 0) { a.x += NX[p] * pen; a.y += NY[p] * pen; }
    }
  }
  // 7 fusions: lowest step first, then oldest ids; each body fuses at most once per tick
  const pairs = near.filter(([a, o]) => {
    if (a.k !== o.k || a.cool > 0 || o.cool > 0) return false;
    const dx = a.x - o.x, dy = a.y - o.y, m = a.r + o.r + 0.5;
    return dx * dx + dy * dy <= m * m;
  });
  pairs.sort((p, q) => p[0].k - q[0].k || p[0].id - q[0].id || p[1].id - q[1].id);
  const gone = new Set(), born = [];
  for (const [a, o] of pairs) {
    if (gone.has(a) || gone.has(o)) continue;
    gone.add(a); gone.add(o);
    s.chain = s.t - s.lastFuseAt <= 60 ? s.chain + 1 : 1; s.lastFuseAt = s.t;
    s.bestChain = Math.max(s.bestChain, s.chain);
    const k = a.k + 1, x = (a.x + o.x) / 2, y = (a.y + o.y) / 2;
    const pts = POINTS[k] * (5 + Math.min(s.chain - 1, 5)) / 5;
    s.score += pts; s.top = Math.max(s.top, k); s.fusions.push({ t: s.t, k, x, y, chain: s.chain, pts });
    if (k === 11) s.moons++;
    else born.push(makeBody(s.nextId++, k, x, y, { vx: (a.vx + o.vx) / 2, vy: (a.vy + o.vy) / 2,
      r: a.r, gr: (R[k] - a.r) / 8, cool: 7, touched: true }));
  }
  if (gone.size) { s.bodies = B.filter((b) => !gone.has(b)).concat(born); s.calm = 0; s.quietAt = s.t; }
  // 8 brim and rest: after 3 quiet seconds a slow creep counts as rest
  const restSpeed = s.t - s.quietAt > 180 ? 30 : 4;
  let moving = s.swell !== null, brimming = false;
  for (const a of s.bodies) {
    const dx = a.x - a.px, dy = a.y - a.py, v = Math.sqrt(dx * dx + dy * dy) * 60;
    if (v >= restSpeed || a.cool > 0) moving = true;
    if (a.touched && a.y - a.r < s.brim - 2) {
      if (v < 60) a.over++;
      if (a.over >= 120) s.over = true; else brimming = true;
    } else a.over = 0;
  }
  s.calm = moving || brimming ? 0 : s.calm + 1;
  s.t++;
}
```

A fresh state has `t, quietAt, calm, chain, score, drops, moons, top, swellsDone, readyAt = 0`,
`lastDropAt = lastFuseAt = -1000`, `nextId = 1`, `swell = null`, `over = false`.

### 4.6 Rest, and why resting snaps

```ts
atRest(s) = !s.swell && (s.over || !swellPending(s)) && (s.calm >= 30 || s.t - s.quietAt >= 360)
```

The 360 is a forced rest: six seconds without a release, a fusion or a swell. A few piles (2 in about 4,000
simulated drops) twitch for ever without it.

The tick `atRest` becomes true, the state is **rebased**: `s.bodies = unpack(pack(s.bodies))`, ids renumbered
from 1 in order, velocities zero, `touched = true`, `t = quietAt = readyAt = chain = 0`,
`lastDropAt = lastFuseAt = -1000`, `calm = 30`. Positions move by at most 1/16 unit, which nobody can see. The
simulation then **stops** until the next release. This gives three things for free: a saved pool, a live pool and
a partner's replay all continue identically; a resting pile cannot creep; and an idle game uses no battery.

In 2,585 simulated shared drops with these rules, half rested within 93 ticks, 99 % within 335 and all within 900.
Give tests a 1,800-tick limit so a mistake fails instead of hanging.

`pack` writes five 6-bit values per body, `k, x8 >> 6, x8 & 63, y8 >> 6, y8 & 63`, where `x8 = round(x × 8)`
clamped to 0–4095, through `packCells(values, 6)`. That is 5 characters per body and at most 300 for a full pool.
`unpack` reads `n = floor(length / 5)` bodies with `unpackCells(packed, 6, n * 5)`; the string can carry one
padding character, so never derive the count any other way. A piece resting above y = 0 is stored at y = 0.

### 4.7 Fusions, chains and score

- Two pieces of the same step that touch (gap ≤ 0.5 unit) become one of the next step at their midpoint, with the
  average of their velocities. It grows from the old radius to the new one over 8 ticks and cannot fuse for 7.
- Order within a tick: lowest step first, then lowest first id, then lowest second id. A piece fuses at most once
  per tick, so three touching pieces give one fusion and one leftover.
- **Chain:** each fusion within 60 ticks of the previous one adds 1. A release starts a new chain.
- **Points** = `POINTS[new step] × (5 + min(chain − 1, 5)) / 5`. So ×1, ×1.2, ×1.4, ×1.6, ×1.8, then ×2 from the
  sixth on. Always an integer.
- **Moon:** two otters touching score step 11 and both leave the pool. No moon body is created.

Worked examples: a starfish as first fusion scores 120, as third 168, as sixth or later 240. A pebble then a
periwinkle in one chain score `10 + 24 = 34`. There are no penalties and no bonus for unused drops.

### 4.8 The brim, endings and the rescue lift

- The brim line is at y = `brim` (table below). A piece is over it when its top (`y − r`) is more than 2 units
  above the line. Only pieces that have touched something count, so a falling piece never does.
- **Solo:** a piece that stays over the line for 120 slow ticks (2 seconds) sets `over`. The run ends there. The
  rope trembles from the first tick over the line, and the piece wears a shrinking ring for the two seconds.
- **`drops30`** also ends when the pool rests after the 30th drop (its last swell comes after drop 24).
- **Shared Pool:** `over` never ends anything while things settle. Its one effect, from the listing, is that a
  swell still waiting to start is skipped, so a pile already spilling is not pushed as well. After every load,
  `swellsDone = floor(drops / 8)`, so a skipped swell never comes back later. What matters is the rested pool: if any piece is over
  the line, the pool is **brimming**.
  - Lifts left: the turn passes with status `brimming`. That partner's whole turn is one lift: remove one piece
    of step 7 or lower (if there is none, any piece) and release it anywhere. It costs one lift and does not
    advance the queue or the swell. Then the turn passes, as `playing` or as `brimming` again.
  - No lifts left: status `over`, "the tide came in", and the joint score is recorded.
  - A pool starts with **2 lifts**. Every moon refills them to 2. A moon in the same move that brims the pool
    refills first.

### 4.9 Comfort

| Level | Guide | Brim (solo) | Swell scale (solo) |
|---|---|---|---|
| calm | dotted line plus a faint circle where the piece would first touch if nothing moved | 84 | 0.6 |
| rolling | dotted line | 100 | 1 |
| choppy | none | 116 | 1 |

The Shared Pool always uses brim 84. Its comfort is fixed at creation as the calmer of the two partners' levels
(choppy only if both chose it) and sets the guide plus a swell scale of 0.6 (calm) or 0.8 (otherwise). Solo
comfort is fixed at the start of the run and recorded on it; a change applies to the next run.

### 4.10 Turn order on the Shared Pool

`turn` alternates after every committed move, drop or lift, with no exceptions. A covered move is played for the
seat whose turn it is, so it alternates too. Cover is allowed when
`optIn.active && turn !== mySeat && coverRun < 6 && (coverFor === turn || now() − turnAt ≥ 24 h)`.
A covered move sets `coverFor` to the seat it was played for and adds 1 to `coverRun` (starting from 0 if `coverFor`
was another seat or null). When the member in seat `coverFor` makes a move of their own, `coverFor = null` and
`coverRun = 0`. The covering partner's own turns change neither.

### 4.11 Fixtures (tests assert these exactly)

These were computed for this spec with the listing above and the repository's `rng`, `makeBag` and `packCells`.
Seed `20261225`, brim 100, swell scale 1, each drop released after the previous one rested, unless stated.
"Ticks" counts from release to rest.

- Solo queue, first 24: `3 1 5 3 2 1 4 3 4 5 2 2 1 3 2 3 4 2 4 2 5 1 3 5`
- Shared recipe, first 20: `5 4 4 1 4 3 5 2 5 3 3 4 4 2 5 5 3 5 4 1`
- Swell directions 0–7: `1 1 1 -1 -1 1 -1 1`

| Fixture | Drops (step@x) | Ticks | Score | Packed pool |
|---|---|---|---|---|
| A one piece rolls to the deep end | 3@60 | 185 | 0 | `DY10sA` |
| B a pair | 2@100, 2@100 | 179, 153 | 20 | `DY10sA` |
| C a small chain | 4@200, 3@200, 2@200, 1@200, 1@200 | 211, 121, 134, 114, 106 | 34 | `EYk0ADTfztDdlzDA` |
| D nothing matches | 5@30, 4@90, 3@150 | 185, 182, 102 | 0 | `FYvzRESPy2DVKuoA` |
| E two drops 40 ticks apart | 5@100, 40 ticks, 5@130 | –, 122 | 120 | `GYryfA` |
| F twelve from the solo queue at x = 40, 280, 160, 220, 100, 60, 250, 190, 130, 300, 30, 170 | | 185, 136, 157, 136, 166, 90, 125, 242, 160, 166, 92, 99 | 274 | `BQR0IDTtzvBCUxkEYy0CGMSwOFeoxPDFwxMCZivg` |

- In C the chain's fusions happen 59 and 67 ticks after the last release: step 2 at chain 1 (10), step 3 at
  chain 2 (24). F contains one swell and a best chain of 2.
- **G, brim-over:** the solo queue dropped at x = 160 every time ends after 176 drops with score 14478 at brim 100;
  181 drops and 14728 at brim 84; 141 drops and 11304 at brim 116.
- **H, a lift:** load `JUOuoIGQtNIhwtZHNRkG` (brim 84, swell scale 0.8, shared, 3 drops made), remove body index 1
  (a crab) and release it at x = 270. Rest after 148 ticks; turtle at chain 1 (500), otter at chain 2 (960), score
  1460, still 3 drops, packed `HKgvAKYWuHA`.
- **I, a moon:** pack bodies otter (90, 345) and urchin (280, 360), load with the settings of H, release an otter at
  x = 160 with `counts = false`. Rest after 189 ticks, one moon, score 1500, packed `HYmxmA`.

### 4.12 Expected scores

From two scripted players on a prototype of these rules (16 runs of `drops30` and 5 of `endless` per comfort
level). They are bots, so treat this as a rough guide until real play says otherwise.

| | Low | Middle | High |
|---|---|---|---|
| `drops30` | about 1200 | about 1600 | about 2900 |
| `endless`, rolling | about 17000 | about 23000 | about 50000 (one run capped at 400 drops, with a moon) |

A typical solo pool holds 25–30 pieces near the end; careless random play in an earlier tuning reached 45. A drop settles in about two
seconds on average. On the Shared Pool, 14 simulated pools with two lifts lasted 119 drops or more and the first
moon came at a median of 86 drops, about 43 each (simulation stopped at 240 drops). The pool gets a moon in most lives, not in all of them.

The catalog's `drops30` par (300 → 3000) feeds only the daily pair score. After building, repeat the bot
calibration and, if it agrees, ask for floor 600 and target 2600 in `docs/requests/`. Do not edit the kit.

---

## 5. Data model

| Collection | Doc id | Private | Writer | Write style |
|---|---|---|---|---|
| `arcade-tidepool-drop.runs` | `<memberId>.<slot>` | yes | that member | plain `set`, offline-safe |
| `arcade-tidepool-drop.pools` | `shared` | no | both | **compare-and-set** on every write |
| `arcade-tidepool-drop.history` | `p<poolNo>` | no | whoever ends the pool | in the same batch as the ending |
| `arcade-tidepool-drop.moons` | `<poolNo>-<n>` | no | whoever raised it | in the same batch as the move |
| `arcade-tidepool-drop.log` | `tally` | no | both | atomic `inc` only |
| `arcade-tidepool-drop.log` | `s6` … `s11` | no | first finder | `set` with `ifRev: 0` |

`slot` is `endless`, `drops30`, `daily` or `c-<challengeId>`; one more private doc, `<memberId>.shared`, holds
`{ poolNo, seenMove, paidPool }`. Ephemeral state: `arcade-tidepool-drop.aim`.

```ts
export const RULES_VERSION = 1;
type Seat = 0 | 1;
interface Tuning { brim: number; swellScale: number }

/** arcade-tidepool-drop.runs/<memberId>.<slot> */
interface RunDoc {
  v: 1; rulesVersion: number;
  runId: string;                       // newId() at the start; submitRun is idempotent on it
  variant: 'drops30' | 'endless';
  context: RunContext; seed: number;
  comfort: ComfortLevel;               // at run start
  base: {                              // the last rested pool
    bodies: string; drops: number; score: number;
    moons: number; top: number; bestChain: number;
    made: number[];                    // 12 counters: how many of each step this run made
  };
  log: Array<[tick: number, x8: number]>;   // releases since `base`, ticks counted from its rebase
  activeMs: number; startedAt: number;
  ended?: 'brim' | 'thirty'; submitted?: true;
}

/** arcade-tidepool-drop.pools/shared */
interface PoolDoc {
  v: 1; rulesVersion: number;
  poolNo: number; opening: number; seed: number;
  comfort: ComfortLevel;
  seats: [string, string];             // seat 0 started this pool
  status: 'playing' | 'brimming' | 'over';
  turn: Seat; turnAt: number;
  coverFor: Seat | null; coverRun: number;                // 4.10
  bodies: string;                      // rested pool, packed
  dropNo: number;                      // queue position; swellsDone is floor(dropNo / 8)
  moveNo: number;                      // drops + lifts
  lifts: 0 | 1 | 2;
  score: number; moons: number; top: number; bestChain: number;
  dropsBy: [number, number]; liftsBy: [number, number];   // by the member who acted
  last: null | {
    moveNo: number; seat: Seat; by: Seat;                 // by !== seat means covered
    kind: 'drop' | 'lift';
    index?: number;                    // lift: index of the removed body in `before`
    k: number; x8: number; before: string;
    points: number; made: number; moons: number;          // points, biggest step made, moons raised
    at: number;
  };
  startedAt: number; finishedAt?: number;
}
```

The pool document stays under 2 KB: two packed pools (at most 600 characters) and small fields.

**Solo saving and resuming.** At every rest write `base` and empty `log`; at every release append to `log`. On
resume, load `base`, feed the logged releases at their ticks without drawing, and run to the end of the log; the
player sees the pool at that point, paused. A reload therefore never gives a different result, which matters in
sealed runs. Save at the end too, and set `submitted` once `submitRun` has accepted the run locally. A saved
free run from another `RULES_VERSION` is offered as "This pool is from an older tide. Start a fresh one?"; daily
and challenge versions are the kit's job.

**A Shared Pool move.**

1. Take the document and its `rev`. Check it is my turn (or I may cover) and that I am connected.
2. Load `bodies`, apply the drop or lift, and run the engine to rest without drawing, at most 60 ticks per
   animation frame so a slow phone keeps moving. Meanwhile a second engine instance plays the visible animation.
3. Build the next document and write one `db.batch`: `pools/shared` `set` with `ifRev: rev`; `inc` on `log/tally`;
   a `moons` doc per moon; the `history` doc if the pool ended.
4. On success, and only then: rewards, activity, records and the partner's notification (section 7).
5. `ConflictError`: stop the animation, load the current pool, toast "The pool moved on. Here it is now."
   `OfflineError`: rewind to before the release, piece back in the paws, "Couldn't reach the pool. Your drop is
   still yours."

The outcome is not re-verified by the partner's phone. Its replay loads `last.before` with the drop count from
before that move (`dropNo − 1` for a drop, `dropNo` for a lift), and when it finishes the phone shows
`doc.bodies` whatever the replay gave. A difference is a bug: log it in development builds.

**Starting a pool.** `set` with `ifRev: 0` the first time, otherwise with the finished document's `rev`. Two
partners tapping at once: one wins, the other lands in the same pool with "<Name> got there first."

**Versions.** A phone whose `RULES_VERSION` is lower than the document's shows "Update the app to keep playing
this pool" and writes nothing. A newer phone continues an older pool and stamps its own version: a rested pool
means the same under any rules. It skips the replay of a move made under other rules.

**Firsts.** When a run or move makes step 6 or higher that has no `log/s<k>`, write
`{ step, by, at, mode }` with `ifRev: 0` and ignore `ConflictError`. After `OfflineError`, retry the next time the
lobby opens, using the `top` of my finished runs. Solo runs add their `made` counters to `tally` once, in the
batch that sets `submitted`.

---

## 6. Content needed

Tone: a warm field notebook kept by someone who likes the sea and has a dry sense of humour. Short sentences. No
exclamation marks except the moon's.

### 6.1 Ladder notes (11, one per step, 40–90 characters)

1. Sand grain: "It was a mountain once. It doesn't like to talk about it."
2. Pebble: "Fits a paw exactly. This is not a coincidence."
3. Periwinkle: "Carries the whole house and still arrives first."
4. Crab: "Holding hands is complicated for a crab. It practises."
5. Turtle: "Left early. Will be on time."
6. Otter: "Asleep. Please merge quietly."
7. Moon: "It only came down to see what you two were doing."

### 6.2 Openings (6, all in v1)

Each was settled with the engine and is stable. `opening` is chosen by `rng(seed).fork('opening').int(0, 5)`,
skipping to the next one if it equals the previous pool's.

| Index | Name | Pieces | Packed |
|---|---|---|---|
| 0 | The doze | otter, crab, urchin | `KYWuHIIHtjHOukJA` |
| 1 | Shallows | otter, starfish, urchin, scallop, crab | `Ka-tNGOewoHFQuCFkYlbIN6mDA` |
| 2 | Rock garden | crab, turtle, urchin, starfish, crab | `ITZvoJgoslHFQuDGMbnrIGQfEA` |
| 3 | Low tide | otter, urchin, scallop, crab | `KYOuGHG1uVFkYvRIM3ki` |
| 4 | Two crabs | otter, crab, crab | `KVFthIGQtNIhwlzA` |
| 5 | Turtle watch | turtle, crab, crab, urchin | `JUOuoIGQtNIhwtZHNRkG` |

Pieces in an opening score nothing and are not counted as made.

### 6.3 Keepsakes (12)

Small decorations drawn at the edge of every pool, unlocked by what the couple has made together (`log/tally`).
They never touch the physics. The builder writes the other six in the same shape: a count, an object, a line.

| Unlock | Keepsake | Line |
|---|---|---|
| 10 starfish | Driftwood sign | "Says POOL. Helpful." |
| 10 urchins | Glass float | "Came a long way to sit here." |
| 10 crabs | Paper boat | "Folded from a very old shopping list." |
| 5 turtles | Tin lantern | "Lights itself at dusk. Nobody asks how." |
| 5 otters | Second towel | "So nobody has to share. You will anyway." |
| 1 moon | Moon ladder | "Leans on nothing. Holds fine." |

Thresholds for the rest should run out to about 500 starfish and 10 moons, so something is still ahead after a
month.

### 6.4 Small lines

Write 12 each of: brimming lines, moon lines, end-of-pool lines, swell captions. Examples:

- Brimming: "A bit full. <Name>, got a paw free?" · "One piece too many. Easily fixed."
- Moon: "Look up!" · "That's the moon. You two did that."
- End of pool: "The tide came in and tidied up." · "Good pool. The sea wants a turn."
- Swell: "Here it comes, from the left." · "Hold on to something round."

How-to-play is four cards: drop, two of a kind, the swell, the brim. Avoid the overview's banned words.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

Everything below fires from the phone whose write succeeded, with the key shown, so nothing is paid twice. One
exception: `coop.win` pays its personal Shells only to the phone that calls it, so **both** phones call it, the
partner's when it first sees the ended pool. Remember it in `paidPool` (the highest pool number I have claimed) in my
private `<memberId>.shared` document and never call twice: the "first co-op win of the day" Pearl is keyed by the
calling day, so repeating an old key on another day would mint a new Pearl.

| Moment | Call |
|---|---|
| Any finished solo run | `submitRun({ gameId, variantId, seed, rulesVersion, score, durationMs: activeMs, comfort, context, runId, detail: { drops, top, chain, moons } })`; the kit pays first-of-day and personal bests |
| Moon on the Shared Pool | `rewardMoment('coop.milestone', { gameId, key: 'pool:<poolNo>:moon:<n>', big: <the couple's first ever> })` |
| Pool ends and each made at least 8 moves | `rewardMoment('coop.win', { gameId, key: 'arcade-tidepool-drop:pool:<poolNo>' })` on each phone, and `recordOutcome({ gameId, kind: 'coop', key: 'arcade-tidepool-drop:pool:<poolNo>' })` |
| Pool ends | `submitCoopRecord(gameId, 'pool-score', score, 'higher')` and the same for `'pool-moons'` |

Never await `submitRun` before showing results.

**Notifications** (`notify.partner` with `feature: 'arcade-tidepool-drop'`, `link: '/f/arcade-tidepool-drop/shared'`). One key per receiver, so a newer message replaces the
older: `arcade-tidepool-drop:turn:<partnerId>`, `kind: 'turn'`.

- Normal: "Your drop in the tide pool" / "Juno made a turtle. You've got a cockle next."
- Brimming: "The pool needs a paw" / "It's over the brim. You have the lift."
- Moon: "Juno raised the moon" / "Come and look. Your drop's next."
- Covered: "Juno kept the pool going" / "2 drops while you were away. Jump in whenever." It is not a request.
- Pool ended: `kind: 'info'`, same key, "The tide came in" / "You two scored 21,480."

I clear my own turn key when my move commits. Do not notify a partner who has `/shared` open (check
`usePresence().state`). Solo results never notify; challenges are the kit's.

**Activity feed** (`activity.post`): moon, always, `together: true`, "raised the moon in pool 3"; the end of a pool,
`together: true`; the couple's first turtle and first otter. Nothing per drop.

**Stats.** Bests and rivalry come from the kit. This module adds the tally, the moons and the pool history.

---

## 8. Juice and delight

- **Letting go:** the otter opens its paws and bobs up 6 units as the weight leaves; `sfx.play('slide')` soft.
- **Landing:** squash proportional to impact, at most 12 %, over 120 ms, art only. A soft knock from
  `sfx.tone`, lower for bigger pieces, at most one every 60 ms, volume by impact speed.
- **Fusion:** pop, a ring of bubbles, the new piece swells into place, `playChainPop(chain)` climbs the pitch
  ladder, `ScorePop` shows the points and "×1.4" when a chain multiplies. Rules fuse on their own ticks; the
  visual pops start at least 70 ms apart so a chain reads as one, two, three. Haptics: `tap` to step 5, `medium`
  to step 8, `heavy` above.
- **First find** (steps 6–11, first for the couple): the pool dims for 1.2 s, the piece is drawn large with its
  name and note, `sfx.play('levelup')`. Input stays live; a tap dismisses it.
- **Swell:** water tilts 2 degrees toward its direction, kelp leans before the push starts, `whoosh` low.
- **Moon:** the pool goes quiet for 400 ms, the moon rises through the water with a wake of light, both otters look
  up, `celebrate('stars')`, and it takes its place as a lantern above the pool. Two and a half seconds, skippable.
  In the Shared Pool the partner's replay plays the same thing for them.
- **Over the brim, shared:** the rope sags, the waiting otter puts on a tiny snorkel.
- **Alive when idle:** resting pieces blink, yawn or shuffle one at a time every 3–6 s. Two resting neighbours of
  the same family glance at each other. Cosmetic randomness uses the `cosmetic` stream, never the rules' streams.
- Music: none. Water ambience only if the platform's ambience is on.
- Shake: `shakeSpec('small')` at step 9, `'medium'` at step 10 and the moon. Nothing below.

What keeps it interesting after a month: a pool that carries a story between you, a daily identical thirty to
compare, moons that stay on the wall, keepsakes with long tails, and six openings that ask for different plans.

---

## 9. Accessibility and settings

- Every step has its own silhouette and inner mark (4.2), readable in greyscale at the smallest size. In the queue
  strip pieces also have a text label for screen readers ("Next: cockle, then pebble").
- The canvas has a `label`; a polite live region says each result once at rest: "Starfish. 120 points. Pool half
  full." Swells and turns are announced too.
- "Drop buttons" (`useMySetting('arcade-tidepool-drop.buttons', false)`): full play without dragging or precise
  release. Left and Right move 8 units per tap and repeat while held. Buttons are at least 48 px.
- Rescue lift without tapping the canvas: with "Drop buttons" on, Left and Right step through the eligible pieces
  and the middle button reads "Lift this one".
- Calm effects or reduced motion: no shake, no water tilt, no squash; the swell shows as an arrow and a gentle
  slide; the moon fades in over 600 ms. Physics is identical.
- Sound is never the only signal. Haptics follow the shell's switch.
- Both themes: water and sand from `boardTheme()`; at night the moons light the pool.
- Text at least 14 px, no horizontal scroll at 360 px.

---

## 10. Acceptance checklist

1. The feature opens at `/f/arcade-tidepool-drop`; all routes and deep links in section 3 work after a cold reload.
2. All fixtures in 4.11 pass exactly in Vitest, and again in Chromium through the dev hook.
3. Two matching pieces fuse; a chain gives the points in 4.7; three touching pieces leave one behind.
4. A piece falling past the brim never ends a run; a piece resting above it for two seconds does.
5. The swell gauge names the right direction one drop ahead, and the swell comes after drops 8, 16 and 24.
6. `drops30` stops at exactly 30 drops, waits for rest, then shows results. Retry is playable within 300 ms.
7. Two phones on the same challenge see the same 30 pieces and the same swells at different comfort levels.
8. Reloading in the middle of a tumble, in any solo slot, continues to the same final pool and score.
9. Solo modes start, play, finish and save with the network off; results arrive at the partner after reconnecting.
10. **Two phones:** A starts a pool and drops. B gets one notification, opens it, sees A's drop replayed and then
    has the turn with the next piece in the queue. B drops; A, still on the screen, sees B's otter aiming, then the
    drop, and has the turn. Both phones show the same packed pool, score and queue.
11. **Two phones, rescue:** from a prepared nearly full pool A's drop brims it. B sees "It's over the brim", lifts a
    piece and drops it; one paw disappears on both phones and the queue has not advanced.
12. **Two phones, moon:** from a prepared pool B raises the moon. Both see the ceremony once, both logs show it, one
    activity post appears and the milestone is paid once.
13. Two devices of the same person dropping at once: one move counts, the other phone shows the current pool.
14. Going offline before a shared release leaves the piece in the paws, with the message from section 5.
15. With no lifts left a brimming pool ends, both see the same joint result, and either can start the next pool.
16. Cover appears only when both opted in and 24 hours have passed (tested with a stubbed `now()`), and stops after 6.
17. Closing the app straight after a shared release does not lose the move once the write was sent.
18. At calm effects nothing shakes or tilts; with "Drop buttons" a whole run and a rescue work without touching the
    canvas.
19. 45 bodies in motion on a throttled mid-range profile (4× CPU slowdown): average tick under 2 ms, no visible
    stutter; an idle pool runs no physics.
20. 360 × 640 and 430 × 932, light and dark: pool, queue and buttons fully visible, no horizontal scroll.
21. `node scripts/check.mjs arcade-tidepool-drop` and `node scripts/play.mjs arcade-tidepool-drop` pass.

---

## 11. Build notes

**Size:** L, about 2200–2800 lines with tests. Build in this order: engine and fixtures, renderer with plain
circles, `endless`, `drops30`, Shared Pool, ladder art, log, polish.

```
src/features/arcade-tidepool-drop/
  feature.ts            manifest: shelf 'arcade', soloPlay 'full', offlineSolo true,
                        models ['coop', 'async-turns'], minutes [2, 7]
  App.tsx               routes, launch handling (default export)
  engine/constants.ts   R, POINTS, recipes, comfort tuning, RULES_VERSION
  engine/step.ts        the listing in 4.5
  engine/state.ts       create, release, atRest, rebase, load, pack, unpack
  engine/queue.ts       bag and swell directions
  engine/run.ts         solo run: canDrop, input log, replay, endings
  engine/pool.ts        shared rules: applyMove(doc, move) → next doc, cover, lifts
  render/pieces.ts      eleven draw functions, cached to offscreen canvases by step, size and theme
  render/pool.ts        water, sand, rope, otter, moons, keepsakes; also the still thumbnail
  screens/              Lobby, Play, SharedPool, Log
  data.ts               collections, commit, seen marker, firsts, tally
  content.ts            notes, keepsakes, lines, openings
  engine/*.test.ts      fixtures and rules
  e2e.play.mjs          items 10–12 and one solo run
  README.md             what was built, deviations
```

Check the exact `defineFeature` field types in `docs/PLATFORM.md`; the values above are the intent.

**Unit tests:** fixtures A–I; queue and swell vectors; fusion order with three and four touching pieces; chain gaps
of 60 and 61 ticks; points for chains 1–7; brim with a falling, a grazing (2 units) and a resting piece; `canDrop`
around swells; `pack`/`unpack` round trip for 0–60 bodies, including lengths with a padding character; rebase is
idempotent; resume from a log at every tick of one tumble gives the same pool; `applyMove` for drop, lift, moon with
refill, ending, cover limits; the shared document stays under 2 KB with 60 bodies.

**Canvas end-to-end tests.** In development builds only, expose `window.__tidepool = { state(), aim(x), release(),
lift(index), load(packed, fields) }`. `load` on the shared screen writes a prepared document through the normal
compare-and-set path. It must not exist in the production bundle.

**Risks.**

- *Physics drift between phones.* Avoided by the arithmetic rule, creation order and the rebase. Do not "clean up"
  the listing (for example reusing contacts between ticks, or a spatial grid) without re-running every fixture.
- *Slow phones.* The prototype averaged 20–130 µs per tick on a desktop-class machine; no phone was measured.
  Rendering is the likelier cost: cache the art, and follow the overview's quality tier (mean frame above 20 ms →
  pixel ratio 1.5 and half the particles). The loop may drop frames; it must never change the tick length.
- *Jittering piles.* The drag ramp and the relaxed rest speed after 3 quiet seconds exist because earlier tunings
  never settled. Keep both.
- *Unfair feel on the slope.* Pieces roll right of centre by design. The guide shows first contact only, never the
  roll.

**v1:** everything above. If time runs short, cut in this order: idle animations, keepsakes beyond the first six,
the log's first-finder column. Never cut the replay, the rescue lift or resume.

**Later:** live versus where big fusions send pebbles across; ladders with other themes (kept as art only, same
sizes); choosing an opening; letting the tide in early by agreement; a slide-merge sibling on the same ladder;
photo cards of a finished pool.

---

## Changes

- Section 7: at the end of a pool both phones call `coop.win`, once each (new field `paidPool`), otherwise only one partner gets the Shells. The
  `coop.win` and outcome keys carry the game id (the kit does not add it). Notifications name `feature` and the full link.
- Fixtures A–I and the queue and swell vectors were re-run from the listing here; all match.
