# The Tide (bot harness) — `table-bot-kit`

Kind: kit · Size: M · Priority: 1 · Depends on: `table-core-kit` (types only) and `@/core/gamekit` (seeded
generator). Lives in `src/kits/table-bot-kit/`, public entry `index.ts`. Headless: no React, no screens, no
documents. Binding inputs: `docs/BRIEF.md`, `docs/specs/table/_overview.md` (sections 3.3, 3.5, 4.3, 6, 8) and
`docs/research/table--digital-tabletop-ux.md` section 2.

Every number here is a starting value for tuning unless it is marked as a hard limit.

---

## 1. Summary and fantasy

The Tide is the house opponent at the Driftwood Table: the third player who is always free when your partner is
not. This kit is the engine behind it. Any game that implements the `TableGame` contract gets a believable
opponent at three levels (Ripple, Swell, Surge), a hint button, and a shared rival for Us vs the Tide, by
writing one evaluation function or one policy function and a two-line worker file.

What makes it good for two: it is the reason nobody is ever left waiting, it is the thing the couple can gang
up on together, and it is honest. The Tide sits in a seat like a person does. It sees only what that seat sees,
rolls the same dice, draws from the same deck, makes mistakes a person would make, says in plain words how
often it slips on purpose, and never taunts.

---

## 2. Modes and two-player model

The kit has no mode of its own. It answers one question, "what would the Tide play here?", for whichever
session asks. All computation is local to one phone; nothing in this kit touches the network.

| Where the Tide appears | Who asks | Where it is computed | What each partner sees | Partner away or offline |
|---|---|---|---|---|
| **Solo practice** (`solo`) | `useSoloSession` on my phone | My phone (worker, or main thread as a fallback) | I see a short "thinking" beat, then the Tide's move animated with the game's normal events. My partner sees nothing: solo games are private documents and are never posted. | Works fully offline, including in airplane mode. This is the main answer to "my partner is busy". |
| **Us vs the Tide** (`team`) | `useTableSession` on the phone of whoever just moved | The mover's phone, straight after their move | The mover sees their move, the beat, then the Tide's reply. The other partner, now or tonight, opens the match and Catch-up replays both: their partner's move, then the Tide's reply. Then it is their go. | The Tide never waits for the absent partner, and the absent partner never waits for the Tide: its reply is already committed when they open the match. |
| **Hint** (solo only in v1) | The shell's hint button | My phone | A hint mark on the board for the move the Tide would play from my seat, using only my view. | Offline is fine. |
| Partner match (`partner`), one-phone (`tabletop`) | nobody | — | The Tide never takes a partner's seat and never pretends to be them. | Not applicable. |

Rules that make the two-phone behaviour safe (the first three are this kit's guarantees, the last two are the
integration contract with core, which owns sessions and commits):

1. **Stateless.** A decision depends only on `(view, seat, level, seed)` and the game's `BotSpec`. Nothing is
   remembered between calls, so either phone can compute any Tide move at any time.
2. **Repeatable.** With the same four inputs, and a search that ends on its depth, rollout or node cap (the
   normal case), both phones choose the same move (4.10). A race between two phones therefore produces the
   same move twice, and compare-and-set lets exactly one land.
3. **Always answers.** If a legal move exists the handle resolves with a legal move, even if the worker fails
   to start, crashes, times out or the strategy throws (4.11, 4.13).
4. **Seed convention (core).** Core calls `choose(view, tideSeat, level, seed)` with
   `seed = "<match seed>/tide/<n>"`, where `n` is the number of the commit (in solo, of moves so far). This ties the Tide's small random choices to the position in the match,
   so reloading the app cannot re-roll a Tide blunder into a different move.
5. **Who computes (core).** In team mode the phone that commits a human move also computes the Tide's reply and writes it
   as a follow-up step of the **same batch** (looping while `toMove` is still the Tide's seat), so no match is ever left
   waiting for the Tide and no second phone has to step in. In solo the reply is its own local commit; if the app closed
   while the Tide was thinking, core asks again at the next opening and gets the same answer (rule 2). Core passes four
   arguments only. The shell sets the pace of the handle: 1 in solo, 0 in team mode (`setPace`), where it shows the beat
   itself before it animates the reply.

"Your turn" notifications, feed posts and rewards are never produced by this kit. A Tide move never notifies
anyone by itself; core notifies the other partner because the seat flipped back to the couple.

---

## 3. Screens and flows — public API

There are no screens. This section is the complete public surface of `@/kits/table-bot-kit`. It is a superset
of the sketch in overview 4.3: every name and signature there still type-checks. Additions are listed in 3.9.

### 3.1 Constants and level tuning

```ts
import type { TableGame, Seat, Outcome, BotLevel, BotChooser, SeedCursor } from '@/kits/table-core-kit';

export const BOT_LEVELS: readonly BotLevel[];       // ['ripple', 'swell', 'surge']
export const WIN = 1_000_000;                        // score of a win on the board, before the ply discount
export const MAX_PLY = 128;
export const DECISIVE = WIN - MAX_PLY;               // |score| >= DECISIVE: a forced result was seen
export const BLUNDER_ANY = 1e9;                      // blunderSpan value meaning "may overlook anything"
export const PROTOCOL_VERSION = 1;

export interface LevelTuning {
  depth?: number;            // alphaBeta, expectimax: deepest iteration in plies (one ply = one apply). Default 4.
  rollouts?: number;         // monteCarlo: playouts per decision. Default 300.
  maxNodes?: number;         // optional hard node cap; when it binds, the result is identical on every device
  timeBoxMs: number;         // wall-clock budget for the search alone (the thinking beat is separate)
  blunderRate: number;       // chance per decision of a deliberate slip (4.7)
  blunderSpan?: number;      // how much worse than the best a slip may be, in evaluation units (4.7)
  evalNoise: number;         // standard deviation of the noise added to root scores, in evaluation units
  thinkMs: [number, number]; // shortest and longest thinking beat, measured from the call to the answer
}
export const DEFAULT_LEVELS: Record<BotLevel, LevelTuning>;                         // table in 4.9
export function tuneLevels(patch: Partial<Record<BotLevel, Partial<LevelTuning>>>): Record<BotLevel, LevelTuning>;
```

### 3.2 Strategies

```ts
export interface Scored<M> { move: M; score: number }

/** What a search hands to the humanizer: every root candidate, best first. */
export interface Ranked<M> {
  moves: { move: M; score: number; exact: boolean }[];   // exact false: score is only an upper bound
  scored: boolean;          // false when a rule-based policy returned a bare move (no humanizing applies)
  depth: number; nodes: number; timedOut: boolean;
}
export interface SearchContext<S, M> {
  game: TableGame<S, M, any, any>; view: S; seat: Seat; level: BotLevel; tune: LevelTuning;
  rng: () => number;        // floats in [0, 1) from the decision's 'search' stream
  now: () => number;        // milliseconds; performance.now by default, injectable in tests
  deadline: number;         // now() value after which the search must stop
}
export interface SearchJob<M> {
  step(sliceDeadline: number): boolean;   // do some work; true when finished. Always makes progress.
  result(): Ranked<M>;                    // valid once step returned true
}
export interface Strategy<S, M> {
  readonly name: string;                                    // 'alphaBeta', 'greedy', 'ruleBased', ...
  describe(tune: LevelTuning): string;                      // one honest sentence for the level card (6.2)
  effective?(tune: LevelTuning): LevelTuning;               // what really applies, for the level card (4.6)
  begin(ctx: SearchContext<S, M>): SearchJob<M>;            // resumable search, used by worker and fallback
  /** Whole decision in one synchronous call: search to completion, then humanize. No thinking beat. */
  pick(game: TableGame<S, M, any, any>, view: S, seat: Seat, tune: LevelTuning, rng: () => number): M;
}

export function alphaBeta<S, M>(o: {
  evaluate(s: S, seat: Seat): number;        // from seat's point of view; see 4.3 for scale and limits
  order?(s: S, moves: M[]): M[];             // static ordering; may also drop moves (candidate restriction)
  quiet?(s: S): boolean;                     // false: do not stop the search here (captures pending ...)
  noisy?(s: S, moves: M[]): M[];             // the moves worth extending on (captures, promotions)
  drawScore?: number;                        // default 0
  maxQuiesce?: number;                       // extra plies; default 6 with noisy, 2 with quiet only
}): Strategy<S, M>;

export function greedy<S, M>(o: { score(s: S, m: M, seat: Seat): number }): Strategy<S, M>;

export function ruleBased<S, M>(
  pick: (view: S, legal: M[], seat: Seat, level: BotLevel, rng: () => number, tune: LevelTuning) => M | Scored<M>[],
  o?: { describe?: string },
): Strategy<S, M>;

/** Choose a strategy per position: placement versus firing, midgame versus exact endgame. */
export function switchStrategy<S, M>(
  choose: (view: S, seat: Seat, level: BotLevel, rng: () => number, tune: LevelTuning) => Strategy<S, M>,
  o?: { describe?: string }): Strategy<S, M>;
/** Run a strategy with some tuning fields replaced (for example a deeper, slower exact endgame). */
export function withTuning<S, M>(
  inner: Strategy<S, M>, patch: Partial<LevelTuning> | ((view: S, tune: LevelTuning) => Partial<LevelTuning>)): Strategy<S, M>;

// Later (4.14, 4.15). Not exported until they are real; the kit ships no stubs.
export function expectimax<S, M>(o: { evaluate(s: S, seat: Seat): number;
  chances?(s: S): { p: number; state: S }[] | null; chanceCap?: number }): Strategy<S, M>;
export function monteCarlo<S, M>(o: { determinize?(view: S, seat: Seat, rng: () => number): S;
  playout?(s: S, rng: () => number): Outcome; maxPlies?: number; ucb?: number;
  scoreUnfinished?(s: S, seat: Seat): number }): Strategy<S, M>;
```

### 3.3 The spec a game ships

```ts
export interface BotSpec<S, M> {
  game: TableGame<S, M, any, any>;
  strategy: Strategy<S, M> | Record<BotLevel, Strategy<S, M>>;
  levels: Record<BotLevel, LevelTuning>;
  /** Replace the seed cursor(s) inside a view. Default: the generic scrub in 4.1. Rarely needed. */
  reseed?(view: S, fresh: SeedCursor): S;
  /** Any deliberate weakness that is not expressed by LevelTuning must be written here (4.1 rule 5). */
  disclosures?: Partial<Record<BotLevel | 'all', string[]>>;
  /** false switches hints off for this game. Default: Surge strategy, no slips, 600 ms box. */
  hint?: false | { level?: BotLevel; timeBoxMs?: number };
}
```

### 3.4 Running a decision

```ts
export interface SearchInfo {
  strategy: string; level: BotLevel; where: 'worker' | 'inline';
  depth: number; nodes: number; searchMs: number; thinkMs: number;
  timedOut: boolean;                       // the clock, not a cap, ended the search
  blundered: boolean;                      // a deliberate slip was played
  nudged: boolean;                         // evaluation noise changed the choice
  gap: number | null;                      // best minus second-best searched score, when scored
  top: { key: string; score: number }[];   // up to three best candidates, by moveKey
  degraded?: 'worker-failed' | 'strategy-error' | 'illegal-move';
}
export interface Decision<M> { move: M; info: SearchInfo }

/** The whole pipeline, synchronously: mask, scrub, search, humanize. Pure given its arguments. */
export function decide<S, M>(spec: BotSpec<S, M>, view: S, seat: Seat, level: BotLevel, seed: string,
  o?: { purpose?: 'move' | 'hint'; now?: () => number }): Decision<M>;

export function moveKey<S, M>(game: TableGame<S, M, any, any>, m: M): string;   // encode(m) or JSON.stringify(m)
```

### 3.5 Worker plumbing and the handle

```ts
/** Call inside the game's bot.worker.ts. Does nothing when not running in a worker. */
export function serveBot<S, M>(spec: BotSpec<S, M>): void;

export interface ChooseOptions { pace?: number; chained?: boolean }
export interface BotStatus {
  state: 'idle' | 'thinking' | 'disposed';
  where: 'starting' | 'worker' | 'inline';
  purpose?: 'move' | 'hint'; level?: BotLevel; since?: number;     // set while thinking
}
export interface BotHandle<S, M> {
  choose(view: S, seat: Seat, level: BotLevel, seed: string, opts?: ChooseOptions): Promise<M>;   // a BotChooser<S, M>
  hint(view: S, seat: Seat): Promise<M | null>;
  // one pending choose and one pending hint; a new call replaces only the pending one of its own kind (4.11 step 4)
  cancel(): void;                         // reject whatever is pending, of both kinds, with BotCancelled
  dispose(): void;                        // cancel, terminate the worker, refuse further calls
  setPace(multiplier: number): void;      // scales the thinking beat; 0 removes it. Default 1.
  warm(): Promise<'worker' | 'inline'>;   // resolves when the handle knows where it will search
  readonly status: BotStatus;             // a new frozen object on every change
  subscribe(listener: () => void): () => void;   // fits React's useSyncExternalStore
  readonly lastInfo: SearchInfo | null;   // for tests and a dev overlay; never shown to players
}
export function connectBot<S, M>(makeWorker: () => Worker, spec: BotSpec<S, M>): BotHandle<S, M>;
/** A handle that never uses a worker. For tests, self-play and tooling. Default pace 0. */
export function localBot<S, M>(spec: BotSpec<S, M>, o?: { pace?: number; now?: () => number;
  wait?: (ms: number) => Promise<void> }): BotHandle<S, M>;

export class BotCancelled extends Error {}     // name 'BotCancelled'
export class BotNoMoves extends Error {}       // asked for a move when the seat has none, or the game is over
export class BotNotToMove extends Error {}     // toMove(view) is the other seat
export function isBotCancelled(e: unknown): e is BotCancelled;
```

`choose` and `hint` are closures, not methods that need `this`, so `{ bot: handle.choose }` works.

### 3.6 Level cards and copy

```ts
export interface LevelCard { level: BotLevel; name: string; blurb: string; facts: string[] }
export function levelCard(spec: BotSpec<any, any>, level: BotLevel): LevelCard;   // facts are generated from the tuning
export const TIDE_HONOUR_LINE: string;                       // for every rules sheet that offers the Tide
export const TIDE_LINES: { thinking: Record<BotLevel, string[]>; hint: string[] };
```

### 3.7 Policy helpers and testing helpers

```ts
// Small helpers for policy authors (all take the rng function a policy receives)
export function pickOne<T>(rng: () => number, items: readonly T[]): T;
export function chance(rng: () => number, p: number): boolean;
export function shuffleWith<T>(rng: () => number, items: readonly T[]): T[];
export function argMax<T>(items: readonly T[], score: (item: T) => number): T;    // first of the maxima

// Testing
export function selfPlay<S, M>(spec: BotSpec<S, M>, o: { games: number; levels: [BotLevel, BotLevel];
  rules: unknown; seed: string; maxCommits?: number; alternateFirst?: boolean }):
  { wins: [number, number]; draws: number; unfinished: number; commits: number };   // wins[0] belongs to levels[0]
export function fakeClock(o?: { perReadMs?: number }): { now(): number; advance(ms: number): void };
export function checkDeterminize<S>(game: TableGame<S, any, any, any>,
  determinize: (view: S, seat: Seat, rng: () => number) => S, states: S[], seat: Seat): void;   // throws on a leak
export const fixtures: { nim: TableGame<any, any>; ticTacToe: TableGame<any, any>; ladder: TableGame<any, any>;
                         bonusTurn: TableGame<any, any>; endless: TableGame<any, any>; peek: TableGame<any, any>;
                         roller: TableGame<any, any> };   // 6.4
```

### 3.8 Usage examples

A game's bot, complete (Four in a Row, the reference module):

```ts
// src/features/table-four-in-a-row/bot.ts   — pure: imports ./rules and this kit only
import { alphaBeta, tuneLevels, type BotSpec } from '@/kits/table-bot-kit';
import { game, type State, type Move } from './rules';
import { lineScore } from './evaluate';

const CENTRE_FIRST = [3, 2, 4, 1, 5, 0, 6];
export const spec: BotSpec<State, Move> = {
  game,
  strategy: alphaBeta({
    evaluate: (s, seat) => lineScore(s, seat) - lineScore(s, seat === 0 ? 1 : 0),   // 100 = one open three
    order: (_s, moves) => [...moves].sort((a, b) => CENTRE_FIRST.indexOf(a.col) - CENTRE_FIRST.indexOf(b.col)),
  }),
  levels: tuneLevels({ ripple: { depth: 2 }, swell: { depth: 5 }, surge: { depth: 8 } }),
};

// src/features/table-four-in-a-row/bot.worker.ts   — the whole file
import { serveBot } from '@/kits/table-bot-kit';
import { spec } from './bot';
serveBot(spec);

// src/features/table-four-in-a-row/def.ts   — the only place that creates the worker
import { connectBot, BOT_LEVELS } from '@/kits/table-bot-kit';
import { spec } from './bot';
export const def = { /* ... */
  bot: { connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), spec),
         levels: [...BOT_LEVELS] } };
```

Two strategies in one game (Sea Battle: place a fleet, then fire), and a rule-based policy that hands the kit
scored options so the standard slips apply (Ten Thousand):

```ts
const placing = ruleBased<View, Move>((view, legal, _seat, _level, rng) => pickOne(rng, legal));
const firing  = greedy<View, Move>({ score: (view, m) => heat(view, m.cell) * 100 });   // 100 = one more way a boat fits
export const strategy = switchStrategy<View, Move>((view) => (view.phase === 'place' ? placing : firing));

const banker = ruleBased<View, Move>((view, legal, seat) =>
  legal.map((m) => ({ move: m, score: m.t === 'bank' ? bankValue(view, seat) : rollValue(view, seat) })),
  { describe: 'Banks or rolls by weighing what is on the table against the risk.' });
```

Reversi with an exact endgame at Surge:

```ts
const mid = alphaBeta<State, Move>({ evaluate: cornersAndMobility });
const exact = withTuning(alphaBeta<State, Move>({ evaluate: discDifference }), { depth: 12, timeBoxMs: 1200, evalNoise: 0 });
export const strategy = { ripple: mid, swell: mid,
  surge: switchStrategy<State, Move>((v) => (empties(v) <= 8 ? exact : mid)) };
```

In a session, in the shell, and in a test:

```ts
const handle = useMemo(() => def.bot!.connect(), []);  useEffect(() => () => handle.dispose(), [handle]);
const session = useSoloSession(def.game, 'slot-1', { bot: handle.choose });
const status = useSyncExternalStore(handle.subscribe, () => handle.status);   // status.state === 'thinking'

// rules.test.ts / bot.test.ts in a game
const d = decide(spec, view, 1, 'surge', 'seed-1');            // synchronous, no worker, no delay
expect(moveKey(spec.game, d.move)).toBe('c4');
const r = selfPlay(spec, { games: 40, levels: ['surge', 'ripple'], rules, seed: 'sp-1' });
expect(r.wins[0]).toBeGreaterThanOrEqual(28);
```

### 3.9 Additions to the overview sketch (all optional or new, nothing renamed)

`LevelTuning.maxNodes` and `.blunderSpan`; `Strategy.name`, `.describe`, `.begin`; `alphaBeta` options `noisy`,
`drawScore`, `maxQuiesce`; `ruleBased` may return a scored list and receives the tuning; `switchStrategy`,
`withTuning`; `BotSpec.reseed`, `.disclosures`, `.hint`; `BotHandle.cancel`, `.setPace`, `.warm`, `.status`,
`.subscribe`, `.lastInfo` and the optional fifth argument of `choose`; `decide`, `localBot`, `moveKey`,
`levelCard`, the copy constants, the helpers and the testing exports.

---

## 4. Rules and mechanics

### 4.1 Fair play rules (hard; each has a test)

1. **View only.** Before anything else, on the calling thread, the kit replaces the given state with
   `game.viewFor(view, seat)` when the game has `viewFor`. If that changed anything, the caller passed more
   than a view: the kit continues with the masked copy and logs one `console.warn` per handle. Hidden state
   therefore never reaches a strategy and never crosses to the worker.
2. **No future dice.** Then the kit scrubs seeds: every object in the view that has exactly the two own keys
   `seed` (string) and `n` (non-negative integer), which is the `SeedCursor` shape, is replaced by
   `{ seed: 'tide:' + <8 hex digits from the decision's 'blind' stream>, n: 0 }`. The walk covers plain objects
   and arrays, copies only the paths that lead to a cursor, and leaves everything else shared. A game may
   supply `reseed` instead. After this, any roll or draw the search simulates through `game.apply` is a guess,
   never the match's real next roll. The true match seed never reaches a strategy or the worker: the worker is sent
   only the number its random streams start from (`key`, 4.10).
3. **Same generator, same dice, same deck.** The kit obtains moves only from `game.legalMoves(view, seat)`
   and advances positions only with `game.apply`. It has no other way to act. The Tide's real rolls and draws
   happen when core applies its committed move to the real state with the real cursor, exactly as for a
   person.
4. **Best move found when time is up.** A search always holds a complete answer after its first iteration and
   returns the best one it has when the time box ends (4.3).
5. **Disclosed handicaps only.** A bot may be weakened in exactly two ways: through `LevelTuning` (depth,
   rollouts, slips, noise), which `levelCard` turns into plain sentences automatically, or through behaviour
   the game lists in `BotSpec.disclosures`, which the shell shows on the same card. No strategy may weaken or
   strengthen itself by reading who it is playing, the score of the match, the head-to-head record, or the
   clock. There is no rubber-banding and no hidden help in either direction.
6. **No pondering.** The kit computes only between a `choose` or `hint` call and its answer. It never thinks
   on the player's time.
7. **Never taunts, never explains itself as a person.** All copy from this kit names "the Tide".

Requirements this places on every game (to be checked by core's `fuzzSelfPlay` or the game's own tests):
states and moves are plain JSON; `apply` never mutates its input; `viewFor` is idempotent
(`viewFor(viewFor(s, seat), seat)` deep-equals `viewFor(s, seat)`); and
`legalMoves(viewFor(s, seat), seat)` equals `legalMoves(s, seat)` for the seat to move, because a seat's legal
moves never depend on what it cannot see.

### 4.2 The decision pipeline

`decide(spec, view, seat, level, seed, { purpose })` runs these steps in order. The worker and the main-thread
fallback both call it (the fallback drives the same job in slices), so the two paths cannot drift apart.

1. `view = mask(view)` (4.1 rule 1), then `view = scrub(view)` (rule 2).
2. `out = game.outcome(view)`: if non-null throw `BotNoMoves`. `tm = game.toMove(view)`: if it is the other
   seat throw `BotNotToMove`; `'both'` and `seat` are accepted.
3. `legal = game.legalMoves(view, seat)`. Empty: throw `BotNoMoves`. Exactly one: return it at once with
   `depth 0, nodes 0`, no search and no humanizing.
4. Pick the strategy (`spec.strategy[level]` when it is a record) and the tuning (`spec.levels[level]`,
   validated per 4.9). For `purpose: 'hint'` use the hint tuning in 4.12.
5. Build the random streams (4.10), set `deadline = now() + tune.timeBoxMs`, call `strategy.begin(ctx)` and
   step the job until it reports done.
6. Humanize the `Ranked` result (4.7) into one move.
7. Validate: the chosen move's `moveKey` must appear among the keys of `legal`. If not, replace it with a
   uniformly random legal move, set `info.degraded = 'illegal-move'` and `console.warn` once.
8. Return `{ move, info }`. The thinking beat (4.8) is added by the handle, not here.

### 4.3 `alphaBeta`: time-boxed iterative deepening

For deterministic, perfect-information games (after the scrub the view of such a game is the whole state).
It does not model chance and must not be used where `apply` rolls or draws; use a policy, `greedy` or
`expectimax` there.

**Evaluation contract.** `evaluate(s, seat)` returns how good `s` is for `seat`. Convention: **100 is one
clear unit of advantage** that a casual player would notice (a pawn, a checker, a claimed box, an open three,
five points in a card game). It should be roughly antisymmetric (`evaluate(s, 0) ≈ -evaluate(s, 1)`), an
integer where practical, and within ±100,000. A non-finite value is treated as 0 (dev warning once).

**Scores.** A terminal position scores `WIN - ply` for the winner and `-(WIN - ply)` for the loser, where
`ply` is the number of applies from the root, so faster wins and slower losses are preferred. A draw scores
`drawScore`.

**One ply is one `apply`**, whoever makes it. Seats do not have to alternate (extra turns in Mancala, chains in
Dots and Boxes, multi-jumps committed step by step).

**Node function.** `value(s, mover, depth, alpha, beta, ply)` returns the score from `mover`'s point of view:

```
nodes += 1; every 256 nodes: if now() >= deadline (or nodes >= maxNodes) set aborted
if aborted: return 0
out = outcome(s);        if out: return terminal score for mover at this ply
side = toMove(s);        if side is null or 'both': return evaluate(s, mover)        // a leaf the search cannot cross
if depth <= 0:           return quiesce(s, side, alpha, beta, ply, 0)
moves = legalMoves(s, side); if order: moves = order(s, moves), or the full list if order returned none
if no moves:             return evaluate(s, side)
best = -INF
for m in moves:
  child = apply(s, m, side).state;  next = toMove(child)
  v = (next === other(side)) ? -value(child, next, depth-1, -beta, -alpha, ply+1)
                             :  value(child, side, depth-1,  alpha,  beta, ply+1)   // same seat again, or the game ended
  if aborted: return 0
  best = max(best, v); alpha = max(alpha, best); if alpha >= beta: break
return best
```

When `side !== mover` at entry (only possible at the root's children), the caller has already chosen the
correct sign; inside the function `side` is the mover for everything below.

**Quiescence.** Used only when `quiet` or `noisy` was given. `stand = evaluate(s, side)`. Return `stand` if
the extension budget `maxQuiesce` is used up, if aborted, or if `quiet` exists and `quiet(s)` is true.
With `noisy`: stand-pat applies (`if stand >= beta return stand; alpha = max(alpha, stand); best = stand`) and
only `noisy(s, legalMoves)` are searched. With `quiet` alone: all legal moves are searched and the side must
move (`best` starts at `-INF`). Terminal checks apply at every node. No moves to search: return `stand`.

**Root and iterations.**

- Root candidates are `order(view, legal)` when `order` exists (it may restrict candidates), else `legal`.
- For `d = 1, 2, …` up to `tune.depth` (default 4, clamped 1..64): search every root candidate in the current
  root order. Candidate `i` is searched with the window `(lo, +INF)` where `lo = -INF` for the first candidate
  and for all of iteration 1, otherwise `lo = bestSoFar - rootMargin` with
  `rootMargin = max(blunderSpan, 4 × evalNoise)`. A result above `lo` is exact; a result at or below `lo` is
  recorded as `{ score: lo, exact: false }`. This keeps exact scores for every candidate the humanizer could
  possibly choose while still pruning hopeless ones.
- After a completed iteration, sort candidates by score, highest first, stable with respect to the previous
  order. That order (principal move first) is the move ordering for the next iteration.
- **Iteration 1 is never aborted**: deadline checks are off during it, so there is always a complete answer.
- If an iteration from 2 upward is aborted, its partial results are discarded and the last completed
  iteration stands; `timedOut = true`.
- Stop deepening when any of these holds: `d` reached `tune.depth`; the best score is decisive
  (`|best| >= DECISIVE`: a forced win was found, or every move loses by force); `maxNodes` was reached; or
  more than half of `timeBoxMs` has been used when an iteration ends (the next one would probably not finish).

**Slicing.** `step(sliceDeadline)` searches root candidates one at a time and returns `false` after a
candidate if `now() >= sliceDeadline`. A job therefore always makes progress, and the longest uninterrupted
stretch is one root candidate's subtree, itself cut off by the time box.

**Budget guidance for game authors.** The harness adds well under a microsecond per node; the cost is the
game's `apply`, `legalMoves`, `outcome` and `evaluate`. Keep them allocation-light. Surge should finish its
depth cap inside its time box on a mid-range phone in a typical midgame position; if the clock binds
regularly, lower the depth rather than raising the box.

### 4.4 `greedy`

Scores every legal move with `score(view, m, seat)` (same scale: 100 is one clear unit) and returns them
ranked with `scored: true, depth: 1`. It never calls `apply`, so it works on views with hidden parts. One
step, no time box needed.

### 4.5 `ruleBased`

Calls the policy once with `(view, legal, seat, level, rng, tune)`.

- If it returns a **scored list**, the kit ranks it and applies the standard humanizer (slips and noise). This
  is the recommended form: the level card stays truthful without extra work.
- If it returns a **bare move**, the kit plays it as it is (`scored: false`): no slips, no noise. The policy
  then owns its own level behaviour using `level`, `tune` and `rng`, and every deliberate weakness it has must
  appear in `BotSpec.disclosures`.

A policy must be a pure function of its arguments and must take all randomness from `rng`.

### 4.6 `switchStrategy` and `withTuning`

`switchStrategy` calls `choose(view, seat, level, rng, tune)` once per decision, after masking and scrubbing, and
delegates to the returned strategy. `withTuning` merges the patch over the level's tuning (validated again)
before delegating. Both forward `name` from the delegate into `SearchInfo.strategy`; `describe` comes from
their options, defaulting to "Changes its approach as the game goes on." and the inner strategy's sentence.
A strategy may have `effective(tune): LevelTuning`, the tuning that really applies. `withTuning` sets it when the patch
is an object, and `levelCard` (6.2) reads its facts through it. A patch that is a function of the position cannot be
known in advance, so the card then keeps the level's own numbers.

### 4.7 Humanizing: slips, noise and ties

Input: a `Ranked` list `L`, best first by searched score, and the level's tuning. All draws come from the
decision's `'choose'` stream, in exactly this order, so timing can never change them.

1. `roll = chance(blunderRate)`. Always drawn, even if unused.
2. If `L` has one move, or `scored` is false: play `L[0]`.
3. **A win on the board is always taken.** If `L[0].score >= WIN - 1`, play a uniformly random move among
   those scoring `>= WIN - 1`. The Tide never declines a win it can make this move; doing so reads as
   throwing the game.
4. **Slip.** If `roll` is true, build the candidates `C`: moves other than `L[0]` with `exact` true,
   `score < L[0].score` and `score >= L[0].score - blunderSpan`. Unless `blunderSpan >= 1e8`, also remove moves
   with `score <= -DECISIVE`: a slip never walks into a loss the Tide has already seen, nor from a slow loss into
   a faster one (4.13). Keep the first four. If `C` is not empty, play one of them with weights 4, 3, 2, 1 by rank and set
   `blundered = true`. A slip is thus usually the second-best move, sometimes the third, and at Ripple it can
   be the move that fails to block.
5. **Noise.** Otherwise, for each move in ranked order: if `evalNoise > 0` and `|score| < DECISIVE`, add
   `g × evalNoise`, where `g = (u1 + u2 + u3 + u4 - 2) × 1.7320508` from four uniform draws (mean 0, standard
   deviation 1, bounded at ±3.47; built from uniforms so it is identical on every JavaScript engine). Decisive
   scores are never blurred.
6. Play the move with the highest adjusted score. Exact ties are broken by a uniform draw among the tied
   moves. `nudged = true` when the played move is not `L[0]`.

`blunderSpan` defaults when omitted: `BLUNDER_ANY` if `blunderRate >= 0.2`, 250 if `>= 0.05`, else 80.

What this produces: Ripple looks one or two plies ahead, misjudges close calls, and about one move in four
plays something second-rate or misses a threat. Swell plays sensibly and now and then picks a slightly worse
move but never walks into a loss it can see. Surge plays its best line with just enough variety that two games
do not unfold identically.

### 4.8 The thinking beat

Applied by the handle on the calling thread. `start` is the moment `choose` was called.

| Situation | Beat before pace |
|---|---|
| Only one legal move, or `opts.chained` is true | 250 ms |
| The move played is a win on the board | `thinkMs[0]` |
| Scored decision with at least two candidates | `thinkMs[0] + t × (thinkMs[1] - thinkMs[0])`, where `difficulty = 1 - clamp(gap / 300, 0, 1)` and `t = 0.35 × u + 0.65 × difficulty` (`u` from the `'delay'` stream) |
| Unscored policy move | `thinkMs[0] + u × (thinkMs[1] - thinkMs[0])` |
| Hint | 0 |

The promise resolves at `max(start + beat × pace, moment the search finished)`. So an obvious recapture comes
quickly and a close decision takes a visible moment longer, and the search time is hidden inside the beat
rather than added to it. `pace` is `opts.pace` when given, else the handle's pace (default 1; `localBot`
defaults to 0). With pace 0 the promise resolves as soon as the search does.

`chained` is for the second and later commits of one Tide turn (roll, then move; a jump chain), so the Tide
does not pause for a full beat between parts of a single turn.

### 4.9 Levels: defaults, per-game tuning and validation

`DEFAULT_LEVELS`:

| Field | Ripple (easy) | Swell (medium) | Surge (hard) |
|---|---|---|---|
| `depth` | 2 | 4 | 6 |
| `rollouts` | 60 | 300 | 1200 |
| `timeBoxMs` | 250 | 500 | 900 |
| `blunderRate` | 0.25 | 0.10 | 0.02 |
| `blunderSpan` | `BLUNDER_ANY` | 250 | 80 |
| `evalNoise` | 60 | 25 | 6 |
| `thinkMs` | [500, 900] | [450, 900] | [400, 850] |
| `maxNodes` | unset | unset | unset |

`tuneLevels(patch)` returns a fresh record: each level is `DEFAULT_LEVELS[level]` with the patch for that level
spread over it. Games own their numbers (starting points in 6.1).

Validation, applied by `tuneLevels`, `connectBot`, `localBot`, `serveBot` and `withTuning`. Out-of-range values
are clamped and reported with one `console.warn` naming the game, level and field:

| Field | Hard limits |
|---|---|
| `depth` | integer 1..64 |
| `rollouts` | integer 8..20,000 |
| `maxNodes` | integer 100..5,000,000 |
| `timeBoxMs` | 20..1500 |
| `blunderRate` | 0..0.5 |
| `blunderSpan`, `evalNoise` | ≥ 0 |
| `thinkMs` | `0 ≤ min ≤ max ≤ 2500` (swapped if reversed) |

A spec whose `levels` lacks one of the three levels, or whose `strategy` record lacks one, throws at
`connectBot` / `serveBot` time with a message naming the game: that is a programming error, not a runtime
condition.

### 4.10 Determinism

Random streams for one decision, all from the Game kit's generator:

```
key    = seedFrom('tide', seed, level, seat, purpose)           // purpose: 'move' | 'hint'; worked out on the page
base   = rng(key)
blind  = base.fork('blind')    // seed scrub
search = base.fork('search')   // strategy and policy draws; Monte Carlo playout i uses search.fork('p' + i)
choose = base.fork('choose')   // slip roll, slip pick, noise, tie-break (4.7)
delay  = base.fork('delay')    // thinking beat
```

Forks depend only on the seed and the label, so the amount of searching never shifts the humanizing draws.
`Math.random`, `Date.now` and wall-clock values are never used in a decision; the clock is read only to stop.

Guarantee: for the same `(spec, view, seat, level, seed, purpose)`, if the search ends on its depth, rollout
or node cap (`info.timedOut === false`), the move is the same in the worker, in the fallback, in `decide`, in
`localBot`, and on any device. If the clock ended the search, the move is the best of the last completed
iteration, which can differ between a fast and a slow phone; `timedOut` says so. Tests that assert an exact
move either use a tuning whose caps bind (`timeBoxMs: 1500` with a small `depth`) or set `maxNodes`.

The Tide's own randomness is not part of Fair Shake. Its moves are recorded in turn documents like anyone's,
and Fair Shake verification replays moves; it never recomputes what the Tide "should" have played.

### 4.11 Worker protocol and fallback

Messages (structured clone; views and moves are plain JSON):

```ts
type ToWorker   = { t: 'hello'; v: 1 }
                | { t: 'go'; id: number; view: unknown; seat: Seat; level: BotLevel; key: number; purpose: 'move' | 'hint' };   // key: 4.10
type FromWorker = { t: 'ready'; v: 1; game: string; version: number }
                | { t: 'done'; id: number; move: unknown; info: SearchInfo }
                | { t: 'fail'; id: number; message: string };
```

`serveBot(spec)`: if not inside a dedicated worker scope, return. Validate the spec. On `hello` reply `ready`
with `spec.game.id` and `spec.game.version`. On `go`, run `decide` with the deadline measured from the moment
the worker starts the search (message latency does not eat the time box), and reply `done`; if anything throws
except `BotNoMoves` / `BotNotToMove`, reply `fail`. Those two are replied as `fail` with their class name as
the message so the handle can rethrow the right error. The view the worker receives is already masked and
scrubbed; `decide` masking and scrubbing it again is harmless and keeps one code path.

`connectBot(makeWorker, spec)` returns at once and starts the worker eagerly:

1. `status.where = 'starting'`. Call `makeWorker()` inside `try`. If `Worker` is undefined or the call throws,
   go to inline mode.
2. Post `hello`. Go to **worker mode** on a `ready` whose `v`, `game` and `version` match the spec. Go to
   **inline mode** on a mismatch, on the worker's `error` or `messageerror` event, or if no `ready` arrives
   within `READY_TIMEOUT_MS = 2000` of creation. Entering inline mode terminates the worker and is permanent
   for the handle. `warm()` resolves with the outcome.
3. A `choose` or `hint` made while starting waits for step 2, then runs in whichever mode was reached. The
   wait is hidden inside the thinking beat in the normal case.
4. **One search at a time, one request of each kind.** The handle masks and scrubs on the calling thread, then posts
   `go`. It holds at most one pending `choose` and one pending `hint`. A new call replaces only the pending one of its
   own kind: the older promise rejects with `BotCancelled` and its eventual reply is ignored by id. While a search is
   running the next one waits for it, in the worker and on the page alike. (Where both seats may act, asking for a hint
   must not cancel the Tide's own move.) `cancel()` and `dispose()` clear both. While both are pending, `status`
   describes the move.
5. **Watchdog.** If no reply arrives within `timeBoxMs + 1500 ms` of posting, the worker is terminated, the
   handle switches to inline mode, and the request is recomputed inline with `info.degraded = 'worker-failed'`.
   A `DataCloneError` from `postMessage` is handled the same way.
6. **Strategy failure.** On a `fail` reply (other than the two caller errors), or an exception in inline mode,
   the handle plays a rescue move: a uniformly random legal move from the `'choose'` stream, with
   `info.degraded = 'strategy-error'` and one `console.warn` carrying the message. The game goes on.
7. The move in a `done` reply is checked against `legalMoves` on the calling thread as in 4.2 step 7.
8. `dispose()` rejects anything pending with `BotCancelled`, terminates the worker, sets
   `status.state = 'disposed'`; later calls reject with `BotCancelled`. Whoever calls `connect()` must call
   `dispose()` when the screen goes away.

**Inline mode (the fallback)** drives the same job on the main thread in slices: repeatedly call
`job.step(now() + 12)` and, between slices, yield with a zero-delay macrotask so input and animation keep
running. The time box is `min(timeBoxMs × 0.5, 300)`; depth, rollout and node caps are unchanged, so whenever
the caps bind the move is identical to worker mode. The worst single block is one root candidate's subtree
(4.3), bounded by the remaining time box. `localBot` is inline mode with an injectable `wait` and clock.

`status` changes: `idle → thinking` when a request is accepted (with `purpose`, `level`, `since`), back to
`idle` when its promise settles. Listeners are called after each change. `lastInfo` is set just before a
promise resolves.

### 4.12 Hints

`hint(view, seat)` answers "what would the Tide play from my seat, seeing only what I see?".

- Returns `null` when `spec.hint === false`, when the game is over, when it is not `seat`'s move, or when
  there are no legal moves. It never rejects for those cases.
- Strategy and tuning: the hint level's (default `'surge'`), with `blunderRate: 0`, `evalNoise: 0`,
  `timeBoxMs = min(level box, spec.hint.timeBoxMs ?? 600)`, no thinking beat.
- Seed: `'hint:' + seedFrom(JSON.stringify(maskedView))`, so asking twice about the same position gives the
  same answer instead of cycling through near-equal moves.
- The view is masked for `seat` like any other decision, so a hint can never reveal the partner's or the
  Tide's hidden cards.
- Usage rule for the shell: offer hints in solo practice only in v1. Never in a partner match (it would be
  the engine playing your partner for you), and not in team mode (the couple are each other's hints).

### 4.13 Edge cases

| Case | Behaviour |
|---|---|
| `toMove(view) === 'both'` | Accepted. The strategy chooses for `seat` from its own view; the opponent's simultaneous choice is hidden by `viewFor`. `alphaBeta` cannot search through a `'both'` node and treats it as a leaf. |
| Several commits in one Tide turn | Core calls `choose` once per commit; each call is independent. A caller with its own loop may pass `chained: true` after the first; core does not. |
| `order` returns no moves | The full list is used. |
| `evaluate` or `score` returns NaN or ±Infinity | Treated as 0; one dev warning. |
| Huge branching (13×13 Gomoku) | The game must restrict candidates in `order`. Iteration 1 is not interruptible, so its cost is `candidates × evaluate`. |
| Every move loses by force | The longest loss is played (ply discount); no slip can make it lose faster unless `blunderSpan` is `BLUNDER_ANY`. |
| Tab hidden or phone locked mid-search | The worker continues; timers may fire late; the move simply arrives late. Nothing is lost. |
| `choose` after `dispose` | Rejects with `BotCancelled`. |
| Human undoes while the Tide thinks | Core ignores the answer when it arrives (each request belongs to one position). A later `choose` supersedes the old one, whose promise rejects with `BotCancelled`; callers treat that name as silence, never as an error. |
| Stale worker after a deploy | `ready` carries game id and version; a mismatch selects inline mode. |

### 4.14 `expectimax` (later; no game waits for it)

For open-information games with dice. `chances(s)` returns the distribution of positions that follow a chance
point (`p` summing to 1, built by the game by setting dice directly, never by calling `apply` on a roll move),
or `null` at an ordinary decision point. Search: decision nodes maximise for the root seat and minimise for
the other; chance nodes average `Σ p × value(child)`. `depth` counts decision plies only (default 1: enumerate
my plays for this roll and evaluate each). A chance node is expanded only when depth remains; otherwise the
position is evaluated as it stands. At most `chanceCap` (default 24) outcomes are expanded per chance node;
if there are more, sample without replacement by weight from the `'search'` stream and renormalise. Iterative
deepening over `1..depth`, deadline checked between root candidates, no pruning. Returns exact scores for all
root candidates. Without `chances` every node is a decision node.

### 4.15 `monteCarlo` (later; no game waits for it)

Flat Monte Carlo with a bandit at the root. For playout `i = 0 .. rollouts-1` (or until the deadline):
choose a root candidate (round-robin for the first pass, then the candidate maximising
`mean + ucb × sqrt(ln(total) / plays)`, `ucb` default 0.7, 0 for uniform); build the world
(`determinize(view, seat, r)` if given, else the view), scrub its cursors with a fresh one from playout
stream `r = search.fork('p' + i)`; apply the candidate; then play uniformly random legal moves (or call
`playout`) until `outcome` is non-null or `maxPlies` (default 200) applies have been made. Result for the root
seat: win 1, draw 0.5, loss 0, unfinished `scoreUnfinished(s, seat)` (default 0.5). Root scores are reported as
`round((mean - 0.5) × 2000)`, so 100 units is five percentage points of win rate and the humanizer works
unchanged. One playout per `step` slice check. `determinize` receives only the view, so it cannot read hidden
state; it must return a full state consistent with everything the seat has seen, which
`checkDeterminize` verifies (`viewFor(determinize(view), seat)` deep-equals `view`). Each playout samples its
own world.

### 4.16 Transposition table (later)

Optional `key(s): string | number` on `alphaBeta`. A `Map` capped at 65,536 entries, cleared per decision,
storing depth, score, bound type and best move key; the stored move is tried first. Must not change the move
chosen when caps bind (same test vectors must pass with and without it).

---

## 5. Data model

**The kit owns no collections, writes no documents, and sends no channel traffic.** It is a pure function
behind a worker.

| Thing | Owner | How the Tide relates to it |
|---|---|---|
| `TableMatchPayload.botLevel` | core | The level core passes to `choose` for a team match. |
| `SoloDoc.botLevel`, `SoloDoc.game` (private to its author) | core | Solo practice state. The kit sees only `viewFor(game, tideSeat)`. |
| `TurnDoc.by === 'tide'`, `lastRun.by === 'tide'` | core | How a Tide move is recorded. The kit does not write it. |
| Compare-and-set | core | Every Tide commit is an ordinary compare-and-set commit by the phone that computed it (section 2). |
| Private documents | core | None used by the kit. |
| Realtime channel `table-core-kit.live.<matchId>` | core | Not used by the kit. The Tide sends no ghosts, pointers or emotes. |
| Worker messages (4.11) | this kit | Local to one phone, in memory only. |
| `SearchInfo` | this kit | In memory on `handle.lastInfo`. Never persisted, never synced. |

Shapes owned here are the TypeScript types in section 3 and the message types in 4.11. Nothing is versioned
in storage; `PROTOCOL_VERSION` guards only the page-to-worker handshake.

---

## 6. Content needed

### 6.1 Per-game tuning (written by each game's author in its `bot.ts`)

Structure: one `BotSpec` per game: a strategy (or one per level), three `LevelTuning` entries via
`tuneLevels`, and optional disclosures. Quantity: one per game that lists `bot` in its dependencies (24
games). Starting points, from the overview's catalog seed:

| Game | Strategy | Ripple | Swell | Surge | Notes |
|---|---|---|---|---|---|
| Four in a Row | `alphaBeta`, centre-first `order` | depth 2 | depth 5 | depth 8 | 100 = one open three |
| Reversi | `alphaBeta`; exact endgame via `switchStrategy` + `withTuning` | depth 1 | depth 3 | depth 5, exact at ≤ 8 empties | corners and mobility |
| Mancala | `alphaBeta` | depth 2 | depth 6 | depth 10 | 100 = one pebble in the store; extra turns are plies |
| Checkers | `alphaBeta` | depth 2 | depth 5 | depth 8 | 100 = one man |
| Chess | `alphaBeta` with `noisy` = captures and promotions | depth 2, no quiescence | depth 3 | depth 4, box 1200 | 100 = one pawn |
| Dots and Boxes | `ruleBased`, scored list | takes free boxes, gives away thirds | avoids third sides | counts chains | disclose: "Ripple does not count chains." |
| Sea Battle | `switchStrategy`: random legal placement, `greedy` heat-map firing | `evalNoise` 150 | default | `evalNoise` 0, `blunderRate` 0 | 100 = one more way a boat fits |
| Ten Thousand | `ruleBased`, scored bank-or-roll | default | default | default | score = expected points × 0.2 |

### 6.2 Level cards (shipped by this kit)

`levelCard(spec, level)` returns the level's name, a blurb, and facts generated from the real tuning, so the
card cannot drift from behaviour. Tone: plain, warm, never boastful.

Names and blurbs (final copy, original):

- **Ripple** — "Gentle. Good for learning a game, and it makes honest mistakes."
- **Swell** — "A fair match. Plays sensibly and slips now and then."
- **Surge** — "The Tide at its best. Still beatable, and it never cheats to get there."

Fact templates (the builder writes the final set; these are the shapes and examples):

1. `alphaBeta`, `expectimax`: "Looks up to {depth} steps ahead." (depth 1: "Looks one step ahead."); the time box may end a
   search sooner.
2. `monteCarlo`: "Plays out {rollouts} quick what-ifs before each move."
3. `greedy`: "Picks whatever looks best right now."
4. `ruleBased` default: "Follows a handful of sensible habits."
5. `blunderRate > 0`: "Slips on purpose about once in {round(1 / blunderRate)} moves." (0.25 → 4, 0.10 → 10,
   0.02 → 50)
6. `blunderRate === 0`: "Never slips on purpose."
7. Each line of `disclosures[level]` and `disclosures.all`, verbatim. Example a game might write: "At Ripple,
   the Tide forgets which cards you picked up."
8. Always last, `TIDE_HONOUR_LINE`: "The Tide plays from its own seat: it sees only what you would see there,
   uses the same dice and the same deck, and never peeks."

### 6.3 Status lines (shipped by this kit, shown by the shell)

`TIDE_LINES.thinking`: three per level, twelve words at most, no taunts, no fake modesty. `TIDE_LINES.hint`:
three. Examples:

- Ripple: "The Tide is having a think…", "The Tide dips a toe in…"
- Swell: "The Tide is weighing it up…", "The Tide rolls it over…"
- Surge: "The Tide is reading the water…", "The Tide is looking a long way out…"
- Hint: "The Tide would play here.", "If it were the Tide's go: this one.", "A nudge from the Tide."

The shell picks a line by `commitNo % 3`, so both phones would show the same one.

### 6.4 Test fixtures (shipped in `testing.ts`, each a real `TableGame`, 15–40 lines)

| Fixture | Rules | Used for |
|---|---|---|
| `nim` | One pile; take 1 to 3; whoever takes the last pebble wins. Rules: `{ pile: number }`. | Forced wins and losses with known theory (a pile divisible by 4 is lost for the mover). |
| `ticTacToe` | 3×3, cells 0..8 row by row, seat 0 moves first. | Win-in-one, must-block, a fork, and an exhaustive oracle comparison. |
| `ladder` | One move ends the game; rules give a list of move scores, read by a `greedy` score function. | Slip and noise statistics. |
| `bonusTurn` | Nim where taking exactly 2 grants another turn. | Same-seat consecutive plies. |
| `endless` | Branching 6, never ends, `evaluate` from a hash of the path; each `apply` advances a fake clock. | Time box and `maxNodes`. |
| `peek` | Seat 1 holds a hidden number; `viewFor` replaces it with `HIDDEN`. | Masking (4.1 rule 1). |
| `roller` | State holds a `SeedCursor`; a `roll` move reads it. | Seed scrub (4.1 rule 2). |

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

The kit grants nothing, notifies nobody, posts nothing and records nothing. For orientation, what core does
with games against the Tide (overview 5.2), which this kit must not duplicate:

- **Rewards.** Solo practice finished: 1 Shell, at most 5 a day. Us vs the Tide won: `4 × w` Shells each,
  1 Pearl for the first team win of the day, `8 × w` Bond XP. Nothing extra for beating a higher level, so
  nobody is pushed to play above their comfort.
- **Notifications.** None for Tide moves. The partner's "your turn" fires because the seat flipped to the
  couple.
- **Feed.** Core posts a team win at Surge. Solo games never post.
- **Stats.** Core keeps solo records per level and team wins. The kit offers `SearchInfo` (depth, nodes, time,
  `blundered`, `degraded`) on `handle.lastInfo` for tests and a developer overlay only. `blundered` must never
  be shown during play; a post-game "key moments" view is deferred (overview section 9).

---

## 8. Juice and delight

The kit is headless, so its contribution is timing and character rather than pixels.

- **A believable beat.** Obvious moves come fast, close decisions take longer, and a win on the board is
  played promptly (4.8). The search time hides inside the beat, so the Tide never feels laggy at Surge or
  instant at Ripple.
- **Human-shaped mistakes.** Slips are second and third choices, not random nonsense (4.7). Ripple sometimes
  misses a block, which is the mistake a new player most enjoys punishing.
- **Variety.** Noise and seeded tie-breaks mean the Tide does not replay the same opening every game, while
  the same position in the same match always gets the same answer.
- **A thinking state the shell can dress.** `status` drives the Tide's seat: the shell shows a slow ripple
  ring around the Tide's wave emblem and one `TIDE_LINES.thinking` line while `state === 'thinking'`, then
  animates the move with the game's ordinary events and the ordinary `place` / `slide` sounds. No extra sound
  or haptic is played for thinking.
- **Otter cameos (shell, enabled by this kit's status).** In solo, my otter watches the board and glances at
  the Tide's emblem while it thinks. In Us vs the Tide, both otters sit on the same side of the table. On a
  team win the shell's usual `celebrate('shells')` runs; the Tide's emblem simply ebbs. It never sulks and
  never gloats.
- **Hints feel like a nudge.** A hint arrives without a beat and the board kit pulses its `hint` mark once.

---

## 9. Accessibility and settings

- **Pace follows comfort.** The shell calls `handle.setPace(...)` from the member's animation speed: 0.5× → 2,
  1× → 1, 2× → 0.5, off → 0. Slower players get more time to see what happened; players who turned animation
  off get an immediate answer.
- **Screen readers.** The kit emits no text itself. The shell announces the Tide's move through the game's
  `describe` line in the polite live region, sets `aria-busy` on the board while `status.state === 'thinking'`,
  and announces a thinking line only if thinking lasts longer than one second.
- **Reduced motion.** Nothing in the kit moves. The thinking ring in the shell becomes a static "thinking"
  label.
- **Level choice is free and reversible.** Three levels, chosen per match on the new-match sheet, with the
  level card visible before choosing. No level is locked. The level can be changed for the next solo game at
  any time. Nothing is called "easy mode".
- **Honest by default.** The level card and `TIDE_HONOUR_LINE` are the settings-screen answer to "is it
  cheating?". There is no hidden difficulty adjustment to switch off, because there is none.
- **Battery and heat.** One worker per handle, one handle per open game screen, no pondering, at most 1.5 s of
  search per decision by hard limit, typical Surge decision under one second.
- **Privacy.** Views never leave the phone.

---

## 10. Acceptance checklist

1. `types.ts` and `index.ts` export every v1 name in section 3 with the stated signatures, and every signature
   in overview 4.3 type-checks against them. `node scripts/check.mjs table-bot-kit` is clean.
2. Forced win: on `nim` with pile 7, `decide` at depth ≥ 3 with no slips or noise plays "take 3" with score
   `WIN - 3`; with pile 8 at depth ≥ 4 the reported best score is `-(WIN - 4)` and deepening stops there.
3. Tic-tac-toe vectors (cells 0..8 row by row; X is seat 0): X on {0, 1}, O on {3, 4}, X to move → 2.
   X on {0, 8}, O on {3, 4}, X to move → 5 (the block). X on {0, 4}, O on {1, 8}, X to move at depth 3 →
   3 or 6 with a decisive score (the fork).
4. Oracle: for at least 300 tic-tac-toe positions reached by random play, the depth-9 root value equals an
   exhaustive minimax written in the test, and on `bonusTurn` for piles 1..14 the sign of the root value
   matches an exhaustive solver.
5. Time box: on `endless` with a fake clock where each `apply` costs 0.01 ms and `timeBoxMs: 50`, the search
   returns with `timedOut: true`, `depth >= 1`, and at most 55 ms of virtual time used. With `maxNodes: 5000`
   and a long time box it returns with `nodes <= 5000 + 256`.
6. Determinism: for 100 seeds on `ticTacToe` and `ladder`, two `decide` calls with the same arguments return
   the same move key; `decide`, `localBot(...).choose` and `Strategy.pick` with the equivalent stream agree;
   changing only the seed changes the move in at least one of the 100 `ladder` cases at Ripple.
7. Slip statistics: on `ladder` with scores [500, 400, 300, 200, 100], `blunderRate: 0.25`, `blunderSpan: 250`,
   `evalNoise: 0`, over 4000 fixed seeds: slips are 22–28 % of decisions; every slip is the 400 or 300 move;
   the 400 move is 52–62 % of slips; every non-slip is the 500 move.
8. Noise statistics: on `ladder` with scores [100, 95, 0], `blunderRate: 0`, `evalNoise: 25`, over 4000 seeds
   the 95 move is chosen 40–48 % of the time and the 0 move under 1 %.
9. A win on the board is taken in 100 % of 500 seeded Ripple decisions in a tic-tac-toe win-in-one position.
10. Masking: `choose` called with the full `peek` state hands the strategy a view whose secret is `HIDDEN`,
    and warns once. Scrub: on `roller`, the cursor the strategy sees has a seed starting `tide:` and differs
    from the real one, and the rest of the view is deep-equal to the input.
11. Fallback: with `makeWorker` that throws, with `Worker` undefined, with a fake worker that never answers
    `hello` (inline after 2000 ms of fake time), and with a fake worker that answers `ready` then never
    replies to `go` (watchdog), `choose` still resolves with a legal move and `status.where` ends `'inline'`.
12. Fake-worker round trip: a test double wired to `serveBot`'s message handler returns the same move as
    `decide` for the same inputs, and a `ready` with the wrong game version selects inline mode.
13. Robustness: a strategy that throws yields a legal rescue move with `degraded: 'strategy-error'`; a policy
    that returns an illegal move yields a legal one with `degraded: 'illegal-move'`; no promise is left
    pending and no rejection is unhandled.
14. Supersede and cancel: a second `choose` rejects the first with `BotCancelled`; `cancel()` and `dispose()`
    reject the pending call; `choose` after `dispose` rejects.
15. Thinking beat: with a fake `wait`, pace 1 resolves within `[thinkMs[0], thinkMs[1]]` for a scored
    two-candidate decision; a single legal move and `chained: true` take 250 ms; pace 0 takes none; a decision
    with `gap >= 300` waits less than one with `gap = 0` for the same seed.
16. Hints: `hint` returns the no-slip Surge move, the same move on repeated calls, `null` when it is not the
    seat's move or `spec.hint === false`, and never reveals a hidden value on `peek`.
17. Strength ordering: `selfPlay` on `ticTacToe`, 200 games alternating first seat: Surge (depth 9) never
    loses to Ripple and wins at least 40. `levelCard` for the default levels contains "once in 4", "once in
    10" and "once in 50" respectively and ends with the honour line.
18. Worker bundle: the built worker chunk for `table-four-in-a-row` contains no React and no `@/core/sdk`
    code, and is under 40 KB before compression (kit plus rules).
19. In solo practice with the network switched off, A can play a whole game against Swell (through
    `table-four-in-a-row`). When core turns team mode on (`TABLE_CAPS`), also this two-phone scenario: A starts Us vs the Tide at Ripple and drops a disc; within two seconds A's phone shows the Tide's reply.
    B, who was not in the match, opens it and Catch-up replays A's move and then the Tide's, and it is B's
    turn. B moves; the Tide's reply is computed on B's phone and appears on A's. After every human move exactly one Tide
    reply is in the match and both boards agree.
20. Real device smoke test: on a phone, a Surge game of Four in a Row keeps the board responsive (scrolling
    the move log stays smooth) while the Tide thinks, and `lastInfo.where === 'worker'`.

---

## 11. Build notes

**Size.** M: about 1,000–1,200 lines of kit code for v1 plus about 500 lines of tests and fixtures.

**Files** (`src/kits/table-bot-kit/`):

| File | Contents | About |
|---|---|---|
| `index.ts` | Public exports only. | 40 |
| `types.ts` | Every exported type and constant in section 3. **Lands on day one.** | 150 |
| `levels.ts` | `DEFAULT_LEVELS`, `tuneLevels`, validation and clamping, `levelCard`, copy constants. | 150 |
| `rand.ts` | The streams in 4.10, the noise function, `pickOne`, `chance`, `shuffleWith`, `argMax`. | 60 |
| `blind.ts` | Masking and the seed scrub (4.1 rules 1–2). | 70 |
| `humanize.ts` | Slips, noise, ties (4.7) and the thinking-beat formula (4.8). | 110 |
| `decide.ts` | The pipeline (4.2), `decide`, `moveKey`, sync and sliced job drivers. | 120 |
| `strategies/alphaBeta.ts` | 4.3. | 230 |
| `strategies/simple.ts` | `greedy`, `ruleBased`, `switchStrategy`, `withTuning`. | 110 |
| `protocol.ts`, `serve.ts` | Message types and `serveBot`. | 70 |
| `connect.ts` | `connectBot`, `localBot`, the handle state machine, watchdog, fallback, errors. | 230 |
| `testing.ts` | Fixtures, `selfPlay`, `fakeClock`, `checkDeterminize`. | 220 |
| `*.test.ts` | One per unit below. | 500 |
| `README.md` | What shipped, deviations, how to write a game's `bot.ts`. | — |

Runtime imports are limited to `rng` and `seedFrom` from `@/core/gamekit`. Everything from `table-core-kit` is
`import type`, so the worker chunk never pulls in sessions, the SDK or React through this kit.

**Pure-logic units that need tests:** alpha-beta (vectors, oracle, same-seat plies, quiescence on a small
capture fixture, root margin exactness), time box and node cap, humanizer statistics, thinking-beat formula,
masking and scrub, level validation and `tuneLevels`, `levelCard` text, determinism across entry points, the
handle state machine against a fake worker (ready, mismatch, timeout, watchdog, supersede, dispose), rescue
and illegal-move paths, hints, `selfPlay`.

**Build order.**

1. Day one: `types.ts`, `levels.ts`, `index.ts`, so every game compiles.
2. `rand`, `blind`, `humanize`, `decide`, `greedy`, `ruleBased`, `localBot`, fixtures: every game author can
   now write and test a bot without a worker.
3. `alphaBeta` with its tests.
4. `protocol`, `serve`, `connect` with the fake-worker tests; then a real-worker check inside
   `table-four-in-a-row`.

**v1 (must ship).** `alphaBeta` with quiescence, `greedy`, `ruleBased`, `switchStrategy`, `withTuning`; level
tuning, validation and level cards; the humanizer and thinking beat; masking and seed scrub; `decide`; the
worker protocol with handshake, watchdog and time-sliced fallback; `localBot`; seeded determinism; the testing
helpers; and the basic `hint` in 4.12. The architect's brief lists the hint API under "later"; the basic
version is in v1 because `BotHandle.hint` is part of the day-one type, the platform forbids stubs, and it is
about twenty lines on top of the pipeline. Everything richer about hints is later.

**Later, in this order.** `expectimax` and `monteCarlo` (with `determinize` and `checkDeterminize`), only when a game asks for them:
Backgammon plays through `greedy`, and Ultimate Tic-Tac-Toe, Hex and Go bring a `Strategy` of their own; the
transposition table and a killer-move heuristic; richer hints (a one-line reason, ranked alternatives); idle
worker shutdown after two minutes; human-flavoured slip styles (overlooking far-away threats, over-valuing
captures) behind disclosures; an opt-in "the Tide will go easier next game?" offer after repeated losses,
shown as an offer and never applied silently. Until `expectimax` and `monteCarlo` are implemented they are not
exported.

**Risks and how to contain them.**

- **Worker bundle drags in the app.** A game's `rules.ts` imports runtime helpers from `table-core-kit`'s
  index, which also exports React hooks and SDK code. Core keeps seeds, the contract, `HIDDEN` and errors in modules without
  side effects, so the worker build drops the rest. Acceptance item 18 guards it: a game that imports a hook or
  `@/core/sdk` from its `rules.ts` breaks it.
- **Self-referencing worker.** `bot.ts` is imported by `bot.worker.ts`, so `new Worker(...)` must never appear
  in `bot.ts`; it belongs in `def.ts` (3.8). State this in the README and in the reference module.
- **Worker construction syntax.** `new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' })`
  is the expected Vite form; confirm against the Vite 8 documentation (Context7) before relying on it, and
  confirm the service worker precaches worker chunks so solo play starts offline without the fallback.
- **Clock-dependent results.** If a game's caps do not bind on slower phones, two phones may pick different
  Tide moves in a race. Compare-and-set still lets only one land, so this is cosmetic, but games should tune
  depth so that `timedOut` is rare (log its rate in the dev overlay).
- **Ripple too strong or too weak.** Depth, slip rate and span interact per game. Each game's tests should
  include a `selfPlay` ordering check (Surge beats Swell beats Ripple by clear margins), and tuning lives in
  the game's `bot.ts`, never in the kit.
- **Iteration 1 cost.** It cannot be interrupted. Games with many candidates must restrict them in `order`.
- **Seed scrub by shape.** The scrub recognises a cursor by its two keys. If core changes the `SeedCursor`
  shape, core must tell this kit (or export an `isSeedCursor` guard); acceptance item 10 will catch a silent
  change only if the `roller` fixture is updated with it.
- **Contract assumptions on games** (4.1): plain-JSON states, pure `apply`, idempotent `viewFor`, legal moves
  computable from the seat's own view. These should be asserted once in core's `fuzzSelfPlay`; if core does
  not, each game's `bot.test.ts` asserts them with a five-line helper.

**Changes, 26 December 2026 (review; the kit is built, and its code needs no change).**

1. The seed string and the way team replies are written follow core's code (section 2, rules 4 and 5). The recovery after
   8 seconds is gone, because a reply can no longer be missing.
2. Core never calls `cancel()` and never passes `chained` or `pace` (4.13).
3. `expectimax` and `monteCarlo` block no game any more (4.14, 4.15, build notes).
4. Checklist 19 tests solo now; its team part waits for core's capability flag.
5. As built: `rng` comes from `@/core/gamekit/rng`; `SearchJob.via`, `SearchContext.box`, `AlphaBetaOptions` and a `timed` count in
   `selfPlay` were added.
