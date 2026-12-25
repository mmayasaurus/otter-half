# Pup Parade (`arcade-pup-parade`)

Kind: feature · Size: M · Priority 3 · Depends on: `arcade-kit`, `arcade-board-kit`
Lives in `src/features/arcade-pup-parade/`
Binding references: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/api/match.md` (section 12, simultaneous turns),
`docs/api/gamekit.md`, `docs/specs/arcade/_overview.md`, `arcade-kit.md`, `arcade-board-kit.md`.

Catalog entry this spec matches (owned by `arcade-kit`): icon 🐾, genre "snake", models `solo`, `async-turns`,
`async-duel`; variant `classic` (points, higher is better, about 120 s, daily yes, duel yes, no ghost). One number
in it should change (11.5); nothing here is blocked by that.

---

## 1. Summary and fantasy

It is parade day on the pond. Your otter leads, a wobbly line of pups paddles behind, and every pup floating about
on its own would love to join in. Swim to one and it hops aboard with a squeak, one note higher than the last. The
longer the parade, the prouder you are and the less room there is to turn around.

For two there is the **Planning Duel**: both parades on one 11 × 11 pond. Each round you both secretly choose your
next three moves, forward, left or right. Nobody sees anything until both plans are in. Then all six moves happen at
once: two leads glide for the same pup and bonk noses, someone's cunning shortcut meets a rock, and somebody else's
runaway joins the wrong parade. First to a line of twelve, or the longer line after fifteen rounds, ties the knot.

**The first thirty seconds.** One tap on Planning Duel and the pond is there, seven pups bobbing on it. Tap forward,
left, forward: a ghost otter swims your plan, and two pups along the way start bouncing because they would be
collected. Lock it in and the plan rolls up into a clam that snaps shut. Against the bot, or with your partner here
too, three seconds later you are watching it all go gloriously to plan, or not.

**After a month.** The rules fit in a sentence, but the game is reading one person. Will they go for the obvious pup
because it is obvious, or because they know you will expect that? A round takes ten seconds and waits for days, so a
duel lives in the gaps of a week. Every pond is new, the rope and the rivalry keep score, and Classic gives the
Daily Dip and blind challenges a two-minute skill game with a real ceiling: the lead sees where the *next* pup will
surface, so good players plan two pups ahead.

Words used here: a **parade** is a **lead** (the player's otter) plus **pups**; its **line** is its length, lead
included. A pup floating on its own is a **friend**. A **round** is three **steps**. Losing the last pup is an
**ouch**, two leads meeting is a **bonk**.

---

## 2. Modes and two-player model

| Mode | Model | Ends when | Stored as | Tier |
|---|---|---|---|---|
| **Planning Duel** (`duel`) | versus, simultaneous sealed plans, async or both here | a round ends with a line of 12 or more, or round 15 ends | one Match kit document per duel, plus the kit's sealed documents | must-have |
| **Classic** (`classic`) | solo; daily; blind and chase challenges on the same seed | the lead bumps something, or the pond is full | arcade-kit run | must-have |
| **Practice** (`practice`) | the same duel against an otter bot, three levels | as the duel | one Match kit document | next |

### 2.1 What each partner sees and does in a duel

| Moment | Phone A | Phone B |
|---|---|---|
| A taps Planning Duel | Match is created, planning opens at once | Inbox: "Your turn in Pup Parade" |
| A locks a plan first | Plan folds into a clam, banner "Locked in. {partner} can take their time." Board stays visible with A's own plan drawn on it | Inbox item says A has locked in a move. In the duel: "A has already planned", never the plan |
| B locks | Watches the round as soon as it is resolved, about a second later | The same animation, in the same order, seen in the same orientation |
| A was away when B locked | Inbox item for the next round. Opening the duel first plays the round A has not seen, then planning | Already planning the next round |
| The last round resolves | Replay first, then the result card. Nothing spoils it before | The same |

Both plans are equal in time: nobody moves first, neither plan is applied "on top of" the other, and the rules are
the same when the seats are swapped (4.4). So there is no "who starts?" question anywhere in the UI.

**At most one unseen round.** A round cannot resolve without my plan, so however long I am away there is never more
than one replay to catch up on.

### 2.2 Why both phones agree

`swimRound(pond, plans)` uses no randomness, clock or device data. New friends are placed by `settle` with the Match
kit's generator, which depends only on the match seed and the round number. Either phone may resolve the round; the
write is compare-and-set on the match document, so exactly one resolution is stored and the other phone adopts it.

### 2.3 When the partner is away

- **Lock in your plan** and leave. It stays sealed and safe, also if it was locked in offline (5.4).
- **Classic**, today's dip if it is this game, or a **challenge** to send.
- **Practice** against the bot.
- After three days with no resolved round the duel **drifts closed**: no winner, no knot, no stats. Starting another
  is one tap.

---

## 3. Screens and flows

All chrome comes from `@/core/ui`, `arcade-kit` and `@/core/match`. The module draws the pond, the plan strip, the
round replay and the result card.

| Route | Screen |
|---|---|
| `/` | Lobby. Also handles `?daily`, `?challenge`, `?mode=classic\|duel\|practice` through `useArcadeLaunch` |
| `/duel/m/:id` | One duel or practice match. This exact path is what the Match kit links to from the inbox |
| `/duel` | Redirects to `/` (the Match kit's "All games" goes here) |

`?match=<id>` replaces itself with `/duel/m/<id>`. Classic is a state of `App`, not a route, so the back button
leaves the run through the shell's own confirmation.

### 3.1 Lobby

`<ArcadeLobby gameId="arcade-pup-parade">`, top to bottom:

1. **Hero:** a strip of water with my line swimming in from the left and the partner's from the right, each as long
   as in the newest active duel (three pups each without one). It is a still picture under calm effects.
2. **Mode cards:**
   - *Planning Duel*, "Three secret moves each. Then watch." `needsPartner`. With an active partner duel the tap opens
     it and the badge reads: "Watch round 4" (a round I have not seen), "Plan round 5" (my plan is missing) or
     "Locked in". Without one the tap creates a match and opens it. There is no set-up sheet.
   - *Classic*, "How long a parade can you lead?" `variantId: 'classic'`.
   - *Practice*, "Plan against an otter." Opens a sheet with the three otters (`AI_NAMES`, `aiLook`) and one line
     each (6.2), or resumes the active practice match.
3. **Extras:** up to five past ponds as rows ("12 to 9, round 11", with a knot in the winner's colour or a level
   rope for a tie). Tapping opens the finished match with its result card.

Badges must know about sealed plans. `useMatches().active[].myTurn` stays true after I lock in, so the lobby renders
`<DuelStatus id>` for the newest active partner duel, which uses `useMatch(duelGame, id)`. That hook also resolves a
round whose two plans arrived while nobody was looking.

States: first use shows the normal lobby with "How to play" open once (`usePref('arcade-pup-parade.howto', false)`).
While matches load, the duel card shows a `Skeleton` badge and is still tappable after 300 ms. Unpaired: arcade-kit's
partner gate on the duel card; Classic and Practice work. Offline: Classic works; starting a duel or practice shows
the kit's sentence in a `toast`. Two active partner duels can exist if both partners tapped at the same instant: show
the newest on the card and the other as an extra row marked "Also afloat".

### 3.2 Duel: planning

Rendered inside `<MatchShell game={duelGame} match={match} padded={false} effects={false}>` with `rules`, `subtitle`
("Round 5 of 15"), `playerDetail` ("7 in line") and our `banner` and `result`.

From top to bottom at 360 × 640: header 56, players 56, banner one line 44, pond 320 × 320 (cell 28 plus frame), plan
strip 44, steering row 56, lock button 48 in the footer. On taller phones the pond grows up to the full width.

- **Pond.** Rocks, friends, both parades. My line has a solid cream outline and my member colour; the partner's has a
  dashed outline and theirs. Leads wear a flower garland. Row 0 is at the top on both phones and never rotates, so
  "the pup in the top corner" means the same thing on a call.
- **Steering row.** Three 56 px buttons, always in the order left turn, forward, right turn. The arrow drawn on each
  points where that move goes **on the pond** from the ghost's current heading, so nobody has to turn the phone in
  their head. Swiping on the pond, arrow keys and tapping one of the three cells next to the ghost do the same.
  Swiping backwards shakes the ghost's head.
- **Plan strip.** Three slots showing absolute arrows, plus an undo button. Tapping a filled slot removes it and
  everything after it.
- **Preview** (4.5). A translucent lead swims the plan so far. Each planned cell gets a mark: a ripple (swim), a
  bouncing friend, a wavy "maybe" (their pups are there now but may move), or an "ouch" star with the caption "That
  would bump the bank" (rock, bank, your own pups, their pups). After an ouch the remaining slots are filled in grey:
  they will not happen. A plan with an ouch may be locked in; the caption is a hint, not a gate.
- **Calm comfort** adds soft stripes on every cell the partner's lead could reach this round (4.5).
- **Lock in** is disabled until three moves are chosen. It calls `match.play({ plan })`. The clam snaps shut at once.
- **Locked.** Steering and strip are replaced by the clam and "Locked in. {partner} can take their time." The shell
  offers its own wave (at most once an hour). My plan stays drawn on the pond. It cannot be changed.
- **A half-made plan** is kept on the device (5.3) and restored if the round is still the same.

### 3.3 Duel: watching a round

When the match holds a round this device has not shown (`state.last` exists and `seen[id] < match.moveCount`), the
route renders `<RoundReplay>` **instead of** `MatchShell`. The shell's banner, rematch button and line counts would
give the ending away. `useMatch` stays mounted in the parent, so nothing is reloaded.

| Time | What happens |
|---|---|
| 0 to 700 ms | Title "Round 4". Both clams open; both plans appear as arrow strips, mine at the bottom |
| 700 ms + 780 ms per step | The step's arrows light up; both leads glide 480 ms, then 300 ms for hop, ouch or bonk |
| after step 3 | 500 ms: new friends surface, line counts tick, then planning or the result card |

A round takes about 3.5 s. Tap anywhere to skip to the end; "Watch again" is in the match menu. If both leads rest,
the remaining steps are skipped. `seen[id]` is written when the replay ends or is skipped, not when it starts.

### 3.4 Duel: the end

After the replay, `MatchShell` with the result card (`result`): both line-ups drawn as rows of tiny otters, the knot
or the level rope, the tally ("Friends 9 and 7. Ouches 1 and 2. Bonks 3."), the line from 6.3 and the kit's reward
line, the same for both. Buttons are the kit's: "All games" and "Rematch".

`status: 'abandoned'`: neutral banner "This pond drifted closed" and "No knot, no hard feelings. Fancy a fresh one?"
Loading, missing and offline states come from `MatchShell`. If `state.v` is greater than 1, show "This pond needs the
newest version" with a reload button and no board.

### 3.5 Classic

`<ArcadeShell gameId wakeLock resumeCountdown context={run.context} hud={<Hud score={score} objective={roll} />}>`
around a `GameCanvas` of 360 × 360 logical units (11 cells of 32, inset 4), centred in the space above the thumb
zone. `objective` is "14 in line". The run starts paused under "Swipe to set off"; the first accepted direction, or a
tap (east), starts it.

- **Swipe** anywhere in the playfield. A direction fires as soon as the finger has moved 18 px along one axis, and
  the anchor moves to that point, so a stair-step can be drawn without lifting. Two turns are buffered.
- **Pad** (setting): `DPad` in the thumb zone, 56 px keys. Keyboard arrows and WASD always work.
- **End:** the lead stops nose to nose with the obstacle, the line bunches up, 600 ms, then `<ResultsScreen>` in the
  same frame as `submitRun` is called. `extra` is the roll call (6.4).
- Pausing, losing visibility and resuming are the shell's. Leaving a run does not submit it.
- Non-playable launches render `<LaunchNotice launch={launch} onBack={launch.clear} onFreeRun={startFree} />`.

---

## 4. Rules and mechanics

### 4.1 The pond

11 × 11 cells, `index = row * 11 + col`, row 0 at the top. Directions 0 N, 1 E, 2 S, 3 W. Every pond has six rocks.
Rocks never sit in rows 2 and 8 (the duel's starting rows and Classic's log rows), nor in row 5 in Classic. Every
open cell keeps at least two open neighbours, so no corner is a trap, and all open cells are connected.

`logic/pond.ts`:

```ts
export const SIZE = 11;
export const CELLS = 121;
export const LOG_ROWS: readonly number[] = [2, 8];      // rocks never sit here, on any pond
export type Dir = 0 | 1 | 2 | 3;                       // N, E, S, W
export type Turn = 'F' | 'L' | 'R';
export interface RngLike { int(a: number, b: number): number; shuffle<T>(items: readonly T[]): T[]; }

export const colOf = (c: number) => c % SIZE;
export const rowOf = (c: number) => (c - (c % SIZE)) / SIZE;
export function step(cell: number, dir: Dir): number {  // -1 = the bank
  const c = colOf(cell), r = rowOf(cell);
  if (dir === 0) return r === 0 ? -1 : cell - SIZE;
  if (dir === 1) return c === SIZE - 1 ? -1 : cell + 1;
  if (dir === 2) return r === SIZE - 1 ? -1 : cell + SIZE;
  return c === 0 ? -1 : cell - 1;
}
export function stepWrapped(cell: number, dir: Dir): number {
  const next = step(cell, dir);
  if (next >= 0) return next;
  return dir === 0 ? cell + 110 : dir === 1 ? cell - 10 : dir === 2 ? cell - 110 : cell + 10;
}
export const turned = (dir: Dir, t: Turn): Dir => ((dir + (t === 'L' ? 3 : t === 'R' ? 1 : 0)) % 4) as Dir;
export const distance = (a: number, b: number) =>
  Math.abs(colOf(a) - colOf(b)) + Math.abs(rowOf(a) - rowOf(b));

const DIRS: readonly Dir[] = [0, 1, 2, 3];
/** Every open cell keeps at least two open neighbours, and all open cells hang together. */
export function pondIsFair(rocks: ReadonlySet<number>): boolean {
  let first = -1, open = 0;
  for (let c = 0; c < CELLS; c++) {
    if (rocks.has(c)) continue;
    open++;
    if (first < 0) first = c;
    let ways = 0;
    for (const d of DIRS) { const n = step(c, d); if (n >= 0 && !rocks.has(n)) ways++; }
    if (ways < 2) return false;
    if (LOG_ROWS.includes(rowOf(c)) && rocks.has(c - SIZE) && rocks.has(c + SIZE)) return false;
  }
  const seen = new Set([first]);
  const queue = [first];
  for (let i = 0; i < queue.length; i++)
    for (const d of DIRS) {
      const n = step(queue[i], d);
      if (n >= 0 && !rocks.has(n) && !seen.has(n)) { seen.add(n); queue.push(n); }
    }
  return seen.size === open;
}
/** Takes cells in order and keeps each one that leaves the pond fair. `mirror` adds the opposite cell too. */
export function placeRocks(order: readonly number[], count: number, mirror: boolean): number[] {
  let rocks = new Set<number>();
  for (const cell of order) {
    if (rocks.size >= count) break;
    const next = new Set(rocks);
    next.add(cell);
    if (mirror) next.add(CELLS - 1 - cell);
    if (next.size > rocks.size && pondIsFair(next)) rocks = next;
  }
  return [...rocks].sort((a, b) => a - b);
}
export const allCells = (): number[] => Array.from({ length: CELLS }, (_, i) => i);
```

### 4.2 Duel rules in words

1. Seat 0 starts at (2, 8) heading east with two pups behind it; seat 1 at (8, 2) heading west. The first pond is
   symmetrical under half a turn: three pairs of rocks, one friend in the middle and three pairs of friends.
2. Both plans have exactly three moves. Each move first turns the lead (left, right or not at all), then swims one
   cell. There is no waiting move.
3. **A cell must be empty when the step starts.** The bank, a rock, any pup or lead of the other parade and any pup of
   your own block it. The one exception is your own last pup, which is already swimming on.
4. **Friend:** swimming onto a friend adds it to the line at once. The line grows by one and its tail stays put.
5. **Ouch:** swimming at something blocked. The parade stays where it is, faces the obstacle and rests until the round
   ends. Its last pup slips off and becomes a friend on that cell, free for either parade from the next step. A line
   of two has nothing to drop.
6. **Bonk:** both leads aim at the same free cell, or at each other. Neither moves, neither drops a pup, and both
   rest until the round ends. If a friend was on the contested cell it dives and is gone; `settle` brings another.
7. If both aim at the same *blocked* cell, both get an ouch, not a bonk.
8. A resting parade still blocks.
9. After step three the pond is topped up to seven friends: free cells at least two away from both leads and at most
   two steps nearer to one lead than to the other, then any free cell. Dropped pups may push the count above seven;
   nothing is removed.
10. The duel ends after a round in which a line is twelve or longer, or after round 15. The longer line wins; equal
    lines tie. Lines are compared **after** the round, so a twelfth pup collected in step 1 and dropped in step 2 does
    not count.

### 4.3 Duel rules in code

`logic/duel.ts` (`RngLike` is satisfied by both the Match kit's and the game kit's generators):

```ts
import { allCells, LOG_ROWS, distance, placeRocks, rowOf, step, turned, type Dir, type RngLike, type Turn } from './pond';
export type Seat = 0 | 1;
export type Plan = [Turn, Turn, Turn];
export interface Parade { line: number[]; dir: Dir; }
export interface Pond { round: number; rocks: number[]; friends: number[]; parades: [Parade, Parade]; }
export const TARGET = 12, ROUNDS = 15, FRIENDS = 7, MIN_LINE = 2;

export type StepResult = 'swim' | 'friend' | 'bump' | 'bonk' | 'rest';
export interface StepFrame { results: [StepResult, StepResult]; aims: [number, number]; pond: Pond; dropped: [number, number]; }

/** One round's three steps. No randomness: a replay needs only the pond before the round and the two plans. */
export function swimRound(start: Pond, plans: readonly [Plan, Plan]): StepFrame[] {
  const frames: StepFrame[] = [];
  let pond = start;
  const resting: [boolean, boolean] = [false, false];
  for (let k = 0; k < 3; k++) {
    const lines = [pond.parades[0].line, pond.parades[1].line];
    const dirs = pond.parades.map((p, s) => (resting[s] ? p.dir : turned(p.dir, plans[s as Seat][k]))) as [Dir, Dir];
    const aims = dirs.map((d, s) => (resting[s] ? -1 : step(lines[s][0], d))) as [number, number];
    const results: [StepResult, StepResult] = ['rest', 'rest'];
    const swap = !resting[0] && !resting[1] && aims[0] === lines[1][0] && aims[1] === lines[0][0];
    for (const s of [0, 1] as const) {
      if (resting[s]) continue;
      const own = lines[s], other = lines[1 - s], aim = aims[s];
      const blocked = aim < 0 || pond.rocks.includes(aim) || own.slice(0, -1).includes(aim) || other.includes(aim);
      results[s] = swap ? 'bonk' : blocked ? 'bump' : pond.friends.includes(aim) ? 'friend' : 'swim';
    }
    const moving = (s: Seat) => results[s] === 'swim' || results[s] === 'friend';
    if (moving(0) && moving(1) && aims[0] === aims[1]) { results[0] = 'bonk'; results[1] = 'bonk'; }
    const friends = new Set(pond.friends);
    if (results[0] === 'bonk') { friends.delete(aims[0]); resting[0] = true; resting[1] = true; }
    const dropped: [number, number] = [-1, -1];
    const parades = ([0, 1] as const).map((s): Parade => {
      const own = lines[s];
      if (results[s] === 'friend') { friends.delete(aims[s]); return { line: [aims[s], ...own], dir: dirs[s] }; }
      if (results[s] === 'swim') return { line: [aims[s], ...own.slice(0, -1)], dir: dirs[s] };
      if (results[s] === 'bump') {
        resting[s] = true;
        if (own.length > MIN_LINE) { dropped[s] = own[own.length - 1]; return { line: own.slice(0, -1), dir: dirs[s] }; }
      }
      return { line: own, dir: dirs[s] };
    }) as [Parade, Parade];
    for (const cell of dropped) if (cell >= 0) friends.add(cell);
    pond = { ...pond, friends: [...friends].sort((a, b) => a - b), parades };
    frames.push({ results, aims, pond, dropped });
  }
  return frames;
}
/** After the third step: count the round and top the pond up to seven friends, about as near to one lead as the other. */
export function settle(pond: Pond, rng: RngLike): Pond {
  const next = { ...pond, round: pond.round + 1, friends: pond.friends.slice() };
  if (outcome(next)) return next;
  const [a, b] = [pond.parades[0].line[0], pond.parades[1].line[0]];
  const taken = new Set([...pond.rocks, ...pond.friends, ...pond.parades[0].line, ...pond.parades[1].line]);
  const order = rng.shuffle(allCells().filter((c) => !taken.has(c)));
  const near = (c: number) => Math.min(distance(a, c), distance(b, c)) < 2;
  const even = order.filter((c) => !near(c) && Math.abs(distance(a, c) - distance(b, c)) <= 2);
  for (const c of [...even, ...order]) {
    if (next.friends.length >= FRIENDS) break;
    if (!next.friends.includes(c)) next.friends.push(c);
  }
  next.friends.sort((x, y) => x - y);
  return next;
}
export function outcome(p: Pond): null | { winner: Seat | 'draw'; reason: 'twelve' | 'rounds'; scores: [number, number] } {
  const scores: [number, number] = [p.parades[0].line.length, p.parades[1].line.length];
  const full = Math.max(...scores) >= TARGET;
  if (!full && p.round < ROUNDS) return null;
  return { winner: scores[0] === scores[1] ? 'draw' : scores[0] > scores[1] ? 0 : 1, reason: full ? 'twelve' : 'rounds', scores };
}
export function setupPond(rng: RngLike): Pond {
  const parades: [Parade, Parade] = [{ line: [90, 89, 88], dir: 1 }, { line: [30, 31, 32], dir: 3 }];
  const rocks = placeRocks(rng.shuffle(allCells().filter((c) => c !== 60 && !LOG_ROWS.includes(rowOf(c)))), 6, true);
  const taken = new Set([...rocks, ...parades[0].line, ...parades[1].line, 60]);
  const free = rng.shuffle(allCells().filter((c) => c < 60 && !taken.has(c)
    && Math.min(distance(90, c), distance(30, c)) >= 3 && Math.min(distance(90, 120 - c), distance(30, 120 - c)) >= 3));
  const friends = [60, ...free.slice(0, (FRIENDS-1)/2).flatMap((c) => [c, 120 - c])].sort((a, b) => a - b);
  return { round: 0, rocks, friends, parades };
}
const T: Turn[] = ['F', 'L', 'R'];
export const ALL_PLANS: readonly Plan[] = T.flatMap((a) => T.flatMap((b) => T.map((c): Plan => [a, b, c])));
export const isPlan = (p: unknown): p is Plan => Array.isArray(p) && p.length === 3 && p.every((t) => T.includes(t));
```

`frames[k].aims` is the cell the lead tried to enter (−1 is the bank or resting) and `dropped` the cell where a pup
slipped off, which is all the replay needs.

### 4.4 Reference vectors

`FFF` for both unless given. Line cells are written head first. "Far" is B at `10,9,8` heading S, who simply swims
down the right bank. All results below were produced by running the code above.

| Case | Position | Step results (A/B) | After the round |
|---|---|---|---|
| Two friends | A `60,59,58` E, friends 61, 62; B far | friend/swim, friend/swim, swim/swim | A `63,62,61,60,59` |
| Rock | A as above, rock 61; B far | bump/swim, rest/swim, rest/swim | A `60,59`, friend on 58 |
| Bank | A `21,20,19` E; B `88,89,90` N | bump/swim, rest/swim, rest/swim | A `21,20`, friend on 19 |
| Own last pup | A `60,59,70,71` E, plan `RFF`; B far | swim three times | A `93,82,71,60` |
| Own line | A `60,59,58,69,70,71,72` E, plan `RFF`; B far | bump, rest, rest | A `60,59,58,69,70,71`, friend on 72 |
| Line of two | A `60,59` E, rock 61; B far | bump, rest, rest | A `60,59`, no friend added |
| Same free cell | A `60,59,58` E; B `62,63,64` W | bonk/bonk, rest, rest | nothing moved |
| Same friend | the same with friend 61 | bonk/bonk, rest, rest | nothing moved, friend 61 gone |
| Nose to nose | A `60,59,58` E; B `61,62,63` W | bonk/bonk, rest, rest | nothing moved |
| Their lead leaves | A `60,59,58` E; B `61,72,83` N | bump/swim, rest/swim, rest/swim | A `60,59`, friend on 58; B `28,39,50` |
| Their last pup | A `60,59,58` E; B `63,62,61` E | bump/swim, rest/swim, rest/bump | A `60,59`; B `65,64`; friends 58, 63 |
| Same rock | A `60,59,58` E; B `62,63,64` W; rock 61 | bump/bump, rest, rest | A `60,59`; B `62,63`; friends 58, 64 |

**A golden opening.** `matchRng('pup-golden', 'setup')`, then `matchRng('pup-golden', round)` for each `settle`:

| | A plan / B plan | Step results | Friends | A line, dir | B line, dir |
|---|---|---|---|---|---|
| set-up | rocks 6, 10, 47, 73, 110, 114 | | 34, 37, 48, 60, 72, 83, 86 | 90, 89, 88 E | 30, 31, 32 W |
| round 1 | `LFR` / `LFR` | swim/swim × 3 | unchanged | 69, 68, 79 E | 51, 52, 41 W |
| round 2 | `FFL` / `RFF` | swim/swim, swim/swim, friend/swim | 34, 37, 48, 72, 83, 86, 118 | 60, 71, 70, 69 N | 18, 29, 40 N |
| round 3 | `LFF` / `FLF` | swim/swim, swim/bump, swim/rest | 29, 34, 37, 48, 72, 83, 86, 118 | 57, 58, 59, 60 W | 7, 18 W |

**Symmetry.** Rotating a pond by half a turn, swapping the seats and swapping the plans must give the rotated result.
Checked over 3,000 random rounds; keep it as a test, because it is what "no first-mover advantage" means.

### 4.5 Preview and danger stripes

`logic/plan.ts`. The preview assumes the partner stays put. A cell holding their pups is a certain bump in step 1 and
a "maybe" in steps 2 and 3.

```ts
import { MIN_LINE, type Pond, type Seat } from './duel';
import { step, turned, type Turn } from './pond';
export type Sight = 'swim' | 'friend' | 'bump' | 'maybe';
/** My plan if nothing interferes. 'maybe': their pups float there now but may have moved by then. */
export function preview(pond: Pond, seat: Seat, plan: readonly Turn[]): { cells: number[]; sights: Sight[]; end: Pond } {
  const other = pond.parades[seat === 0 ? 1 : 0];
  let { line, dir } = pond.parades[seat];
  let friends = pond.friends;
  const cells: number[] = [], sights: Sight[] = [];
  for (const [k, turn] of plan.entries()) {
    dir = turned(dir, turn);
    const aim = step(line[0], dir);
    const theirs = other.line.includes(aim);
    cells.push(aim);
    if (aim < 0 || pond.rocks.includes(aim) || line.slice(0, -1).includes(aim) || (theirs && k === 0)) {
      sights.push('bump');
      if (line.length > MIN_LINE) { friends = [...friends, line[line.length - 1]]; line = line.slice(0, -1); }
      break;
    }
    const found = friends.includes(aim);
    sights.push(theirs ? 'maybe' : found ? 'friend' : 'swim');
    if (found) friends = friends.filter((f) => f !== aim);
    line = found ? [aim, ...line] : [aim, ...line.slice(0, -1)];
  }
  const mine = { line, dir };
  return { cells, sights, end: { ...pond, friends, parades: seat === 0 ? [mine, other] : [other, mine] } };
}
```

**Danger stripes** (calm only): the union of `preview(pond, theirSeat, plan).cells` over all 27 plans, without −1 and
without blocked cells. It uses only public information, never `opponentSealed` or a plan. The stripes are a planning
aid and change no rule, so partners at different comfort levels still play the same duel. Rolling and choppy show no
stripes; logs exist only in Classic.

### 4.6 The Match kit game

`logic/game.ts`:

```ts
import { defineGame, IllegalMove } from '@/core/match/game';
import { ALL_PLANS, isPlan, outcome, setupPond, settle, swimRound, type Plan, type Pond } from './duel';
import { botPlan } from './bot';
export interface DuelState {
  v: 1; pond: Pond; held: Plan | null;
  last: { from: Pond; plans: [Plan, Plan] } | null;
  tally: { friends: [number, number]; ouch: [number, number]; bonks: number };
}
export const duelGame = defineGame<DuelState, { plan: Plan }>({
  id: 'arcade-pup-parade.duel', name: 'Pup Parade', icon: '🐾',
  setup: ({ rng }) => ({ v: 1, pond: setupPond(rng), held: null, last: null, tally: { friends: [0, 0], ouch: [0, 0], bonks: 0 } }),
  turn: (s) => (outcome(s.pond) ? null : s.held ? 1 : 'both'),
  result: (s) => outcome(s.pond),
  moves: (s, seat) => (outcome(s.pond) || (s.held && seat === 0) ? [] : ALL_PLANS.map((plan) => ({ plan: [...plan] as Plan }))),
  move: (s, { plan }, seat, { rng }) => {
    if (outcome(s.pond)) throw new IllegalMove('This parade is already home');
    if (!isPlan(plan)) throw new IllegalMove('Pick three moves first');
    if (seat === 0) {
      if (s.held) throw new IllegalMove('Your plan is already locked in');
      return { ...s, held: plan };
    }
    if (!s.held) return s;                               // seat 1 checked alone: valid, nothing to swim yet
    const plans: [Plan, Plan] = [s.held, plan];
    const frames = swimRound(s.pond, plans);
    const count = (seat: 0 | 1, r: string) => frames.filter((f) => f.results[seat] === r).length;
    const { friends, ouch, bonks } = s.tally;
    return {
      v: 1, held: null, pond: settle(frames[2].pond, rng), last: { from: s.pond, plans },
      tally: {
        friends: [friends[0] + count(0, 'friend'), friends[1] + count(1, 'friend')],
        ouch: [ouch[0] + count(0, 'bump'), ouch[1] + count(1, 'bump')],
        bonks: bonks + count(0, 'bonk'),
      },
    };
  },
  ai: (s, seat, level, rng) => ({ plan: botPlan(s.pond, seat, level, rng) }),
  summary: (s) => (outcome(s.pond) ? `${outcome(s.pond)!.scores.join(' to ')} pups` : `Round ${s.pond.round + 1} of 15`),
  historyLimit: 2, minMoves: 3, staleDays: 3,
  rewards: { win: 0, aiWin: { easy: 0, medium: 0, hard: 0 } },
});
```

Seat 0's half is held in `state.held` for the instant between the two halves of one write; it is never stored
between rounds. `summary` must never mention a plan: it is shown in the partner's notification.

`testGame` with 200 random games passes on this definition (3,000 rounds, 3,600 bot moves checked, both seats win
equally often, largest document about 1.1 KB, never more than 14 friends).

### 4.7 The bot

The bot sees the pond, never the human's plan. `logic/bot.ts`:

```ts
import { ALL_PLANS, swimRound, type Plan, type Pond, type Seat } from './duel';
import { preview } from './plan';
import { CELLS, step, type Dir, type RngLike } from './pond';
/** How good a pond looks for `seat`: long line, short partner, a friend close by, room to swim. Integers only. */
export function worth(pond: Pond, seat: Seat): number {
  const me = pond.parades[seat].line, them = pond.parades[seat === 0 ? 1 : 0].line;
  const seen = new Uint8Array(CELLS);
  for (const list of [pond.rocks, me, them]) for (const c of list) seen[c] = 1;
  const queue = [me[0]], far = [0];
  let near = 20;
  for (let i = 0; i < queue.length; i++) {
    if (near === 20 && pond.friends.includes(queue[i])) near = far[i];
    for (let d = 0; d < 4; d++) {
      const n = step(queue[i], d as Dir);
      if (n >= 0 && !seen[n]) { seen[n] = 1; queue.push(n); far.push(far[i] + 1); }
    }
  }
  return 100 * me.length - 60 * them.length - 6 * near + 5 * Math.min(queue.length, 2 * me.length);
}
export function botPlan(pond: Pond, seat: Seat, level: 'easy' | 'medium' | 'hard', rng: RngLike): Plan {
  const rank = (s: Seat) => rng.shuffle(ALL_PLANS).map((plan) => {
    const seen = preview(pond, s, plan);
    return { plan, value: worth(seen.end, s) - (seen.sights.includes('maybe') ? 80 : 0) };
  }).sort((a, b) => b.value - a.value);
  const mine = rank(seat);
  if (level === 'easy') return [...mine[rng.int(0, 7)].plan];
  if (level === 'medium') return [...mine[rng.int(0, 1)].plan];
  const theirs = rank(seat === 0 ? 1 : 0).slice(0, 4);
  let best = mine[0].plan, top = -Infinity;
  for (const { plan } of mine) {
    let sum = 0;
    theirs.forEach((t, i) => {
      sum += (4 - i) * worth(swimRound(pond, seat === 0 ? [plan, t.plan] : [t.plan, plan])[2].pond, seat);
    });
    if (sum > top) { top = sum; best = plan; }
  }
  return [...best];
}
```

Each level against each, 100 games per pair and 520 for hard against hard:

| Pair | Wins | Ties | Rounds, median (10th to 90th) | Reached twelve | Ouches, bonks per game |
|---|---|---|---|---|---|
| Sleepy v Sleepy | 44 to 43 | 13 | 15 (15 to 15) | 6 % | 4.5, 0.5 |
| Sleepy v Clever | 4 to 93 | 3 | 15 (11 to 15) | 54 % | 2.8, 1.3 |
| Clever v Clever | 44 to 45 | 11 | 14 (10 to 15) | 63 % | 1.2, 2.4 |
| Clever v Wise Old | 15 to 74 | 11 | 12 (9 to 15) | 79 % | 1.1, 1.8 |
| Wise Old v Wise Old | 214 to 212 | 94 | 12 (9 to 15) | 74 % | 0.2, 2.8 |

A typical duel therefore needs 10 to 15 rounds. If real play shows most duels going the full fifteen, raise `FRIENDS`
to 9 before touching anything else (it must stay odd).

### 4.8 Classic

- The lead starts on cell 59 heading east with two pups. One friend is on the pond at a time. A **ripple** shows where
  the next one will surface.
- One step every `periodFor` ticks of the 60 Hz loop. The speed depends only on friends collected.
- 10 points per friend, and 5 more if it was **brisk**: reached within its distance at arrival (rows plus columns)
  plus two steps.
- Blocked cells: rocks, logs, your own pups except the last one, and the bank unless calm.
- **A breath before the bump.** When the next cell is blocked, the lead waits up to `grace` ticks for a turn that
  leads somewhere free. Any such turn is taken immediately.
- The run ends with a bump, or as a **full pond** if no free cell is left (112 friends).

| Friends | 0 | 4 | 8 | 16 | 32 | 60 |
|---|---|---|---|---|---|---|
| Calm: ticks per step | 22 | 22 | 21 | 19 | 16 | 13 |
| Rolling | 17 | 16 | 15 | 13 | 9 | 9 |
| Choppy | 15 | 14 | 13 | 11 | 8 | 8 |

**Comfort levers** (`describeComfort`):

- **Calm:** "Swim off one side, come back on the other. Slower water. Danger stripes while planning a duel."
- **Rolling:** "The pond as it comes."
- **Choppy:** "Quicker water, and two logs drifting across."

The two logs lie in rows 2 and 8, two cells long. Every fourth step row 2's log moves one cell east and row 8's one
cell west, wrapping round. A log waits while a pup or the friend is in its way, so it can never swim into you.

**The same pond for both partners.** Everything the seed decides is drawn the same way at every level and whatever the
player does. Rocks come from fork `rocks`. Log columns come from fork `logs` and are drawn even when there are no
logs. Friend number `k` has its own wish list, a shuffle of all open cells from fork `friend`, then fork `k`; it takes
the first cell on the list that is free. So both partners meet the same friends in the same places, except that a cell
covered by a pup or a log at that moment is skipped. Different levels in one challenge are allowed and shown by the
kit as a visible handicap.

`logic/classic.ts`:

```ts
import { allCells, distance, LOG_ROWS, placeRocks, rowOf, step, stepWrapped, type Dir } from './pond';
import { rng, type Rng } from '@/core/gamekit';
export type Comfort = 'calm' | 'rolling' | 'choppy';
export const FEEL = {
  calm: { start: 22, floor: 13, every: 5, grace: 12, wrap: true, logs: false },
  rolling: { start: 17, floor: 9, every: 4, grace: 6, wrap: false, logs: false },
  choppy: { start: 15, floor: 8, every: 4, grace: 4, wrap: false, logs: true },
} as const;
export const periodFor = (c: Comfort, got: number) =>
  Math.max(FEEL[c].floor, FEEL[c].start - Math.floor(got / FEEL[c].every));
export interface Log { row: 2 | 8; col: number; dir: 1 | 3; }              // covers col and col + 1, wrapping
export interface Swim {
  seed: string | number; comfort: Comfort; rocks: number[]; logs: Log[];
  line: number[]; dir: Dir; moved: Dir; queue: Dir[];
  friend: number; ripple: number; got: number; score: number; swift: number;
  par: number; age: number;                                                // brisk: distance at arrival, steps since
  steps: number; wait: number; hold: number; over: null | 'bump' | 'full';
}
export type SwimEvent = { t: 'step' } | { t: 'friend'; brisk: boolean; cell: number }
  | { t: 'over'; why: 'bump' | 'full'; cell: number };
const logCells = (logs: readonly Log[]) => logs.flatMap((l) => [l.row * 11 + l.col, l.row * 11 + ((l.col + 1) % 11)]);
/** The k-th friend's wish list: every open cell, in an order that depends on the seed and k alone. */
export const wishes = (root: Rng, rocks: readonly number[], k: number) =>
  root.fork('friend').fork(k).shuffle(allCells().filter((c) => !rocks.includes(c)));
function pick(s: Swim, k: number, first: number, avoid: number): number {
  const busy = new Set([...s.line, ...logCells(s.logs), avoid]);
  if (first >= 0 && !busy.has(first)) return first;
  return wishes(rng(s.seed), s.rocks, k).find((c) => !busy.has(c)) ?? -1;
}
export function startSwim(seed: string | number, comfort: Comfort): Swim {
  const root = rng(seed);
  const rocks = placeRocks(root.fork('rocks').shuffle(
    allCells().filter((c) => rowOf(c) !== 5 && !LOG_ROWS.includes(rowOf(c)))), 6, false);
  const at = root.fork('logs');
  const cols = [at.int(0, 10), at.int(0, 10)];
  const s: Swim = {
    seed, comfort, rocks,
    logs: FEEL[comfort].logs ? [{ row: 2, col: cols[0], dir: 1 }, { row: 8, col: cols[1], dir: 3 }] : [],
    line: [59, 58, 57], dir: 1, moved: 1, queue: [], friend: -1, ripple: -1, got: 0, score: 0, swift: 0,
    par: 0, age: 0, steps: 0, wait: periodFor(comfort, 0), hold: 0, over: null,
  };
  s.friend = pick(s, 0, -1, -1);
  s.ripple = pick(s, 1, -1, s.friend);
  s.par = distance(59, s.friend);
  return s;
}
export function steer(s: Swim, d: Dir): boolean {
  const last = s.queue.length ? s.queue[s.queue.length - 1] : s.dir;
  if (s.over || s.queue.length >= 2 || d === last || d === (last + 2) % 4) return false;
  if (s.queue.length === 0 && d === (s.moved + 2) % 4) return false;
  s.queue.push(d);
  return true;
}
/** One 60 Hz tick. Mutates its own run state (never stored or shared) and returns what happened. */
export function tick(s: Swim): SwimEvent[] {
  if (s.over || --s.wait > 0) return [];
  if (s.queue.length) s.dir = s.queue.shift()!;
  const feel = FEEL[s.comfort];
  const aim = (feel.wrap ? stepWrapped : step)(s.line[0], s.dir);
  const logs = logCells(s.logs);
  if (aim < 0 || s.rocks.includes(aim) || logs.includes(aim) || s.line.slice(0, -1).includes(aim)) {
    if (s.hold++ < feel.grace) { s.wait = 1; return []; }
    s.over = 'bump';
    return [{ t: 'over', why: 'bump', cell: aim }];
  }
  s.hold = 0; s.moved = s.dir; s.steps++; s.age++;
  const events: SwimEvent[] = [{ t: 'step' }];
  if (aim === s.friend) {
    s.line = [aim, ...s.line];
    const brisk = s.age <= s.par + 2;
    s.got++; s.score += brisk ? 15 : 10; if (brisk) s.swift++;
    events.push({ t: 'friend', brisk, cell: aim });
    s.friend = pick(s, s.got, s.ripple, -1);
    if (s.friend < 0) { s.over = 'full'; events.push({ t: 'over', why: 'full', cell: aim }); return events; }
    s.ripple = pick(s, s.got + 1, -1, s.friend);
    s.par = distance(aim, s.friend); s.age = 0;
  } else s.line = [aim, ...s.line.slice(0, -1)];
  if (s.logs.length && s.steps % 4 === 0) for (const l of s.logs) {
    const ahead = l.row * 11 + (l.dir === 1 ? (l.col + 2) % 11 : (l.col + 10) % 11);
    if (!s.line.includes(ahead) && ahead !== s.friend) l.col = l.dir === 1 ? (l.col + 1) % 11 : (l.col + 10) % 11;
  }
  s.wait = periodFor(s.comfort, s.got);
  return events;
}
```

`Swim` is device-only and mutated for speed. `startSwim`, `steer` and `tick` are still deterministic.

**Vectors.** `startSwim(7, …)` gives rocks 4, 40, 75, 81, 86, 110, first friend 94 and ripple 78 at every level. In
choppy the logs start at columns 10 (row 2) and 2 (row 8). The first wishes are 94, 66, 60, 102 for friend 0,
78, 36, 38, 85 for friend 1 and 46, 62, 98, 89 for friend 2.

**Golden run.** `startSwim(7, 'rolling')`. Before tick `t` (counting from 0) call `steer`: 50 S, 101 W, 186 N, 203 E,
220 N, 271 E, 339 S, 355 W, 403 N, 483 E. The run ends on the bank after 490 ticks and 28 steps with 5 friends, all
brisk, **75 points** and the line 3, 14, 25, 36, 47, 58, 59, 60.

`RULES_VERSION = 1` covers 4.1 and 4.8. Bump it when any draw, number or rule of Classic changes. Duel rule changes
bump `DuelState.v` instead.

### 4.9 Edge cases

| Situation | What happens |
|---|---|
| Both plans arrive within the same second | Both phones try to resolve; compare-and-set stores one; the other adopts it silently |
| I lock in offline | The sealed plan is queued and shown as locked. It is delivered on reconnect; the round resolves when either phone next has the lobby or the duel open |
| The partner's plan was already in when mine arrives late | The same: whichever phone sees both plans first resolves |
| I try to lock in twice, or on two devices | The kit refuses the second: "Your move is already locked in." |
| Both reach twelve in the same round | The longer line wins; equal is a tie |
| A parade is boxed in | It keeps getting ouches and shrinks to two, which usually opens a way out. Fifteen rounds is the limit in any case |
| A pup slips off onto a cell | The cell held that pup, so it is always free for it. Two parades never drop on the same cell |
| Fewer free cells than friends needed | Place as many as fit |
| The duel drifts closed while my plan is sealed | The plan is put away with it, unopened; the banner explains |
| Resigning | Menu row "Swim home early". Before round 3 ends the kit calls the match off with no result. Later the other seat wins with reason `resign`; the rope does not move |
| The app is closed during a replay | It plays again next time |
| Pausing on the exact tick of a bump | Nothing advances while paused; the breath continues after resume |
| A swipe back into my own line | Ignored, also when it is buffered behind another turn |
| Three swipes within one step | The third is dropped |
| Rotation or resize mid-run | The canvas rescales; logical units and rules do not change |

---

## 5. Data model

### 5.1 Collections

| Collection | Owner | Contents | Privacy | Write |
|---|---|---|---|---|
| `arcade-pup-parade.duel.matches` | Match kit | `MatchDoc<DuelState, { plan: Plan }>`, one per duel or practice match, about 1 KB | shared | compare-and-set per round |
| `arcade-pup-parade.duel.match-sealed` | Match kit | one locked plan per seat and round, deleted after the round | **sealed** by the server until both exist | write-once |
| `arcade-pup-parade.duel.match-marks` | Match kit | "result recorded" markers | shared | kit-internal |

Classic uses `arcade-kit` collections only. The module creates no collection of its own in v1.

`DuelState` (4.6), field by field:

| Field | Meaning |
|---|---|
| `v` | 1 |
| `pond.round` | rounds completed, 0 to 15; equals `match.moveCount` |
| `pond.rocks`, `pond.friends` | sorted cell numbers |
| `pond.parades[seat]` | `line` head first, `dir` the lead's heading |
| `held` | seat 0's plan inside one resolving write, otherwise `null` |
| `last` | the pond before the latest round and both plans: exactly what a replay needs |
| `tally` | friends collected and ouches per seat, and bonks |

Cells are stored as short number lists instead of a packed string: at most about 50 numbers, readable in tests, and
the largest document seen in 200 random games was 1,077 bytes. Use `packCells` only to feed `PackedBoardPreview`.

### 5.2 Why the Match kit, not `useSealedPair`

The architect's brief names arcade-kit's sealed pair, and `useSealedPair` would keep a plan just as secret. This spec
uses the Match kit's simultaneous turns, which put the same server-side seal around each plan **and** already provide
the resolving compare-and-set, turn notices, the bot seat, rematch, once-only results, the wave and the three-day
drift (`staleDays: 3`). With `useSealedPair` this module would have to build all of those. Do not mix the two.

Consequences to respect:

- Never write match documents directly. Use `useMatches`, `useMatch` and `MatchShell`.
- The kit pays the rewards. Do **not** call `rewardMoment('versus.played')`.
- The drift clock is the match's `updatedAt`, that is the last resolved round. A locked plan does not extend it. The
  kit puts stale matches away about 2.5 s after a lobby opens, once per app session.

### 5.3 Device preferences (`@/core/prefs`) and settings

| Key | Kind | Value |
|---|---|---|
| `arcade-pup-parade.seen` | device | `Record<matchId, number>`: last round shown; keep the newest 12 |
| `arcade-pup-parade.plan` | device | `{ id: matchId, n: moveCount, plan: Turn[] }`: the half-made plan; ignored if `n` differs |
| `arcade-pup-parade.roped` | device | match ids already passed to `recordOutcome`; keep 30 |
| `arcade-pup-parade.howto` | device | how-to has been shown |
| `arcade-pup-parade.steer` | `useMySetting` | `'swipe'` (default) or `'pad'` |

**Drafts.** `useRunDraft(context)` works (`KIT_CAPS.drafts` is true) for **daily and challenge runs only**. Classic saves
`{ elapsedMs, blob: JSON.stringify({ v: RULES_VERSION, swim }) }` after each friend, on pause and on leaving; it is
under 1 KB against a limit of 8,192 characters. Opening the same dip or challenge again finds the draft and starts
paused under "Carry on with 14 in line", in the comfort level stored in `swim`. A draft with another `v` or one that
does not parse is cleared and the run starts fresh. Do **not** clear it on leaving, or a sealed pond could be practised
without end; `submitRun` clears it. Free runs keep nothing: closing the app forgets them.

### 5.4 Writes and connection

| Action | Offline |
|---|---|
| Start a duel or practice, rematch, resign | Needs the server; the kit's sentence is shown |
| Lock in a plan (partner duel) | Works and is delivered later |
| Lock in a plan (practice) | Needs the server |
| Resolve a round | Needs the server; retried by either phone on the next visit |
| Classic | Works; `submitRun` follows arcade-kit's offline rules |

No channel is used. When both partners are in the duel, documents arrive fast enough for a round to feel live, and
presence is shown by the shell.

---

## 6. Content needed

### 6.1 How to play (three cards)

1. **Gather a parade.** "Swim to a friend and it joins your line. First to twelve wins, or the longer line after
   fifteen rounds."
2. **Plan in secret.** "Pick three moves each. Nobody sees a plan until both are locked in, then all six happen
   together."
3. **Mind your nose.** "Bump a rock, the bank or a line and your last pup slips off. Meet head-on and you both just
   bonk. Ponds with no plans for three days drift closed."

Classic replaces the cards with: "Swipe to steer. The ripple shows where the next friend will surface. Get there
quickly for a few extra points."

### 6.2 Bot sheet

| Level | Line |
|---|---|
| Sleepy Otter | "Follows whatever looks shiny." |
| Clever Otter | "Goes straight for the nearest friend." |
| Wise Old Otter | "Thinks about where you will go." |

### 6.3 Result lines (`content/lines.ts`)

Six lines per set, chosen with `seedFrom('pup-line', matchId) % 6`, so both partners read the same one. Maximum 90
characters. Placeholders `{winner}`, `{other}`, `{a}`, `{b}`. They credit both and never use "lose", "beat" or "fail".

- `twelve`: "{winner} leads a full dozen home. {other}'s parade cheers from the bank."
- `twelve`: "Twelve in a row! The ducks have asked for a timetable."
- `rounds`: "{a} to {b} as the sun goes down. {winner} ties the knot."
- `close` (difference of one): "One pup in it. That pup is unbearable now."
- `tie`: "Dead level. The two parades merge and nobody can tell who started it."
- `bonky` (four bonks or more, checked first): "So many nose bonks. Have you considered just holding paws?"
- `rounds`: "{other} had the scenic route. {winner} had the pups."
- `tie`: "Same length, same sunset, same Shells."

Sets: `twelve`, `rounds`, `close`, `tie`, `bonky`. Total 30.

### 6.4 Pup names (`content/names.ts`)

60 names, one or two short words, gender-neutral, sea, snack or nonsense. The k-th friend of a Classic run is
`NAMES[order[k % 60]]` with `order = rng(seed).fork('names').shuffle(indices)`, so both partners in a challenge meet
the same pups. The name floats up for 700 ms when a pup joins. The results screen shows the roll call: "Tonight's
parade: Pebble, Noodle, Biscuit and 11 more."

Examples: Pebble, Noodle, Biscuit, Little Fig, Barnaby Splash, Turnip, Sock, Dumpling, Captain Crumb, Moss.

### 6.5 Captions

| Moment | Text |
|---|---|
| Preview meets bank / rock / own line / their line | "That would bump the bank." / "There's a rock there." / "Your own pups are in the way." / "{partner}'s pups are there right now." |
| Preview "maybe" | "Their pups are here now. They may have moved by then." |
| Preview collects | "One friend on the way." / "Two friends on the way!" / "All three. Bold." |
| Locked in | "Locked in. {partner} can take their time." |
| Partner has planned, I have not | "{partner} has planned. No peeking." |
| Classic ends on bank / rock / log / own line / full pond | "Nose, meet bank." / "The rock was there first." / "A log had right of way." / "You caught up with yourself." / "The whole cove is in your parade. Every last one." |

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

**Rewards.** Both partners always get the same.

| Moment | Who gets what | Paid by |
|---|---|---|
| A partner duel ends after at least three rounds | 5 Shells and 5 Bond XP each, no win bonus | Match kit (`rewards: { win: 0 }`) |
| A practice match ends | 2 Shells for the player, no bonus for winning | Match kit |
| First Classic run of the day; personal best | arcade-kit's standard amounts | `submitRun` |
| Challenge revealed; daily done; daily both | arcade-kit's standard amounts | arcade-kit |

**Kelp Tug.** For every finished partner duel whose `result.reason` is not `'resign'`:

```ts
recordOutcome({ gameId: 'arcade-pup-parade', kind: 'versus', key: `duel:${matchId}`,
  winner: result.winner === 'draw' ? 'tie' : match.players[result.winner as 0 | 1] });
```

Call it from the result card and from a sweep over `useMatches().finished` in the lobby, skipping ids in
`arcade-pup-parade.roped`, practice matches and matches finished more than 14 days ago (the kit prunes its
idempotency ledger after 30 days).

**Notifications**, all event-driven and sent by the kits: one collapsing "Your turn in Pup Parade" item per duel, with
the body "{name} has locked in a move — your turn to choose." or "{name} moved · Round 5 of 15"; one item when a duel
ends; the wave; arcade-kit's challenge items. The module sends none itself. Nothing is sent when a duel drifts closed.

**Activity feed.** The Match kit posts each finished partner duel once. arcade-kit posts new raft bests and reveals.

**Stats.** Match kit: win, loss or draw per member with the final line as score, partner and bot kept apart.
arcade-kit: Classic bests and rivalry. `RunResult.detail` for Classic is `{ friends, brisk }`.

---

## 8. Juice and delight

| Moment | Look | Sound | Haptics |
|---|---|---|---|
| Swim | Each otter glides cell to cell, pose `swim`, a V-shaped wake behind the lead; pups follow with a tiny delay per position | none (it would never stop) | none |
| A friend joins | It leaps (`leap`) in an arc onto the tail, six droplets, its name floats up; the hop runs down the line like a wave, 40 ms per pup | `playChainPop(line length)`: one step up the scale per pup | `light` |
| Brisk | A small "+5" with a comet tail | a soft grace note 60 ms before the pop | none |
| Plan slot filled | Ghost lead hops to the next cell | `tick` | `tap` |
| Lock in | Strip folds into a clam that snaps shut | `flip` | `light` |
| Plans revealed | Both clams open, arrows fan out | two `tick`s | none |
| Ouch | The lead squashes 15 % against the obstacle, pose `ouch`; the last pup spins off, blinks and floats | a short low `sfx.tone`, then a squeak | `light` |
| Bonk | Both leads bounce back a third of a cell with a ring of stars, look at each other, then both `cheer`. The contested friend dives with a plop | a hollow double knock | `light` on both phones |
| Line of 11 | The lead's garland glows for the rest of the duel | none | none |
| Twelve | The parade swims one lap round the bank and off into the sunset; both otters high-five, whoever won | `win` on both phones | `success` |
| Classic record passed | A paper flag pops up on the last pup and stays | one bell | `light` |

The leads are the couple's own otters (`otterColors(member)`). Pups are the same sprite at 70 %, lightly tinted
towards the parade's colour. Resting parades float on their backs. While the partner has not planned, their lead
naps. If both partners are in the duel, both leads wave when the round begins.

Avoid shaking the board: the hop travelling down a long line is the signature effect and needs a calm stage.

---

## 9. Accessibility and settings

- **Steering without gestures.** The duel is fully playable with buttons, all at least 44 px. Classic has the `DPad`
  option, and keyboard arrows work everywhere. The 28 px pond cells are only ever a shortcut.
- **Not by colour alone.** My line has a solid outline and the partner's a dashed one. Rocks, logs, friends and
  "maybe" cells differ in shape. Danger stripes are a pattern.
- **Screen reader.** The duel pond has an `aria-label` such as "Round 5. You lead 7, heading east, column 3, row 9.
  Jo leads 6. Seven friends." Moves announce through one polite live region: "Left to column 3, row 8. A friend." The
  replay ends with a sentence: "You swam two, then bumped a rock. Jo picked up one friend. 6 to 7." Classic is a
  real-time canvas game; its label says so and points to Practice as the untimed alternative.
- **Reduced motion or calm effects** (`useCalmEffects`): no glide, hop wave, squash, stars or lap. Steps cut from cell
  to cell with a 200 ms cross-fade; the replay timing is unchanged. Classic moves cell by cell without interpolation.
- **Sound off** loses nothing: each sound has the visual twin in section 8.
- **No clocks** on planning, ever. Classic pauses with the shell and resumes with a count of three.
- **Settings** in the pause sheet and the match menu: Steering (swipe or pad), `<CalmEffectsRow />`, comfort through
  the kit. `arcade.leftHanded` mirrors the pad's position. It does not swap the left and right turn buttons.
- Both themes: water, rocks and outlines come from `useThemeColors`; the dashed outline has at least 3:1 contrast
  against the water in both.

---

## 10. Acceptance checklist

1. All vectors in 4.4 pass, including the golden opening, and the half-turn symmetry test over 1,000 random rounds.
2. `testGame(duelGame, { randomPlayouts: 200 })` passes, with a `check` that no two things share a cell, both lines
   are at least 2 and every running pond has at least 7 friends.
3. 1,000 seeds: each pond, duel and classic, has six rocks and `pondIsFair` holds; duel ponds are symmetrical.
4. The golden Classic run gives exactly 75 points after 490 ticks. Rocks, wish lists and names for one seed are
   identical at all three comfort levels.
5. Nothing in `logic/` uses `Math.random`, `Date`, trigonometry or `Math.pow`. A test scans the source for them.
6. **Two phones, one round.** A starts a duel, plans `LFR` and locks in. B gets one inbox item. B's screen says A has
   planned, and A's plan is nowhere in B's page or local cache. B locks in. Both phones play the same replay and then
   show equal ponds, "Round 2 of 15" and an empty plan strip.
7. **Two phones, partner away.** With A's page closed, B locks in second. When A opens the inbox link, the replay plays
   first and planning follows. Reloading during the replay plays it again; reloading after it does not.
8. Both phones locking in at the same instant produce exactly one resolved round, with no error on either phone.
9. Locking in while offline shows the closed clam; after reconnecting the round resolves without another tap.
10. A finished duel never shows a result, line count or Rematch button before its last replay is over or skipped.
11. The end pays both partners the same amount once, posts one feed item and moves the rope once, however often either
    phone reloads. A tie moves the together meter; a resigned duel moves nothing.
12. With the match's `updatedAt` more than three days old, opening the lobby puts the duel away; the match page shows
    "drifted closed", and no stat, reward or feed item appears.
13. The lobby badge reads "Plan round n" before I lock in, "Locked in" after, and "Watch round n" when a replay is due.
14. The preview marks a certain bump, a maybe and each friend correctly for the cases in 4.4. A plan ending in an ouch
    can be locked in. Danger stripes appear only in calm.
15. A practice match can be finished against each level. The bot answers in the same write as my plan, and its plan
    does not change when mine does.
16. Classic: a 3-turn stair-step can be drawn in one touch; a turn made within the breath before a bump saves the run;
    reversing never ends it; "Dip again" starts within 300 ms.
17. `?daily=` and `?challenge=` runs use the given seed and context and submit once. Leaving a run submits nothing, and
    opening the same dip or challenge again carries on from the draft.
18. Calm wraps at all four sides. In choppy a log never moves onto a pup or the friend.
19. Unpaired: Classic and Practice work and the duel card shows the partner gate. Every state in section 3 has a
    screen with no dead end.
20. At 360 × 640 the duel fits without scrolling with the lock button in reach. Both themes are legible, there are no
    console errors, and Classic holds 60 fps with 60 in line on a mid-range phone.
21. `node scripts/check.mjs arcade-pup-parade` and `node scripts/play.mjs arcade-pup-parade` pass, and the
    screenshots have been looked at.

---

## 11. Build notes

### 11.1 Size, files and order

About 1,400 lines without tests; roughly 350 of them are the logic above.

| File | Contents |
|---|---|
| `feature.ts` | id, title "Pup Parade", tagline "Secret plans, tiny otters, one small pond", icon 🐾, `shelf: 'arcade'`, `models: ['versus', 'async-turns']`, `minutes: [1, 3]`, `soloPlay: 'full'`, `offlineSolo: true` |
| `App.tsx` | routes, `useArcadeLaunch`, Classic run state |
| `logic/pond.ts`, `duel.ts`, `plan.ts`, `bot.ts`, `game.ts`, `classic.ts` | section 4, verbatim apart from comments |
| `view/PondCanvas.tsx`, `view/drawPond.ts` | one renderer for planning, replay and Classic: water, rocks, friends, lines, marks |
| `view/PlanBar.tsx` | plan strip, steering row, undo |
| `screens/Lobby.tsx` | lobby, `DuelStatus`, bot sheet, past ponds, rope sweep |
| `screens/Duel.tsx`, `screens/RoundReplay.tsx`, `screens/DuelResult.tsx` | 3.2 to 3.4 |
| `screens/Classic.tsx` | shell, loop, swipes, results |
| `content/lines.ts`, `content/names.ts`, `content/howto.tsx` | section 6 |
| `README.md`, `e2e.play.mjs`, `logic/*.test.ts` | notes, two-phone scenario, tests |

Build order: `logic/` with its vectors → `PondCanvas` with a still pond → planning and preview → `RoundReplay` → duel
through the Match kit → Classic with `submitRun` → daily and challenges → bot sheet → juice.

### 11.2 Unit tests

- **Resolution:** every row of 4.4; the golden opening; symmetry; a pup dropped in step 1 and collected in step 2.
- **Growth and end:** twelve in one parade, in both, equal and unequal; twelve reached and dropped again in one round;
  round 15 with a leader and with a tie; no end at round 14 with eleven.
- **Plan validation:** two moves, four moves, unknown letters, `null`, a second plan from seat 0, any plan after the
  end; seat 1's half checked alone leaves the state unchanged.
- **Spawning:** `settle` keeps existing friends, fills to seven, uses no taken cell and is repeatable; `pondIsFair`
  refuses a dead end, a split pond and a log row pinched between two rocks.
- **Classic:** golden run; period table; brisk at exactly `par + 2` and at `par + 3`; the breath at `grace` and one
  tick later; the turn buffer; wrap on four sides; logs waiting; the full pond (112 friends).
- **Preview:** certain, maybe and friend marks; it stops after a bump. **Bot:** legal and repeatable at each level.

### 11.3 Classic balance (measured)

A path-finding bot that never plans beyond the current friend, with a chance of missing each turn, 60 seeds per row:

| Bot | Calm, median points | Rolling, median (10th to 90th) | Choppy, median | Rolling, median time |
|---|---|---|---|---|
| misses 8 % of turns | 360 | 195 (30 to 385) | 105 | 31 s |
| misses 3 % | 525 | 380 (60 to 545) | 135 | 55 s |
| misses none | 850 | 540 (440 to 645) | 250 | 98 s |

This suggests that a relaxed first try lands around 80 to 200 and a very good run around 600. It is a guess from
bots, to be checked with real thumbs. The first things to tune are `start` and `floor` in `FEEL`.

### 11.4 Risks and bindings

- **Duel feel is reading, not luck.** If testers call rounds random, strengthen the danger stripes and show them to
  everyone before changing a rule. If they call them slow, shorten the replay, not the plan.
- **Spoilers.** The kit records the result, and may show a Shells toast, while the last replay is still running. The
  amount is the same for both partners, so it does not reveal who won. Everything else must wait for `seen`.
- **`useMatch` once per page.** Mount it in the route component and pass the value to both the replay and the shell.
- **Bot time.** Wise Old Otter took up to about 45 ms for a cold first call on a desktop-class machine, so expect up to
  about 200 ms on a mid-range phone. Call it after the clam animation has started. If it is too slow, cut `theirs`
  from 4 to 2.
- **Swipes.** `GameCanvas`'s own swipe waits for 30 px by default. Implement the 18 px moving anchor from 3.5 on
  `onDown` and `onMove` in CSS pixels.
- **Interpolation** in Classic is `1 - wait / periodFor(comfort, got)`; clamp it to 1 during the breath. Never write
  drawn positions back. A wrapping otter is drawn twice, once at each side.
- **Kit readiness.** arcade-kit and the Match kit's simultaneous turns, `MatchShell` and `staleDays` are all implemented.
- **Two-phone script.** The ponds are canvases, so in development builds expose `window.__pup = { duel(): Pond | null,
  classic(): Swim | null, steer(dir: Dir): boolean }`. The planning buttons carry `data-turn="L|F|R"`, the lock button
  `data-testid="lock-plan"` and the replay `data-testid="round-replay"`. Scenario: items 6 and 7 of the checklist,
  then a Classic run on A that ends on the bank and shows its results.

### 11.5 Request to file (does not block the build)

`docs/requests/arcade-kit--pup-parade-par.md`: the catalog's par for `classic` is 5 → 60, which counts friends. The
variant is scored in points with 10 per friend, so it should read **80 → 600**, the band `arcade-daily-dip` already
uses.

### 11.6 Scope

**v1:** pond and duel logic, Planning Duel with sealed plans, preview, replay, result card and drift; Classic with
three comfort levels, daily and challenges; how-to; both themes; tests and the two-phone scenario. Practice is "next"
in the brief, but the Match kit runs it from the `ai` function above, so ship it if the bot sheet fits the session.

**If time runs short, cut in this order:** past ponds, the roll call and names, the pad, the bot sheet. Never cut: the
replay before the result, the preview, the vectors, reduced motion.

**Later:** a guest book collecting every pup name the two of you have met; live co-op with two parades gathering from
one pond without crossing; larger ponds; drifting logs or currents in the duel; a "same plan" flourish when both
chose identical moves; replaying a whole finished duel in thirty seconds.

---

## Changes

Review pass, for anyone who has already started from this file:

- 4.3: a comment said five friends; the rule and the code are seven (`FRIENDS = 7`). No behaviour changed.
- 4.8: `rng` is imported from the game kit's entry, `@/core/gamekit`.
- 5.3: drafts cover daily and challenge runs only and survive leaving; checklist 17 follows.
- 11.4: the kit is finished. All vectors in 4.4 and 4.8 and `testGame` with 200 games were run again and pass.
