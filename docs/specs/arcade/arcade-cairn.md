# Cairn (`arcade-cairn`)

Kind: feature · Size: S · Priority 3 · Depends on: `arcade-kit`, `arcade-board-kit`
Lives in `src/features/arcade-cairn/`
Binding references: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/arcade/_overview.md`, `arcade-kit.md`,
`arcade-board-kit.md`.

Catalog entry this spec matches (owned by `arcade-kit`): genre label "stack and timing", icon 🪨, models `solo`,
`async-turns`, `async-duel`, `same-phone`; one variant, `height` (stones, higher is better, daily yes, duel yes,
ghost yes, about 60 s). Everything below works with that entry as it stands.

---

## 1. Summary and fantasy

An otter is asleep on its back in a quiet cove, and somebody has decided its belly is the perfect place to build a
tower. Flat stones slide in one at a time. One tap drops one. Whatever hangs over the edge snaps off and plops
into the water, so the tower gets thinner, unless you land it *just so*: *clack*, snug, full width kept. The otter
breathes, the whole stack leans a little with it, and you find yourself breathing along.

For two, there is one **Shared Cairn**. You place a stone, then your partner places a stone, five seconds each,
over as many days as it stands. Your stones are in your colour and theirs in theirs, so the finished cairn is a
striped little portrait of the two of you taking turns. It is kept on a shelf with a name.

**The first thirty seconds.** The lobby opens on a sleeping otter with a few stones already on it. One tap starts a
run. The first stone is as wide as the belly and slides slowly; almost any tap lands it. By the fourth stone the
player has had one trim (a crisp snap and a plop) and one snug (a glow, a higher note), and knows the entire game
without having read a word.

**After a month.** The Shared Cairn is a five-second ritual with a real joint record to push and a summit at 100
stones that takes good timing to reach. Landmarks drift past at set heights (6.2), the shelf fills with named
cairns, the daily gives both partners the same stones, and one stone in twenty carries a small marking worth
pointing out.

---

## 2. Modes and two-player model

| Mode | `?mode=` | Model | Online? | What it is |
|---|---|---|---|---|
| **Stack** | `stack` | `solo` | no | One run, as high as you can. Variant `height`. Also the form used for the Daily Dip and for blind and chase challenges. |
| **Shared Cairn** | `shared` | `async-turns` | to commit a stone | One persistent cairn per couple. Partners alternate single stones. Joint height is a co-op record. |
| **Pass the Paw** | `pass` | `same-phone` | no | Both on one phone, alternating stones on one local cairn. |

`?daily=` and `?challenge=` open Stack in that context through `useArcadeLaunch`. `?match=` is not used (there are
no matches): treat it as the lobby.

**What each partner sees**

| Moment | Partner A (placing) | Partner B |
|---|---|---|
| A's turn, B elsewhere | Shared Cairn, "Your stone" and a **Ready** button | Lobby and hub show the height and "Jo's stone next" |
| A taps Ready | The stone starts to slide | Nothing. No live stream of the slide |
| A taps to drop | The stone falls, the result is committed, then it lands | If the screen is open: within about a second the same slide (last 1.5 s of it), the same tap, the same landing. If not: a turn notice, and that replay when they next open it |
| After landing | "Over to Jo" | "Your stone" and Ready |
| B away for days | A can play Stack or look at the shelf. If both have opted in, "Cover for Jo" appears after 24 h | The turn stays theirs, with no countdown |

**Why both phones agree.** A drop is integers in, integers out (section 4). The placing phone computes the result
and writes the whole next board with one compare-and-set. The other phone never re-decides anything: it *renders*
the stored stones and uses the stored tap only for the replay animation.

**Why not the Match kit.** Its matches are seat against seat and end with an outcome. A joint, open-ended cairn has
none, so this module uses the overview's stated fallback: **one packed compare-and-set document plus
notifications**. No realtime channel is used in v1; the document subscription is quick enough for two people
trading stones while both are online.

**Partner offline or away.** Stack and Pass the Paw work with no network at all. The Shared Cairn can be viewed
offline; Ready is disabled with "Placing a stone needs a connection" (4.8). A partner who never comes back costs
nothing: no timer, no decay, no expiry.

**Solo pairing state.** Before a partner joins, the Shared Cairn and Pass the Paw cards show the kit's PartnerGate
(the `needsPartner` default). Stack is fully available.

**Ghosts.** The kit stores ghosts now (`KIT_CAPS.ghosts` is `true`), so the mini tower (4.4) and the "Race" row (3.1) are
live and part of v1. Keep the check: if the flag is ever false there is no ghost toggle, no mini tower and no "Race"
row. Recording is done either way (it is a few bytes) and `ghost` is always passed to `submitRun`.

---

## 3. Screens and flows

Routes inside `/f/arcade-cairn`:

| Path | Screen |
|---|---|
| `/` | Lobby |
| `/play` | Stack (reads the launch context) |
| `/shared` | Shared Cairn |
| `/pass` | Pass the Paw |
| `/shelf` | Finished cairns |

`?mode=stack|shared|pass` on `/` replaces to the matching path. An unknown path replaces to `/`.

### 3.1 Lobby

`<ArcadeLobby gameId="arcade-cairn" …>`.

- **Hero** (`data-testid="cairn-hero"`, 160 px tall): the sleeping otter with the current Shared Cairn's top 8
  stones on its belly in their colours; with no cairn, four plain stones. It breathes (4-second cycle; still under
  calm effects). Tapping the hero opens `/shared` when paired, `/play` otherwise.
- **Mode cards**, in this order:
  1. *Shared Cairn* — "One stone each, over and over." Badge: "Your turn" when it is mine, else none. When a cairn
     stands, the blurb is "31 stones and standing."
  2. *Stack* — "Tap to drop. Snug stones keep their width." `variantId: 'height'` (the kit shows both bests).
  3. *Pass the Paw* — "One phone, two thumbs, one tower."
- **Extras**: a row "The shelf · 6 cairns" → `/shelf`, hidden while there are none. With `KIT_CAPS.ghosts`, a row
  "Race Jo's best (24)" when `useGhost(gameId, 'height', 'partner-best', RULES_VERSION)` returns a ghost.
- `howTo` from 6.1, `describeComfort` from 4.7. The Daily Dip card and open challenges are the kit's.
- Loading: the hero draws the plain stones until the board is loaded, then cross-fades in 150 ms. No spinner.

### 3.2 Stack (`/play`)

One `GameCanvas` (`width 360, height 540, fit 'contain'`) inside `<ArcadeShell>`.

- **HUD**: `<Hud score={height} best={myBest} spec={…} objective={snug run} />`. The objective slot shows three
  small pebbles that fill with consecutive snugs; from three on they glow and read "Growing".
- **Input**: `onDown` anywhere on the canvas, or Space/Enter (`a`). One finger. Everything else is ignored.
- **Start**: the first stone begins to slide 24 steps (0.4 s) after mount. No start button, no countdown.
- **Pause**: the shell's sheet. `resumeCountdown` is on (three beats), so nobody comes back to a moving stone.
- **End**: after a slip the camera eases down the whole tower for 900 ms, then `<ResultsScreen>`. A tap skips the
  camera move once 250 ms have passed.
- **Results** `extra`: a 72 × 160 thumbnail of the tower, and "Snug: 14 of 23 · longest snug run 6".
- **Retry** starts a new seed for a free run in under 300 ms (no remount of the shell; reset the state object).
- **Quit** follows the kit: a free run under 10 s closes at once, otherwise a confirm. Leaving a daily or challenge
  run does not spend it, because only `submitRun` does.
- **Launch states** (`waiting-for-pace`, `done`, `closed`, `update-needed`, `not-found`, `past`, `other-game`) all
  go to the kit's `<LaunchNotice>`; this module writes no copy for them.

### 3.3 Shared Cairn (`/shared`)

The same canvas and shell. HUD: `score={height}`, `best={joint record}`, objective: the **otter's catch** (4.6), a
small paw that is solid when ready and an outline when used, with the text "Catch ready" / "Catch used".

Below the canvas is a fixed 72 px strip (`data-testid="cairn-strip"`):

| State | Strip |
|---|---|
| No cairn yet | "Nothing on this belly yet." Comfort picker line "Pace: Rolling" (tap to change) and **Lay the first stone** |
| My turn | "Your stone" and **Ready** (56 px tall, `cairn-ready`) |
| Sliding | "Tap anywhere to drop" |
| Committing | nothing new for 600 ms, then "Holding its breath…" |
| Partner's turn | "Jo's stone next." and a quiet **Play a Stack** button |
| Partner's turn, 24 h old, both opted in | "Jo's stone next." and **Cover for Jo** |
| Offline, my turn | "Placing a stone needs a connection" with Ready disabled |
| Ended | "Thirty-one stones, and the sea wanted the next." and **Start a new cairn** |

- **Arriving with an unseen drop by the partner**: play its replay once (3.6), then show the strip. A tap skips it.
- **While it is not my turn** a vertical drag scrolls the camera along the tower; tapping a stone shows "Stone 14 ·
  Jo · snug" for 2 s. Letting go for 3 s eases back to the top.
- **Settings** in the pause sheet: the "Cover for each other" switch (4.6) and `CalmEffectsRow`.
- **Leaving** during a slide spends nothing. Next time the slide starts afresh.
- **Unknown rules version** on the board (`board.rules > RULES_VERSION`): draw the cairn, disable Ready, "This
  cairn needs the newest version. Close and reopen the app."

### 3.4 Pass the Paw (`/pass`)

- Pre-start card: two paws with both names. Tapping a name chooses who lays the first stone (default: me).
- Each stone waits still at its starting side with a banner "Jo, when you're ready", in the player's colour. **First
  tap releases it, second tap drops it.** Handing the phone over and sharing it side by side both work without a
  setting. After releasing, the banner fades to 30%.
- The banner is at the top of the canvas, so the thumb never covers it.
- HUD: height and the joint pass record. End card (own component, not `ResultsScreen`, because nobody's solo score
  is involved): striped tower, "You two built 22", the record line when it is one, **Again** (the other partner
  starts) and **Done**.
- The local run is not saved. Backgrounding pauses it; closing the app discards it.

### 3.5 The shelf (`/shelf`)

- A driftwood shelf, two cairns per row, newest first. Each card: the striped tower scaled to at most 150 px tall
  (drawn once to a small canvas), its name, "31 stones" and the date it ended. Tap opens a `Sheet` with the tower
  large, start and end dates, each partner's count of snug stones, and any marked stones on it.
- Show 20, then **Show more**. Empty: "Finished cairns end up here." and a button to the Shared Cairn.
- No deleting in v1.

### 3.6 Layout and drawing constants (visual only)

| Thing | Value |
|---|---|
| `SCALE` | 0.08 logical px per rule unit: a full stone is 112 px, the slide reaches 104 px either side |
| Stone | 18 px tall, corner radius 7, 1.5 px rim |
| Water line | y = 468 |
| Otter | `drawArcadeOtter(ctx, 180, 462, 216, 'float' or 'sleep', colors, { breath })`; the bottom stone rests at y = 445, up to 2 px higher at full breath |
| Sliding stone | 40 px above the top stone |
| Camera | keeps the top stone at or below y = 230, eased over 12 steps; it only scrolls once the tower is about 12 stones tall |
| Lean | stone i of h is shifted by `round(sway × i / h) × SCALE`, so the base never moves |
| Porthole | when the otter has scrolled off, a 64 px round window bottom left shows its face (`float`, `sleep`, `cheer`, `ouch`) |
| Guide lines | two faint dashed lines from the sliding stone's ends down to the top stone |
| Replay of a partner's drop | start at step `max(0, t − 90)`, run at normal speed |

Breathing is `breath = 0.5 + 0.5 × (triangle wave of the breath phase)` for the sprite; the *rule* is `swayAt`.

---

## 4. Rules and mechanics

All rule code lives in `rules.ts`: pure, no imports except `rng`, integers with `+ − × ÷`, `Math.floor` and
`Math.trunc`. No `sin`, no `pow`, no clock. The simulation step is 1/60 s. `RULES_VERSION = 1`.

### 4.1 Terms

- **Unit**: the rule grid. 1,400 units is the full width; x = 0 is the middle of the belly.
- **Core**: the state that matters: the top stone's `left` and `width`, the `height`, the current snug run `snugs`
  and the breath phase.
- **t**: steps since the current stone began to slide. **b**: the breath phase (0–239) at that moment.

### 4.2 Reference code

This is the rule. Copy it.

```ts
export const HALF = 700, FULL = 1400;      // belly from -700 to 700
export const REACH = 1300, SWEEP = 2600;   // the slide goes from -1300 to 1300 and back
export const BREATH = 240;                 // steps in one breath (4 s)
export const SETTLE = 24;                  // steps between a drop and the next stone
export const GUARD = 12;                   // taps in the first 12 steps of a slide are ignored
export const MIN_HOLD = 40;                // a thinner overlap does not hold
export const SNUG_RUN = 3, WIDEN = 60;     // from the third snug in a row, each adds 60 units
export const CATCH_EVERY = 10, SUMMIT = 100;   // Shared Cairn only

export type Kind = 0 | 1 | 2;              // 0 flat, 1 heavy, 2 skimmer
export type Pace = 0 | 1 | 2;              // 0 calm, 1 rolling, 2 choppy
export const PACES = [                     // speed %, snug tolerance in units, sway %
  { speed: 75, snug: 80, sway: 100 },
  { speed: 100, snug: 50, sway: 100 },
  { speed: 125, snug: 50, sway: 200 },
] as const;
export const KIND_SPEED = [100, 75, 130] as const;

export interface Core { left: number; width: number; height: number; snugs: number; breath: number }
export const START: Core = { left: -HALF, width: FULL, height: 0, snugs: 0, breath: 0 };

/** Stone n (1-based). Never depends on pace, so both comfort levels get the same stones. */
export function stoneFor(seed: number, n: number): { kind: Kind; side: -1 | 1 } {
  const root = rng(seed), ten = Math.floor((n - 1) / 10);
  let kind = root.fork('kinds-' + ten).shuffle<Kind>([0, 0, 0, 0, 0, 0, 1, 1, 2, 2])[(n - 1) % 10]!;
  if (n <= 5 && kind === 2) kind = 0;
  const side = root.fork('side-' + n).int(0, 1) === 0 ? -1 : 1;
  return { kind, side };
}

export function speedFor(n: number, kind: Kind, pace: Pace): number {
  const base = n <= 53 ? 28 + Math.floor((7 * (n - 1)) / 10) : Math.min(120, 64 + Math.floor((n - 53) / 3));
  return Math.floor((base * PACES[pace].speed * KIND_SPEED[kind]) / 10000);
}

/** Centre of the sliding stone. side 1 starts at the left edge, side -1 at the right edge. */
export function slideAt(t: number, speed: number, side: -1 | 1): number {
  const m = (t * speed) % (2 * SWEEP);
  return side * ((m <= SWEEP ? m : 2 * SWEEP - m) - REACH);
}

/** How far the top of a stack of this height leans. A parabola each half breath; no sine. */
export function swayAt(phase: number, height: number, pace: Pace): number {
  const p = phase % BREATH, half = BREATH / 2, u = p % half;
  const amp = Math.floor((Math.min(120, 4 * height) * PACES[pace].sway) / 100);
  const s = Math.floor((amp * 4 * u * (half - u)) / (half * half));
  return p < half ? s : 0 - s;
}

export interface Drop { b: number; t: number; pace: Pace }
export interface Landing { result: 'snug' | 'trim' | 'slip'; off: number; core: Core; widened: boolean; kind: Kind }

export function drop(core: Core, seed: number, d: Drop): Landing {
  const n = core.height + 1, { kind, side } = stoneFor(seed, n), P = PACES[d.pace];
  const centre = slideAt(d.t, speedFor(n, kind, d.pace), side);
  const target = core.left + core.width / 2 + swayAt(d.b + d.t, core.height, d.pace);
  const off = Math.trunc(centre - target) || 0;           // || 0 turns -0 into 0
  const breath = (d.b + d.t + SETTLE) % BREATH;
  const miss = Math.abs(off);
  if (miss <= P.snug) {
    const snugs = core.snugs + 1;
    let { left, width } = core, widened = false;
    if (snugs >= SNUG_RUN && width < FULL) {
      const w = Math.min(FULL, width + WIDEN);
      left = Math.min(HALF - w, Math.max(-HALF, left - (w - width) / 2));
      width = w; widened = true;
    }
    return { result: 'snug', off, widened, kind, core: { left, width, height: n, snugs, breath } };
  }
  const hold = core.width - miss;
  if (hold < MIN_HOLD) return { result: 'slip', off, widened: false, kind, core: { ...core, snugs: 0, breath } };
  return { result: 'trim', off, widened: false, kind,
    core: { left: off > 0 ? core.left + off : core.left, width: hold, height: n, snugs: 0, breath } };
}
```

In words: a new stone always arrives as wide as the top stone. The tap compares its centre with the leaning top.
Within the tolerance it is snug and aligns itself exactly. Otherwise the overhang goes and the overlap is the new
top. An overlap under 40 units (about 3 px) does not hold. From the third snug in a row each snug stone is 60 units
wider than the last, never past the belly.

**The three kinds** are told apart by shape as well as speed: *flat* (plain oval slab), *heavy* (a moss cap, 75%
speed, a lower clack) and *skimmer* (a pale streak and pointed ends, 130% speed). Each ten stones hold six flat, two
heavy and two skimmers in seeded order, except that a skimmer among the first five is replaced by a flat stone.

### 4.3 The run loop (Stack)

1. State `slide`: `t` counts up from 0. A tap with `t < GUARD` is ignored and leaves no trace.
2. A valid tap: `drop()` is called with the current `t` and the state goes to `settle` for exactly 24 steps. The
   first 10 are the fall; the result shows on step 10. Taps are ignored.
3. `trim` or `snug` → next stone, `t = 0`, `b = core.breath`. `slip` → the run ends.

At most one tap counts per step: input is queued and applied at the start of the next `update`. The pause freezes
the step counter, so `t` and the breath resume where they were.

**Score** is `core.height`, the stones that landed. A run whose first stone slips scores 0 and is still submitted.
**Duration** is `floor(steps × 1000 / 60)`, pauses excluded. **There is no height limit** in Stack; the base speed
grows until stone 221. No tie-break: equal scores are a dead heat (kit rule).

**Waiting.** The stone slides back and forth for ever. After 12 s the otter's eyes droop, after 20 s it is asleep.
After 60 s without a tap the shell pauses itself. Nothing is taken away. A tap wakes the otter and counts as a
normal drop.

### 4.4 Ghosts and replays

- `createInputLog()`: first `push(0, 10 + pace)`, then `push(step, 1)` per valid tap, where `step` is the run's
  global step counter (0 when the first stone starts to slide). The header is needed because a ghost blob carries no
  comfort level.
- `replay(blob)`: read the header, then step through `slide`/`settle` exactly as the loop does, applying a drop when
  the cursor gives code 1. It must end in a slip with `height === blob.score`; if not, or if the header is not
  10–12, treat the ghost as absent.
- **Racing a ghost.** Towers diverge at once, so the ghost is not drawn over mine. It is a **mini tower** at the
  right edge: 40 px wide, scale 0.028, top 10 stones, its own sliding stone, and its height as a number, at 60%
  opacity with a dashed rim. When my height passes the ghost's current height, the number ticks and the otter's ear
  flicks. When the ghost's run is over, a small flag stays at its final height.
- Which ghost: in a chase challenge `useGhost(…, { challengeId })`; from the "Race" row a free run on `ghost.seed`.
  Never in a daily or a blind challenge.
- Size: about 2–3 bytes per stone; a 300-stone run is under 1 KB.

### 4.5 Shared Cairn: a turn

`shared.ts`, pure:

```ts
type DropError = 'ended' | 'not-your-turn' | 'stale' | 'bad-tap' | 'update-needed';
export function placeStone(
  board: SharedBoard, move: { seat: 0 | 1; n: number; b: number; t: number; cover?: boolean }, at: number,
): { board: SharedBoard; landing: Landing; caught: boolean } | { error: DropError };
```

Checks, in order: `board.rules > RULES_VERSION` → `update-needed`; `board.end` set → `ended`; `move.n !== board.n`
→ `stale`; `seat !== board.turn` without `cover` → `not-your-turn`; `b` not an integer 0–239 or `t` not an integer
12–99,999 → `bad-tap`.

Flow on the placing phone:

1. **Ready** starts the slide: `t = 0`, `b` = the breath phase the canvas is showing right now. Looking is free: a
   player may watch the slide as long as they like, and may leave.
2. **Tap**: freeze `t`. Call `placeStone`. Store `{ no, n, b, t, cover? }` in the device preference `arcade-cairn.pending`.
   Start the fall, which looks the same whatever the result is.
3. **Commit** with `ifRev` (5.2). If the answer comes before the stone reaches the top stone, landing follows at
   once. If not, the stone floats 6 px above the tower and the otter holds its breath until the answer comes.
   *The result is never shown before the server has it.*
4. On success: clear `pending`, play the landing, then 7's side effects.
5. On `ConflictError`: clear `pending`, let the stone rise out of view, draw the board as it now is, toast "That
   stone was already placed." This happens with two devices of one member, or a cover at the same moment.
6. On `OfflineError`: keep `pending`, strip "Your stone is in the air. It will land when you're back online." Then
   follow 4.8.

**After the drop:**

| Result | Board |
|---|---|
| snug / trim | stone appended, `turn` passes, `n + 1`; if the new height is a multiple of 10, `caught = false` (the catch is ready again) |
| slip, catch ready | **caught**: no stone, `caught = true`, snug run 0, `turn` passes, `n + 1`. The next player gets the *same* stone number |
| slip, catch used | `end = 'sea'`, the cairn goes to the shelf |
| height reaches 100 | `end = 'summit'`, the cairn goes to the shelf |

### 4.6 Shared Cairn: the rest

- **The otter's catch.** The otter's paw catches the first stone that slips. It is ready when a cairn starts and
  again each time the height reaches a multiple of 10. It does not stack up. It exists so that one bad tap on a
  bus never ends three weeks of building.
- **Pace is fixed when a cairn starts**, for both partners, because one tower cannot have two sets of rules. The
  picker's default is the gentler of `useComfort()` and `usePartnerComfort()`; the starter may change it.
- **Starting.** With no cairn, or an ended one, either partner may start and lays the first stone. The start and the
  first stone are separate: "Lay the first stone" writes the new board (compare-and-set) and begins the slide. If
  both press at once, one gets a conflict and sees the other's cairn with "Jo got there first. You're up next."
  Then it is the starter's stone. `no` is the previous `no + 1`.
- **Cover for me.** `useMutualOptIn('arcade-cairn.cover')`, off by default. When active and `now() − board.turnAt ≥
  24 h`, the partner who is not on turn may place **one** stone in the other's stead. It is drawn in the colour of
  whoever dropped it, and `turn` stays with the absent partner (`turnAt` is renewed). So covering never uses up
  someone's turn. A covered slip follows the same table, except that `turn` stays.
- **The end is nobody's.** No text, card, notice or statistic says who placed the last stone. The ending replay on
  the partner's phone shows the stone without a name.
- **Ending by choice** is not offered in v1.

### 4.7 Comfort levels

| Level | Slide speed | Snug tolerance | Sway | `describeComfort` lines |
|---|---|---|---|---|
| calm | 75% | ±80 units (6.4 px) | normal | "Stones slide slower" · "Snug is more forgiving" |
| rolling | 100% | ±50 units (4 px) | normal | "Stones slide at cove speed" |
| choppy | 125% | ±50 units (4 px) | double | "Stones slide faster" · "The otter breathes deeper" |

The level is locked when the run starts. In dailies and challenges each partner plays at their own level on the same
seed: stones, kinds and sides are identical, only the levers differ. Pass the Paw uses the owner's level.

**Measured balance.** From a prototype of exactly the code in 4.2 with simulated players who aim at the right moment
with normally distributed timing error; 250 runs per cell; median height, with the 10th–90th percentile. Simulated
players do not panic or learn, so treat these as a starting point and check them against real play.

| Timing error (sd) | Stack calm | Stack rolling | Stack choppy | Shared rolling |
|---|---|---|---|---|
| 75 ms (new to it) | 21 (15–29) | 12 (9–17) | 10 (7–13) | 13 (10–17) |
| 55 ms | 31 (22–42) | 17 (14–23) | 14 (11–19) | 18 (14–24) |
| 40 ms (practised) | 47 (36–60) | 25 (19–32) | 19 (15–24) | 26 (20–33) |
| 30 ms (very good) | 71 (53–91) | 35 (28–44) | 26 (20–33) | 36 (28–45) |

A median rolling Stack lasted 15–36 s in the same runs, a little shorter than the catalog's 60 s, which is only a
label. The summit was reached in 5% of the 30 ms calm shared runs, and in fewer than 1% by any player in
this table at the other levels: it is a long-term goal, not a promise.

### 4.8 Edge cases

| Case | Rule |
|---|---|
| Double tap | The second falls in `settle` or in the first 12 steps of the next slide: ignored |
| Overlap exactly 40 units | Holds. 39 is a slip |
| Offset exactly at the tolerance | Snug |
| Width capped by the belly while widening | `left` is clamped so that the stone stays between −700 and 700 |
| Tower drifts to one side | Fine. It can never leave the belly, because a new top lies inside the old one or is clamped |
| Backgrounded mid-fall | The result is already decided; the animation resumes. A shared commit continues by itself |
| Pause during a shared slide | `t` freezes. Nothing is spent |
| `OfflineError` on a shared drop | Do not let the player re-tap. When online again, reload the board and apply the first match: `last` has my seat, my `b`, my `t` and `n − 1` equals `pending.n` → it had arrived, play the landing. `no` and `n` still match → commit the same `b` and `t` again. Otherwise → clear `pending`, treat as a conflict |
| App closed with `pending` set | The same check runs when `/shared` next opens, before Ready is offered |
| Two devices of one member | The second commit conflicts (4.5 step 5) |
| Partner starts a new cairn while I look at the ended one | I keep the end card; its button now reads "See the new cairn" |
| Board document unreadable or invalid | Show "This cairn washed out of shape." and **Start a new cairn**, which overwrites with `ifRev` |
| Stored stone list shorter or longer than `core.height` | Draw what is there; the rules use `core` only |
| Ghost with another `rulesVersion` | `useGhost` filters it; `replay` is not called |

### 4.9 Reference vectors

Produced by running the code in 4.2 with the platform's real `rng`. Put them in `rules.test.ts` as they are.

**`stoneFor(42, n)`** as `kind/side` for n = 1…12: `0/1 0/−1 0/1 0/1 0/−1 0/1 0/1 1/−1 0/−1 1/−1 1/−1 2/1`.

**`speedFor(n, 0, pace)`** calm / rolling / choppy: n = 1 → 21/28/35 · 11 → 26/35/43 · 31 → 36/49/61 · 53 →
48/64/80 · 56 → 48/65/81 · 100 → 59/79/98 · 221 and 300 → 90/120/150. Rolling at n = 1: heavy 21, skimmer 36.

**`slideAt(t, 28, 1)`**: t = 0 → −1300 · 12 → −964 · 46 → −12 · 47 → 16 · 92 → 1276 · 93 → 1296 · 185 → −1280 ·
186 → −1292. With side −1 every sign is flipped.

**`swayAt(phase, 30, 1)`**: 0 → 0 · 30 → 90 · 60 → 120 · 90 → 90 · 120 → 0 · 150 → −90 · 180 → −120 · 239 → −3.
With pace 2 the same phases give 0, 180, 240, 180, 0, −180, −240, −7.

**A whole run**, seed 42, rolling, tapping at the given `t`:

| Stone | b | t | Global step | Speed | Slide | Sway | off | Result | left | width | snugs |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 0 | 46 | 46 | 28 | −12 | 0 | −12 | snug | −700 | 1400 | 1 |
| 2 | 70 | 49 | 119 | 28 | −72 | 0 | −72 | trim | −700 | 1328 | 0 |
| 3 | 143 | 48 | 191 | 29 | 92 | −7 | 135 | trim | −565 | 1193 | 0 |
| 4 | 215 | 47 | 262 | 30 | 110 | 7 | 71 | trim | −494 | 1122 | 0 |
| 5 | 46 | 50 | 336 | 30 | −200 | 10 | −277 | trim | −494 | 845 | 0 |
| 6 | 120 | 40 | 400 | 31 | −60 | −17 | 28 | snug | −494 | 845 | 1 |
| 7 | 184 | 70 | 494 | 32 | 940 | 9 | 1002 | slip | −494 | 845 | 0 |

Score 6. Its ghost `inputs`: `AAsuAUkBSAFHAUoBQAFeAQ` (16 bytes).

**Edges**, from `{ left: −400, width: 900, height: 20, snugs: 2, breath: 0 }`, seed 42, rolling, b = 0:

| t | off | Result | left | width | snugs |
|---|---|---|---|---|---|
| 12 | −874 | slip (26 units of overlap) | −400 | 900 | 0 |
| 13 | −834 | trim | −400 | 66 | 0 |
| 33 | −27 | snug, widened | −430 | 960 | 3 |
| 34 | 14 | snug, widened | −430 | 960 | 3 |
| 35 | 54 | trim | −346 | 846 | 0 |
| 55 | 881 | slip (19 units of overlap) | −400 | 900 | 0 |

---

## 5. Data model

### 5.1 Collections

| Collection | Doc id | Visible to | Write style |
|---|---|---|---|
| `arcade-cairn.board` | `current` | both | compare-and-set only (`ifRev`; `0` when missing) |
| `arcade-cairn.shelf` | `c` + `no` padded to 5 digits | both | written once, in the same batch as the ending drop |

Everything else (runs, bests, challenges, ghosts, joint records) is owned by `arcade-kit`. This module has no
private documents: the Shared Cairn has nothing to hide, and blind challenge scores are sealed by the kit. It sends
no channel messages.

```ts
export interface SharedBoard {
  v: 1;
  rules: number;                 // RULES_VERSION of the last writer
  no: number;                    // 1, 2, 3 … one per cairn
  seed: number;                  // newSeed() at the start
  pace: Pace;
  seats: [string, string];       // member ids; the starter is seat 0
  turn: 0 | 1;
  turnAt: number;                // now() when the turn passed (or was covered)
  n: number;                     // drops made, slips included; the turn number
  core: Core;                    // the new top width and offset, height, snug run
  caught: boolean;               // true = the otter's catch is used
  stones: string;                // packed, 5.3
  last?: { seat: 0 | 1; b: number; t: number; result: 'snug' | 'trim' | 'caught' | 'sea'; prev: Core };
  startedAt: number;
  end?: { kind: 'sea' | 'summit'; at: number };
}

export interface ShelfCairn {
  v: 1; no: number; seed: number; pace: Pace; seats: [string, string];
  height: number; stones: string; kind: 'sea' | 'summit'; startedAt: number; endedAt: number;
}
```

`board.core.breath` is stored but not used by the next turn, which brings its own `b`. The shelf copy keeps the
stones themselves, so a later rules change can never redraw an old cairn differently.

### 5.2 The writes

- **Start**: `db.set('arcade-cairn.board', 'current', fresh, { ifRev: doc?.rev ?? 0 })`.
- **Normal drop**: `db.set('arcade-cairn.board', 'current', next, { ifRev: doc.rev })`. One write is the whole turn.
- **Ending drop**: one `db.batch` of the board `set` with `ifRev` and the shelf `set`. Both or neither.
- `doc.rev` is the revision the board had when **Ready** was pressed. If the board changes during a slide, stop the
  slide, draw the new board and show the conflict toast; do not wait for a tap that can only be refused.
- Never use a plain write or `db.update` on the board. A retry loop would place a stone the player did not aim.

### 5.3 Packed stones

`"left,width,kind,seat,snug"` joined with `;`, bottom first: `-700,1400,0,0,1;-700,1328,0,1,0`. Integers only;
`snug` is 1 or 0. At most 100 entries, under 2.2 KB. `unpackStones` skips a malformed entry instead of throwing.

### 5.4 Local state

| Key | Kind | Content |
|---|---|---|
| `arcade-cairn.pending` | device pref | `{ no, n, b, t, cover? }` or `null` |
| `arcade-cairn.seen` | device pref | `"no:n"` of the last drop whose replay was shown |
| `arcade-cairn.guide` | `useMySetting`, default `true` | guide lines |
| `arcade-cairn.cover` | `useMutualOptIn` | cover for each other |

---

## 6. Content needed

All in `content.ts`. Nothing is fetched. Tone: quiet, dry, fond.

### 6.1 How-to steps (4, final text, each with a small drawn illustration)

1. "Stones slide past. Tap anywhere to drop one."
2. "Whatever hangs over snaps off. Land it nearly dead centre and it's snug: it keeps its full width."
3. "Three snug in a row and the stones start growing back."
4. "The otter breathes, so the tower leans. Breathe along."

The Shared Cairn adds one line on first visit: "One stone each, in turn. If one slips, the otter can catch it once
every ten stones."

### 6.2 Landmarks (14)

Background drawings that slide past at a fixed height in every mode, at 40% contrast, each a few canvas paths. The
first time I pass one in a run, its caption shows for 1.5 s. Format `{ at, id, caption }`.

| At | id | Caption |
|---|---|---|
| 4 | `reeds` | "Above the reeds." |
| 8 | `heron` | "Eye to eye with a heron." |
| 12 | `kite` | "Somebody's kite." |
| 17 | `gulls` | "The gulls have noticed." |
| 23 | `lighthouse` | "Lighthouse. Wave to the keeper." |
| 30 | `cloud` | "Low cloud. Smells of rain and toast." |
| 38 | `balloon` | "A balloon, going about its day." |
| 47 | `rainbow` | "The back of a rainbow." |
| 57 | `geese` | "Geese, in formation, judging." |
| 68 | `dusk` | "The sun is going down on this side." |
| 80 | `star` | "First star." |
| 90 | `comet` | "Something with a tail went by." |
| 100 | `moon` | "You could leave a note on the moon." |
| 130 | `beyond` | "There is no caption for this height. Nobody planned for it." |

### 6.3 Cairn names

`name(seed)` = one of 24 first words + one of 24 second words, picked with `rng(seed).fork('name')`, shown with
"Cairn" only on the detail sheet. 576 combinations; a repeat gets no special treatment. Examples (the builder
writes the rest to the same pattern: gentle, coastal, slightly silly, nothing about bodies or relationships):

First words: Sleepy, Improbable, Second-Breakfast, Leaning, Mostly Level, Polite, Windward, Tuesday, Unhurried,
Well-Meant. Second words: Heron, Teacup, Lighthouse, Committee, Pudding, Barnacle, Hat, Sandwich, Harbour, Opinion.
Results: "Improbable Teacup", "Mostly Level Heron", "Tuesday Committee", "Polite Barnacle", "Unhurried Hat".

### 6.4 Marked stones (cosmetic)

A stone is marked when `rng(seed).fork('mark-' + n).int(1, 20) === 1`; which marking comes from the next
`int(0, 5)` of that stream. Six simple line drawings: fern, spiral, paw print, tiny fish, crescent, a very small
door. For seed 42 stone 5 is marked and stones 1, 2, 3, 7, 21 and 33 are not. Both partners see the same markings.
No collection, no reward.

### 6.5 Caption lines

Three to five per situation, picked with `rng(seed).fork('say-' + n)` so both phones read the same one.

| Situation | Examples |
|---|---|
| Snug | "Snug." · "Just so." · "That one lives there now." |
| Snug, growing | "Growing." · "Broad-shouldered." |
| Thin slice (width under 200) | "That is a cracker, not a stone." · "Technically still a tower." |
| Caught | "The otter caught it. It didn't even wake up." · "Paw out. Stone saved." |
| Turn passes | "Over to Jo." · "Over to Jo. You've left it roomy." · "Over to Jo. It's a bit slim up there." |
| Ended by the sea | "Thirty-one stones, and the sea wanted the next." |
| Summit | "One hundred stones. The otter would like to be told about this when it wakes." |
| Long wait | "zzz" |
| Results, height 0–2 | "The otter rolled over. Not your doing." |

"Roomy" needs a width of at least 1,000, "slim" one under 450. Never use: lose, fail, game over, streak, lives,
topple as an accusation, "waiting for you", or anything that names who placed the last stone.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

**Rewards** (all through `arcade-kit`; amounts and caps live there):

| Moment | When | Call |
|---|---|---|
| Stack: first of day, personal best, daily, challenge | any run | inside `submitRun` |
| First Shared Cairn stone of my day | after a committed drop | `rewardMoment('run.first-of-day', { gameId })` (same key as Stack, so once a day in all) |
| A shared cairn finished | when each phone first sees it ended, if height ≥ 10 and each partner placed at least 3 standing stones | `rewardMoment('coop.win', { gameId, key: 'cairn:' + no })` and `recordOutcome({ gameId, kind: 'coop', key: 'cairn:' + no })` |
| Shared height first reaches 10, 25, 50, 75, 100 | on the placing phone | `rewardMoment('coop.milestone', { gameId, key: 'cairn-mark:' + h, big: h >= 50 })` |
| Pass the Paw reaches 10 or more | at the end | `rewardMoment('coop.win', { gameId, key: 'cairn-pass:' + day.today() })`, so once a day; Shells go to the phone's owner, XP to both |

The keys pay once, so both phones may call safely and a mark cannot be farmed.

**Notifications** (`feature: 'arcade-cairn'`, `link: link('arcade-cairn', '/shared')`):

| Event | Kind | Title and body | Key |
|---|---|---|---|
| Turn passes to the partner | `turn` | "Your stone on the Shared Cairn" · "Mara's landed snug. 23 and standing." | `arcade-cairn:turn:<partnerId>` |
| I covered | `turn` | "Your stone on the Shared Cairn" · "Mara put one on for you. Your turn's still here." | same key |
| The cairn ended or reached the summit | `info` | "Your cairn stands at 31" · "It's on the shelf. Come and see its name." | `arcade-cairn:end:<no>` |

- Always send the turn notice. Presence cannot tell whether the partner is on `/shared`: `usePresence().at` never holds
  more than `/f/arcade-cairn`, so a partner in the middle of a Stack would be missed. The shell already shows no toast
  for an item whose link is the screen being looked at.
- While `/shared` is open, visible and it is my turn, an unread `arcade-cairn:turn:<myId>` item in `useInbox()` is
  cleared as soon as it appears. Run this from the inbox, not from the board: the notice can arrive after the board.
- After my drop: `notify.clear('arcade-cairn:turn:<myId>')`. When a cairn ends, clear both turn keys.
- No reminder is ever sent for an old turn, and starting a cairn does not notify until its first stone lands.

**Activity feed:** (1) cairn finished with height ≥ 10: `text: 'built a cairn 31 stones tall'` (plus `', your
tallest yet'` when it is), `together: true`, icon 🪨, key `arcade-cairn:end:<no>`. (2) Summit: `text: 'stacked one
hundred stones on a sleeping otter'` in place of (1), same key. Runs, challenges and dailies are posted by the kit.

**Stats and records:**

- Stack `detail`: `{ snug, snugRun, minWidth }`: snug stones, longest snug run, narrowest top. `runId = newId()` at
  the start.
- Joint records: `submitCoopRecord(gameId, 'shared-height', height, 'higher')` by each phone that first sees the
  cairn ended (this is "Tallest shared cairn" on the Daily Dip records wall), and `submitCoopRecord(gameId,
  'pass-height', height, 'higher')`.
- While a cairn stands, "best" in the HUD is `max(record, height)`.
- `stats.record('arcade-cairn', { result: 'done', vs: 'partner', mode: 'shared', key: 'cairn:' + no })` once per
  member per finished cairn; the same with `mode: 'pass'` for the phone's owner. No `score` in either.

**Home and hub.** `todayItem` returns `{ id: 'arcade-cairn-turn', label: 'Your stone on the Shared Cairn', icon: '🪨',
state: 'open', link: '/f/arcade-cairn/shared', order: 60 }` when a cairn stands and the turn is mine; null otherwise.
No widget in v1.

---

## 8. Juice and delight

- **The clack.** Landing plays `sfx.tone(160, 0.05, { type: 'triangle', volume: 0.5 })` with a 3 px squash of the
  whole tower that travels down it in 120 ms. Heavy stones use 110 Hz, skimmers 220 Hz. `haptics.light()`.
- **The chime ladder.** A snug adds `playChainPop(min(snugs, 12))` on top, one step higher for each snug in a row, a
  1.5 px rim glow for 200 ms, and the word "Snug" beside the stone. From the third on, moss sprouts at both ends as
  the stone widens. Six in a row: the otter cheers without opening its eyes (`useShellOtter().cheer()`).
- **The trim.** A short dry snap. The offcut keeps its true width, tips away, falls behind the otter and lands with a
  plop, a ring on the water and a drip. A fat offcut makes a bigger ring. This is the most satisfying mistake in the
  game and should look it.
- **The thin tower.** Under 200 units the tower creaks faintly on each breath, and the otter's paws come up to steady
  the base.
- **The catch.** Time slows to a third for 300 ms, a paw comes in from the side, holds the stone up like a found
  coin, then tucks it away under the arm where otters keep their favourites. `haptics.success()`.
- **The end** (Stack and shared). The stone slides off, plop. The tower does **not** fall down. The otter opens one
  eye, looks up at it, and goes back to sleep with a paw around the base. What you built stays built.
- **Summit.** `celebrate('confetti', …)` once, the moon rolls into view behind the tower, and the otter snores a
  small star. Both phones get it on first sight.
- **Ripples** spread from the otter once per breath and twice for a clack. `drawWater` underneath.
- **Sleepy blink.** 12 s: droopy eyes. 20 s: asleep, with "zzz" drifting up past the stone you're ignoring.
- **Water sounds** are generated tones; no looping music.
- **Budget**: `particleBudget(24)` particles per effect at most; only the visible stones (about 25) are drawn each frame; stones
  are cached per width bucket or drawn as plain paths, whichever holds 60 fps on a mid-range phone.

---

## 9. Accessibility and settings

- **One input**: a tap anywhere, or Space/Enter. Nothing needs aim, a hold, a drag or two hands, so there is no
  left-handed variant to build. Scrolling the tower on the Shared Cairn is optional.
- **Guide lines** (pause sheet, "Guide lines", on by default): show where the stone's ends will come down. They have
  no effect on scoring and are not mentioned in results.
- **Colour is never alone.** Seat 0 stones carry fine horizontal grain, seat 1 stones speckles, on top of the
  members' colours, and the tapped-stone label names the partner. If both members have a similar colour, the pattern
  still separates them. The three kinds differ in outline. The catch has a solid or outlined paw plus text.
- **Sound off**: every sound has a visual twin (word, glow, ring, snap line). **Haptics** repeat, never inform.
- **Calm effects / reduced motion**: no squash, no slow motion, no camera ease (it steps), still water, no particles
  beyond the offcut itself. The sliding stone and the lean remain, because they are the game;
  the calm level is the gentler choice for people sensitive to motion, and the how-to says so.
- **Screen readers**: a visually hidden `aria-live="polite"` line reads each result ("Trimmed. Height 12, width 64
  percent"). The game itself is a visual timing game and is not claimed to be playable without sight; the lobby,
  shelf, strip and results are fully labelled.
- **Contrast**: stones have a 1.5 px dark rim by day and a light rim by night; landmarks stay at 40% so that the
  sliding stone is always the strongest thing on the canvas.
- Touch targets are at least 48 px. No horizontal scroll at 360 px. Both themes.

---

## 10. Acceptance checklist

1. From the lobby one tap starts a Stack, the first stone slides within half a second, and a tap drops it.
2. All vectors in 4.9 pass as unit tests, including the seven-stone run and its ghost string.
3. Replaying any recorded run gives the same height and the same final `core` (property test, 200 seeds, 3 paces).
4. In 2,000 random runs every `left` and `width` is an integer, every stone lies within −700…700 and no top is
   narrower than 40.
5. A double tap never drops two stones.
6. After three snug drops in a row the third is visibly wider, and the pebbles in the HUD glow.
7. The same seed at calm and at choppy gives the same kinds and sides.
8. A finished Stack shows `<ResultsScreen>`; **Dip again** has a new stone sliding within 300 ms.
9. A daily link plays the day's seed and is counted once; a blind challenge can be sent and answered, and shows no
   score of the partner before the reveal.
10. A chase shows the mini tower ending at the challenger's height. With `KIT_CAPS.ghosts` mocked to false there is no
    trace of ghost UI and no console error.
11. **Two phones:** A starts a Shared Cairn and places a stone. B gets one turn notice, opens it, sees the replay
    once, places a stone; A's open screen shows B's drop and "Your stone" without a reload. Both show height 2 and
    the same two stones in two colours and patterns. While both have `/shared` open, no toast appears and no unread
    item is left behind; with B on `/play` instead, B does get the notice.
12. **Out of turn:** while it is B's turn, A has no Ready button, and a forced `placeStone` for A returns
    `not-your-turn`.
13. **Stale write:** two sessions of A press Ready on the same turn and both tap. Exactly one stone lands; the other
    session shows "That stone was already placed."
14. **No second try:** with the network cut between tap and commit, the stone floats; after reconnecting it lands
    with the same `b` and `t`, also when the app was closed in between.
15. The first slip on a cairn is caught and the turn passes with the height unchanged. A second slip before the next
    multiple of ten ends it, and the shelf holds exactly one new cairn with the same height on both phones.
16. Neither phone shows, anywhere, who placed the last stone. No banned word (6.5) occurs in `content.ts` (test).
17. Pass the Paw plays a whole game offline, alternating names, and records `pass-height`.
18. Backgrounding during a slide pauses it; coming back gives three beats and the stone resumes where it was.
19. Everything works at 360 × 640 in both themes, by keyboard, with sound off and with calm effects on.
20. 60 fps on a mid-range phone at height 60 (dev frame meter, no frame over 25 ms in a 30 s sample).

---

## 11. Build notes

### 11.1 Size and files

S, at its upper edge: aim for about 600–700 lines without tests, of which roughly 70 are given in 4.2. If it grows
past that, use the cut order in 11.6.

```
src/features/arcade-cairn/
  feature.ts        manifest: shelf 'arcade', models ['coop','versus','async-turns','same-room'],
                    minutes [1, 5], soloPlay 'full', offlineSolo true, todayItem
  App.tsx           routes, launch handling, lobby
  rules.ts          4.2, RULES_VERSION; re-exports HOW_TO and describeComfort (the kit's sample App imports them here)
  run.ts            pure loop: slide/settle state machine, tap queue, input log, replay(blob)
  shared.ts         pure: placeStone, freshBoard, packStones/unpackStones, nameFor, canCover
  sharedStore.ts    the CAS writes, pending recovery, side effects of section 7
  content.ts        6.1–6.5
  draw.ts           stones, landmarks, tower, offcut, porthole, thumbnails
  CairnCanvas.tsx   GameCanvas wrapper used by all three modes
  Stack.tsx  Shared.tsx  Pass.tsx  Shelf.tsx
  rules.test.ts  run.test.ts  shared.test.ts  content.test.ts
  e2e.play.mjs
```

`feature.ts` must stay free of React and heavy imports; `todayItem` reads only the board document.

### 11.2 Pure logic that needs unit tests

Trim on both sides; snug at and one past the tolerance at each pace; the 40-unit limit; widening from the third
snug, clamped at each edge and at full width; speed table; sway table; seeded kinds (6/2/2 per ten) and the
first-five exception; tap guard and settle; pause leaves the log unchanged; replay determinism; ghost header;
`placeStone` for all five errors, turn alternation, catch used and renewed at 10 and 20, sea end, summit end, cover
keeps the turn; pack/unpack round trip and malformed input; pending recovery (all three branches); banned words.

### 11.3 Two-phone script (`e2e.play.mjs`)

Timing taps from a browser script is not reliable, so in development builds only expose
`window.__cairn = { state(), tapWhen(maxOff), slip() }`: `tapWhen(n)` arms an automatic tap at the first step after
the guard with `|off| ≤ n`, `slip()` one at the first step that would slip. Both go through the normal tap path.
Script: A plays a Stack to 5 and slips → results → again. A starts a shared cairn → B sees the notice, replay,
places → A sees it → both alternate to 10 → A slips (caught) → B slips (ends) → both see the shelf card with height
10. Screenshot lobby, mid-run, shared "Your stone", end card and shelf at 360 × 740 in both themes. Keep the kit's
test ids (`ak-retry`, `ak-challenge`, `ak-dip-card`) reachable: the kit's own script prefers this game.

### 11.4 Requests to other owners (file in `docs/requests/`; none blocks the build)

- `arcade-board-kit`: sprites stop at 256 device pixels, and this game shows the otter at 216 px, which is 432 device
  pixels on most phones, so it will look slightly soft. Ask for 384 and 512 steps for the `float` and `sleep` poses.
- `arcade-daily-dip`: map the joint record keys `shared-height` ("Tallest shared cairn") and `pass-height` ("Tallest
  cairn on one phone"), unit stones.
- `arcade-kit` / `arcade-daily-dip`: the catalog's par for `height` is 5 → 30, the Daily Dip table has 6 → 30. Either
  is fine with the balance in 4.7; they should agree.

`meta-keepsakes` has an unrelated thing called a cairn in its Logbook. This module neither reads nor writes it; in
UI copy always say "Shared Cairn" or "the shelf", never "your cairn page".

### 11.5 Risks

| Risk | Answer |
|---|---|
| Input delay makes snugs feel unfair | Act on `onDown`, not on tap end; judge against the step that was on screen when the finger landed (the queue in 4.3 costs at most one step). If real testers still land late, widen the tolerance, do not add a hidden offset |
| The lean reads as a bug | It starts at 0 and grows by 4 units a stone, so it is invisible for the first five; the how-to names it; guide lines include it |
| The otter scrolls out of sight and the charm goes with it | The porthole, the landmarks and the camera drop at the end |
| The commit pause feels slow | The fall covers about 170 ms; the hush covers the rest and looks intended. Test with 400 ms of added delay |
| Balance numbers come from a simulation | The levers are the constants in 4.2. Any change to them needs a new `RULES_VERSION` and new vectors |
| The Match kit's assumptions leak in | None is used; see section 2 |

### 11.6 v1, cut order, later

**v1 must have:** Stack with daily, challenges and recording; Shared Cairn with commit-before-reveal, catch, pending
recovery and shelf; comfort levels; the four how-to steps; vectors as tests; the two-phone script.

**Cut first, in this order, if the session runs short:** marked stones; tapping a stone for its label; landmarks
past the first eight; the ghost mini tower (leave recording in); cover for me; Pass the Paw.

**Later:** a versus form where partners alternate and the one whose stone holds longest takes the knot; wind gusts
as a weekly variation; stone skins earned by height; a one-tap reaction to a partner's drop; watching the slide live
over a channel when both are online; sharing a shelf cairn as a picture; a home-screen widget.

---

## Changes

Review pass, for anyone who has already started from this file:

- 2, 3.1 and checklist 10: `KIT_CAPS.ghosts` is true in the finished kit, so ghost racing is v1 scope. It stays in the cut
  order of 11.6.
- 7: the turn notice is always sent. The old test compared presence with a sub-path that presence never contains.
- All vectors in 4.9 were run again with the platform `rng`, ghost string included, and hold.
