# The Tide — `table-bot-kit`

The house opponent for every game that implements `TableGame` (`@/kits/table-core-kit`): three levels (Ripple,
Swell, Surge), a hint, and a rival for Us vs the Tide. Headless: no React, no screens, no documents, no network.
Spec: `docs/specs/table/table-bot-kit.md`.

## Give your game a bot

Three small pieces. `bot.ts` is pure and imports only your rules and this kit:

```ts
// bot.ts
import { alphaBeta, tuneLevels, type BotSpec } from '@/kits/table-bot-kit';
import { game, type State, type Move } from './rules';

export const spec: BotSpec<State, Move> = {
  game,
  strategy: alphaBeta({
    evaluate: (s, seat) => lineScore(s, seat) - lineScore(s, seat === 0 ? 1 : 0),   // 100 = one clear unit
    order: (_s, moves) => [...moves].sort((a, b) => Math.abs(a.col - 3) - Math.abs(b.col - 3)),
  }),
  levels: tuneLevels({ ripple: { depth: 2 }, swell: { depth: 5 }, surge: { depth: 8 } }),
};

// bot.worker.ts — the whole file
import { serveBot } from '@/kits/table-bot-kit';
import { spec } from './bot';
serveBot(spec);

// def.ts — the only place that creates the worker
bot: {
  connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), spec),
  levels: [...BOT_LEVELS],
},
```

Write the `new Worker(new URL('…', import.meta.url), { type: 'module' })` expression exactly like that: Vite only
finds the worker when `new URL` sits directly inside `new Worker` and the options are literals. Never put it in
`bot.ts` (the worker imports that file, so it would refer to itself).

## API

### Strategies

| Function | Use it for |
| --- | --- |
| `alphaBeta({ evaluate, order?, quiet?, noisy?, drawScore?, maxQuiesce? })` | Open-information games without dice. Iterative deepening inside a time box. |
| `greedy({ score(view, move, seat) })` | One-move judgement. Never calls `apply`, so hidden parts are fine. |
| `ruleBased((view, legal, seat, level, rng, tune) => scoredList or move, { describe? })` | Hand-written policies. |
| `switchStrategy((view, seat, level, rng, tune) => strategy, { describe? })` | Different phases: place then fire, midgame then exact endgame, or a quick rule before a search. |
| `withTuning(strategy, patch or (view, tune) => patch)` | Run a strategy with some tuning fields replaced. |

```ts
const banker = ruleBased<View, Move>(
  (view, legal, seat) => legal.map((move) => ({ move, score: move.t === 'bank' ? bankValue(view, seat) : rollValue(view, seat) })),
  { describe: 'Banks or rolls by weighing what is on the table against the risk.' });

const exact = withTuning(alphaBeta<State, Move>({ evaluate: discDifference }), { depth: 12, timeBoxMs: 1200, evalNoise: 0 });
const surge = switchStrategy<State, Move>((v) => (empties(v) <= 8 ? exact : mid));
```

**A quick rule, then a search.** Let `switchStrategy` decide who answers. The search then keeps its slices, its time box
and an honest `timedOut`:

```ts
const search = alphaBeta<State, Move>({ evaluate, order });
const strategy = switchStrategy<State, Move>((view, seat, level, rng, tune) => {
  const move = guard(view, seat, rng, tune);          // a Move the rule insists on, or null
  return move ? ruleBased(() => move) : search;
}, { describe: 'Guards its edges first, then looks ahead.' });
```

Never call `search.pick(...)` inside a policy. It runs the whole search in one go, which freezes the page whenever there
is no worker, ignores the shorter boxes for hints and the page, and makes `selfPlay` depend on the machine. You rarely
need a guard for wins and blocks: `alphaBeta` sees them from depth 2, and a win on the board is always taken.

**Your own `Strategy`** needs a `begin(ctx)` that returns a resumable job; one with only `pick()` is refused.

**Scale.** 100 is one advantage a casual player would notice (a checker, a claimed box, five card points). Slips
and noise are measured in it. Stay within ±100,000. `evaluate` should be roughly antisymmetric between seats.

**`BotSpec`**: `{ game, strategy, levels, reseed?, disclosures?, hint? }`. `strategy` is one strategy or a record by
level. `hint: false` switches hints off; `hint: { level?, timeBoxMs? }` tunes them (default Surge, 600 ms).

### Levels

`tuneLevels(patch)` spreads your numbers over `DEFAULT_LEVELS`; anything outside the hard limits is clamped with one
warning. A level or strategy that is missing throws when the bot is connected.

| Field | Ripple | Swell | Surge | Limits |
| --- | --- | --- | --- | --- |
| `depth` (plies, one per `apply`) | 2 | 4 | 6 | 1..64 |
| `timeBoxMs` | 250 | 500 | 900 | 20..1500 |
| `blunderRate` (chance of a deliberate slip) | 0.25 | 0.10 | 0.02 | 0..0.5 |
| `blunderSpan` (how much worse a slip may be) | `BLUNDER_ANY` | 250 | 80 | ≥ 0 |
| `evalNoise` (standard deviation) | 60 | 25 | 6 | ≥ 0 |
| `thinkMs` | 500–900 | 450–900 | 400–850 | 0..2500 |
| `maxNodes` | unset | unset | unset | 100..5,000,000 |
| `rollouts` (reserved for a later strategy) | 60 | 300 | 1200 | 8..20,000 |

`levelCard(spec, level)` → `{ level, name, blurb, facts }`. The facts are written from the real tuning, then your
`disclosures`, then `TIDE_HONOUR_LINE`. An object patch in `withTuning` is counted in, however deep it is wrapped. A
function patch and `switchStrategy` depend on the position, so the card quotes the level's own numbers there: if what
really applies is weaker, say so in `disclosures`. `TIDE_LINES.thinking[level][commitNo % 3]` is the status line;
`TIDE_LINES.hint` the hint captions.

### Handles

```ts
connectBot(makeWorker, spec): BotHandle<S, M>          // worker, with a time-sliced fallback on the page
localBot(spec, { pace?, now?, wait? }): BotHandle<S, M>   // never a worker, pace 0: tests and tools

handle.choose(view, seat, level, seed, { pace?, chained? }?): Promise<M>   // pass `handle.choose` to a session
handle.hint(view, seat): Promise<M | null>      // null when there is nothing to hint
handle.cancel() / handle.dispose()              // pending calls reject with BotCancelled (test with isBotCancelled)
handle.setPace(multiplier)                      // 0.5× animation → 2, 1× → 1, 2× → 0.5, off → 0
handle.warm(): Promise<'worker' | 'inline'>
handle.status, handle.subscribe                 // for useSyncExternalStore(handle.subscribe, () => handle.status)
handle.lastInfo: SearchInfo | null              // developer overlay and tests only; never show it to players
```

- One move and one hint at a time. A new `choose` replaces only a pending `choose`, a new `hint` only a pending `hint`;
  the one replaced rejects with `BotCancelled`. So in a phase where both seats may act, a hint never costs the Tide its
  move. Searches run one after the other, each with its whole time box. While both are pending, `status` describes the
  move. `cancel()` and `dispose()` turn both away.
- `choose` rejects with `BotNoMoves` or `BotNotToMove` for a caller mistake. For anything else that goes wrong it
  still plays a legal move and says so in `lastInfo.degraded`.
- If the worker is not ready in 2 s, answers for another game version, errors or stalls, the handle searches on the
  page from then on, in 12 ms slices with half the time box (at most 300 ms).
- Whoever calls `connect()` must call `dispose()`.

### Deciding and testing without a handle

```ts
const d = decide(spec, view, 1, 'surge', 'seed-1');          // synchronous: { move, info }
expect(moveKey(spec.game, d.move)).toBe('c4');
const r = selfPlay(spec, { games: 40, levels: ['surge', 'ripple'], rules, seed: 'sp-1' });
expect(r.wins[0]).toBeGreaterThanOrEqual(28);                // wins[0] belongs to levels[0], whichever seat it had
```

- `selfPlay` ignores the clock, so its result is the same on every machine; the price is that depth and `maxNodes`
  alone decide how long it takes. Pass `timed: true` to respect the time boxes.
- `checkDeterminize(game, determinize, states, seat)` throws when an imagined world contradicts what the seat sees.
- `fakeClock({ perReadMs? })`, and `fixtures`: `nim`, `ticTacToe`, `ladder`, `bonusTurn`, `endless`, `peek`, `roller`.
- Policy helpers, all taking the policy's `rng`: `pickOne`, `chance`, `shuffleWith`; and `argMax`.

## What the kit guarantees

- **Fair.** A strategy only ever gets `viewFor(state, seat)`, and every `{ seed, n }` cursor in it is replaced, so a
  simulated roll is a guess. Neither hidden state nor the match seed reaches the worker: it gets a one-way number made
  from the seed instead.
- **Repeatable.** The same `(view, seat, level, seed)` gives the same move on both phones whenever
  `info.timedOut` is false. If it is often true for your game, lower the depth rather than raising the box.
- **Honest.** The Tide is weakened only by its tuning and by your `disclosures`. It always takes a win on the board,
  and unless `blunderSpan` is `BLUNDER_ANY` no slip walks into a loss it has seen or makes a lost game end sooner.

## Do and don't

- Do keep states and moves plain JSON, `apply` pure, `viewFor` idempotent, and legal moves computable from the view.
- Do return a **scored list** from `ruleBased`. A bare move is played as it is, with no slips or noise, yet the level
  card still quotes `blunderRate` and `evalNoise`. A policy that returns bare moves must therefore apply `tune` itself,
  or set both to 0 and write its weaknesses in `disclosures`.
- Do restrict candidates in `order` when a position has dozens of moves: the first iteration cannot be interrupted.
- Do take all randomness in a policy from `rng`. Never `Math.random` or the clock.
- Don't use `alphaBeta` where `apply` rolls or draws.
- Don't keep a match seed anywhere in the state except in a `{ seed, n }` cursor, or supply `reseed`.
- Don't show `blundered`, and offer hints in solo practice only.

## Deviations from the spec, and small print

- `rng` and `seedFrom` come from `@/core/gamekit/rng`, not the `@/core/gamekit` index. That index also exports canvas
  components and an SDK-backed seed, which a development worker would load in full.
- Additions: `SearchJob.via` and `SearchContext.box` (optional; how wrappers report the strategy and tuning that really
  ran), the `AlphaBetaOptions` type, `selfPlay`'s `timed`, and a level-card fact for `evalNoise` (fair-play rule 5 says
  noise is disclosed, but the spec's templates had no sentence for it).
- `switchStrategy`'s function also gets `rng` and `tune`, and a `Strategy` may have `effective(tune)`, which wrappers use
  to tell the level card what really applies.
- One move and one hint can be pending together (spec 4.11 step 4 allowed a single request), and the `go` message
  carries `key`, a number derived from the seed, instead of the seed.
- The card says "Looks up to 8 steps ahead.", because the time box may stop a search sooner.
- A move whose score is only an upper bound is never played, and the root margin is at least 1, so a bounded move can
  never tie with the best one. The bound recorded is the one the search proved, not the window's edge, so
  `info.gap` (and with it the thinking beat) can still tell a runaway best move from a close call.
- `timedOut` is also true when deepening stops because more than half the time box is gone: that is the clock too.
- `drawScore` is how the searching seat values a draw; it changes sign for the other seat.
- `info.thinkMs` from `decide` is the beat at pace 1; on `handle.lastInfo` it is the beat after pace.
- `Strategy.pick` receives no level. A level-aware policy sees the level whose tuning object it was given (from
  `tuneLevels` or `DEFAULT_LEVELS`), else `'swell'`.

Later, not exported: `expectimax`, `monteCarlo`, a transposition table, richer hints, idle worker shutdown.

## Checking it

`node scripts/check.mjs table-bot-kit` runs the unit tests. `node scripts/play.mjs table-bot-kit` opens
`dev/worker-check.html` on two phones and proves, against a real Web Worker, that capped moves equal `decide()`, that both
phones choose the same ones, that a hint and a move asked for together are both answered, and that the page answers alone
without a worker. The page also shows the three level cards, so their sentences can be read at phone size.

In a build, a small game's worker is about 12 KB: `vite.config.ts` drops what the kits' index files re-export but a bot
never calls (React, the SDK). The dev server does not do that. It loads every one of those files separately, so on a busy
machine a worker may miss the 2 s limit there and the Tide searches on the page instead. The game still plays; do not
make a scenario fail on `status.where` without retrying, as `dev/worker-check.ts` does.
