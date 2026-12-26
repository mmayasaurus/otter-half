# Match kit — `@/core/match`

**New here? Read [FEATURE_GUIDE.md](FEATURE_GUIDE.md) first: the quick start, and what everybody must know.**

**Must know:** the rules are pure and run on both phones. Matches stay open for weeks, so rules that change must still read
old state.

Turn-based games for two in a few lines. You write the rules as a pure module and draw a board; the kit stores
the match, keeps turns honest on both phones, runs the otter AI, sends "your turn", records stats, pays rewards
and brings the lobby and the in-match frame. Working example: `src/features/meta-demo-match`
(route `/f/meta-demo-match`).

Contents: 1 Quick start · 2 Which entry to import · 3 `defineGame` · 4 Rules for pure game modules ·
5 `createMatchFeature` and `BoardProps` · 6 `MatchShell` · 7 `MatchLobby` · 8 Hooks · 9 `matchActions` ·
10 The match document · 11 What happens when · 12 Simultaneous turns · 13 The AI seat · 14 Testing ·
15 Board helpers · 16 Several games, custom routes · 17 Differences from PLATFORM.md

## 1. Quick start

Five files make a finished game (this is the demo, trimmed):

```ts
// rules.ts — pure: no React, no SDK, no clock, no Math.random
import { defineGame, IllegalMove, type Seat } from '@/core/match/game';

export type Cell = Seat | null;
export interface State { cells: Cell[]; next: Seat; winner: Seat | 'draw' | null }
export interface Move { cell: number }

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const free = (cells: Cell[]) => cells.flatMap((c, i) => (c === null ? [i] : []));

export const game = defineGame<State, Move>({
  id: 'table-three',                               // the feature id
  name: 'Three in a Row',
  icon: '🐚',
  setup: () => ({ cells: Array<Cell>(9).fill(null), next: 0, winner: null }),
  turn: (s) => (s.winner !== null ? null : s.next),
  moves: (s, seat) => (s.winner !== null || s.next !== seat ? [] : free(s.cells).map((cell) => ({ cell }))),
  move: (s, move, seat) => {
    if (s.winner !== null) throw new IllegalMove('This game is already over');
    if (s.next !== seat) throw new IllegalMove('It is not your turn yet');
    if (s.cells[move.cell] !== null) throw new IllegalMove('Pick an empty square');
    const cells = s.cells.slice();
    cells[move.cell] = seat;
    const won = LINES.some((line) => line.every((i) => cells[i] === seat));
    return { cells, next: seat === 0 ? 1 : 0, winner: won ? seat : free(cells).length === 0 ? 'draw' : null };
  },
  result: (s) => (s.winner === null ? null : { winner: s.winner }),
  ai: (s, _seat, _level, rng) => ({ cell: rng.pick(free(s.cells)) }),
  summary: (s) => `${9 - free(s.cells).length} of 9 squares taken`,
});
```

```tsx
// Board.tsx — draws the state, calls play(); keeps no copy of the game
import type { BoardProps } from '@/core/match';
import type { Move, State } from './rules';

export default function Board({ state, myTurn, busy, play }: BoardProps<State, Move>) {
  return (
    <div className="grid w-full max-w-[21rem] grid-cols-3 gap-2">
      {state.cells.map((mark, cell) => (
        <button
          key={cell}
          type="button"
          aria-label={`Square ${cell + 1}, ${mark === null ? 'empty' : mark === 0 ? 'shell' : 'star'}`}
          disabled={mark !== null || !myTurn || busy}
          onClick={() => void play({ cell })}
          className="aspect-square rounded-control bg-surface text-4xl shadow-card"
        >
          {mark === null ? '' : mark === 0 ? '🐚' : '⭐'}
        </button>
      ))}
    </div>
  );
}
```

```tsx
// App.tsx
import { createMatchFeature } from '@/core/match';
import Board from './Board';
import { game } from './rules';

export default createMatchFeature(game, Board, { tagline: 'Shells against stars', rules: <p>Three in a row wins.</p> });
```

```ts
// rules.test.ts
import { expect, it } from 'vitest';
import { replay, testGame } from '@/core/match/testing';
import { game } from './rules';

it('holds the kit invariants over random games', () => {
  expect(testGame(game, { randomPlayouts: 200 }).playouts).toBe(200);
});
it('lets shells win the top row', () => {
  const m = replay(game, [[0, { cell: 0 }], [1, { cell: 3 }], [0, { cell: 1 }], [1, { cell: 4 }], [0, { cell: 2 }]]);
  expect(m.result).toEqual({ winner: 0 });
});
```

`feature.ts` is the usual manifest with `load: () => import('./App')`. That is all: async play, versus the otter,
notifications, history, head-to-head, rematch, reload and deep links work.

## 2. Which entry to import

| From | Use in | Loads |
| --- | --- | --- |
| `@/core/match/game` | rules modules: `defineGame`, `IllegalMove`, all game types | nothing else (pure) |
| `@/core/match/testing` | tests: `testGame`, `replay`, `assertJson` | pure |
| `@/core/match/rng` | tests: `createRng(seed)` | pure |
| `@/core/match` | components: everything, including the names above | React, SDK, UI kit |

Import the pure entries in rules and tests: they are quick to load and need no DOM.

## 3. `defineGame<State, Move, Config>(def)`

`State`, `Move` and `Config` must be plain JSON (no `Map`, `Set`, `Date`, class instances, `undefined` in arrays,
`NaN`). The whole match document must stay under 64 KB.

| Field | | |
| --- | --- | --- |
| `id` | required | the feature id, or `'<feature-id>.<variant>'` when one feature hosts several games (section 16) |
| `name` | required | shown in the header, notifications, the feed |
| `setup({ players, rng, config })` | required | first state. `players: [string, string]` are member ids, or `'ai'` |
| `turn(state)` | required | `0 \| 1 \| 'both' \| null`; `null` exactly when `result` is set |
| `move(state, move, seat, { rng, now })` | required | the next state; throw `new IllegalMove('friendly reason')` to refuse |
| `result(state)` | required | `null`, or `{ winner, reason?, scores? }` |
| `ai?(state, seat, level, rng)` | – | the otter's move; with it the lobby offers a game against the otter |
| `moves?(state, seat)` | – | every legal move. **Write it whenever the moves can be listed**: `testGame` plays with it, and the kit falls back to it if `ai` ever returns an illegal move |
| `summary?(state)` | – | one line for lobby rows **and "your turn" notifications** — never put hidden information in it |
| `defaultConfig?` | `{}` | config when a match is created without one |
| `aiLevels?` | all three | which of `'easy' \| 'medium' \| 'hard'` to offer |
| `icon?` | 🎲 | one emoji |
| `coop?` | `false` | the partners play together: `winner` is `'both'` or `'nobody'` |
| `historyLimit?` | 60 | moves kept in the document |
| `minMoves?` | 2 | resigning before this many moves calls the match off; shorter matches pay nothing |
| `staleDays?` | 21 | an untouched match is put away as abandoned after this many days; `Infinity` = never |
| `keepFinished?` | 40 | finished matches kept before the oldest are deleted; `Infinity` keeps all (stats are kept either way). One the partner has not recorded yet stays up to 60 days |
| `rewards?` | below | partial override, or `false` when the feature pays by itself |
| `feed?` | `true` | `false`: the kit posts nothing to the activity feed |
| `feedText?(match, seat, opponentName)` | the kit's words | the text of that item for a match played to its end: "won Pebbles 12–9 against Blake" |
| `stats?` | `true` | `false`: the kit does not call `stats.record` |
| `notice?(ctx)` | the kit's words | word the kit's inbox items yourself, or send none (section 11) |

`result.winner` is a seat or `'draw'` in versus games. `scores: [seat0, seat1]` go into the stats (best score) and
the result banner. `reason` is yours; the kit itself uses `'resign'` and `'no-moves'`.

Default rewards: `{ finish: 5, win: 5, aiFinish: 2, aiWin: { easy: 0, medium: 1, hard: 3 }, coopWinPearls: 1, xp: 5 }`.
Each partner gets `finish` (and `xp`) for finishing against each other, the winner `win` on top; a co-op win pays
one `coopWinPearls` for the couple. For equal pay use `rewards: { win: 0 }`. Each partner's amounts arrive as one grant (one toast, one ledger line).

`defineGame` returns the same object with the defaults filled in plus `feature`, `collection` and `basePath`.
Call it once, at module level.

## 4. Rules for pure game modules

1. **Never change `state`.** Return a new object. (The kit hands you a copy, but `testGame` freezes it and fails.)
2. **No `Math.random()`, no `Date.now()`, no imports with side effects.** Use `rng` and `now` from the context.
   `rng` in `move` is derived from the match seed and the move number, `rng` in `setup` from the seed: both phones,
   a reload and a replay agree. It offers `next()`, `int(min, max)` (inclusive), `pick`, `shuffle` (a copy),
   `chance(p)`, `fork(label)`.
3. **Guard first**: game over, then wrong seat, then the move itself. Always `throw new IllegalMove(…)`; its message is
   shown to the player, so write a sentence. Any other error is treated as a bug and shown as "something went sideways".
4. **`turn` is null exactly when `result` is set.** A player who cannot move must be skipped inside `move` (hand the
   turn back), or offered an explicit pass move. If nobody can move, that is a result.
5. **Extra turns are free**: if `turn` stays on the same seat after a move, that player simply moves again; the
   partner is notified only when the turn becomes theirs.
6. **Hidden information is honour-system**: keep hands and decks in the state, and show only what `mySeat` may see.
7. **Give deep state a version** if the rules may change later; matches can stay open for weeks.
8. Seat 0 is whoever the lobby's "Who starts?" chose. Let seat 0 move first.

## 5. `createMatchFeature(game, Board, options?)`

Returns the feature's root component. Routes: `/` is the lobby, `/m/:id` a match.

| Option | |
| --- | --- |
| `tagline` | the lobby's subtitle |
| `rules` | a node with how to play; appears in the lobby header and the in-match menu |
| `configPicker` | `({ value, onChange, vs }) => ReactNode`, rendered in the new-game sheet. Controlled; start from `defaultConfig` |
| `lobby` | more `MatchLobby` props (section 7) |
| `shell` | more `MatchShell` props (section 6), or a function of the match: `(m) => ({ subtitle: … })` |

### `BoardProps<State, Move, Config>`

| Prop | |
| --- | --- |
| `state` | the current state |
| `play(move)` | `Promise<boolean>`: `true` once the move is in. On `false` the frame already shows why |
| `myTurn` | I may move now. **Disable input unless `myTurn && !busy`** |
| `busy` | a move of mine is being written |
| `mySeat` | `0 \| 1`, or `null` when I watch my partner's game against the otter |
| `viewSeat` | the seat to draw at the bottom: `mySeat ?? 0` |
| `opponent`, `players` | `MatchPlayer`: `{ seat, kind: 'me' \| 'partner' \| 'ai', id, name, member, look, level }` |
| `lastMove` | `{ move, seat, mine, n, at, step }` or `null` (section 15) |
| `match` | the whole match document: `match.config`, `match.moveCount`, `match.history` … |
| `status`, `turn`, `result`, `outcome` | `outcome` is `'win' \| 'loss' \| 'draw' \| null` from my seat |
| `thinking` | the otter is choosing |
| `sealedMove`, `opponentSealed` | simultaneous turns only (section 12) |
| `id`, `online` | |

The board remounts for every match, so selection state (`useState`) never leaks into the next game. Animate from
`lastMove.n` changing, not from your own tap: the partner's moves then animate too.

## 6. `MatchShell`

The in-match frame. `createMatchFeature` uses it; compose it yourself for a custom route:

```tsx
import { MatchShell, boardProps, useMatch } from '@/core/match';
import Board from './Board';
import { game } from './rules';

export function MatchPage({ id }: { id: string }) {
  const match = useMatch(game, id);
  const props = boardProps(match);
  return (
    <MatchShell game={game} match={match} resign={{ label: 'Swim for it' }} showRematch={false}>
      {props && <Board {...props} />}
    </MatchShell>
  );
}
```

Mount it with `key={id}`. It renders its own `Screen` and covers: loading, a match that no longer exists, both
otters with whose turn and presence, the turn / result banner with what was earned, messages after a refused move,
offline, the menu (rules, all games, resign with a confirm), the wave (nudge, at most once an hour) while waiting,
and Rematch at the end. It also marks the match's inbox items as read while you look at it.

| Prop | Default | |
| --- | --- | --- |
| `game`, `match`, `children` | required | `match` is what `useMatch` returned |
| `title`, `subtitle` | game name, "Move 12" | |
| `rules` | – | adds "How to play" to the menu |
| `playerDetail` | – | `(player) => ReactNode`, one short line under each name: a score, captures |
| `banner` | – | `(standard) => TurnBanner \| null` to reword the banner; `null` keeps the standard one |
| `menu` | – | `(close) => ReactNode`, extra `ListRow`s for the menu |
| `footer` | – | thumb-zone content **on my turn** (roll, pass, submit) |
| `result` | – | content under the result banner once the match is over |
| `resign` | – | `{ label?, title?, body? }` |
| `showRematch` | `true` | `false` when a rematch must not reuse the config |
| `onRematch(id)`, `onLobby()`, `onBack()` | kit navigation | |
| `padded` | `true` | `false` runs the board edge to edge |
| `effects` | `true` | `false`: the game plays its own move, win and lose effects |

## 7. `MatchLobby`

Games waiting for me first, then the others, our record, past games, and "New game" (opponent, difficulty, your
options, who starts). Renders its own `Screen`; handles empty, loading, offline and not-yet-paired.

| Prop | |
| --- | --- |
| `game` | required |
| `tagline`, `rules`, `configPicker` | as in section 5 |
| `chooseFirst` | `false` hides "Who starts?" (seat 0 is then me) |
| `onOpen(id)` | default: `<basePath>/m/<id>` in this feature |
| `onNewGame()` | replaces the kit's new-game sheet with your own flow |
| `children` | extra content between the running games and the record |
| `onBack()` | |

The record is the head-to-head of the **feature** (`useStats(game.feature)`), so variants share it.

## 8. Hooks

### `useMatches(game)`

```ts
{ loading, active, finished, myTurnCount, partner,
  create({ vs, aiLevel?, config?, first? }): Promise<string | null>,   // the new match's id, or null: see `error`
  creating, error, clearError() }
```

`active` has my turn first, then the most recently played; `finished` the newest 20. Both are `MatchView[]`:
`{ id, rev, pending, data, mySeat, myTurn, outcome, opponentId }` with the match document in `data`.
`first` is `'me'` (default), `'partner'` or `'random'`. While mounted the hook also records results that came in
while you were away, plays the otter's move and completes simultaneous turns in games you left open, and tidies old
matches, so a custom lobby must use it. `myTurn` is false once my half of a simultaneous turn is locked in.

### `useMatch(game, id)`

Everything in `BoardProps`, plus:

| | |
| --- | --- |
| `loading`, `missing` | `missing` is only true once the server has been asked |
| `match`, `state`, `players`, `status` | `undefined` until loaded |
| `message`, `clearMessage()` | a friendly sentence about the last refused action |
| `granted` | `{ shells, pearls, xp }` when this visit recorded the result, else `null` |
| `rematchId` | the rematch while it is running, whoever started it; `null` before and after |
| `play(move)`, `resign()`, `callOff()` | `Promise<boolean>`, never reject. `callOff` closes the match without a winner |
| `rematch()` | `Promise<string \| null>`: the new match's id |

### `useMyTurnCount(game)`

How many matches wait for me — for a widget or a badge of the same feature.

### `useMyTurns(gameIds)`

The same question from **another** module, without importing the games: pass game ids, get
`{ gameId, feature, matchId, at, link }[]`, longest waiting first. Read-only. It loads each game's whole match
collection, so pass the handful you show. `link` is right for games on this kit; games of `table-core-kit` store a
compatible document and are listed too, but have their own address (`/f/<game>?m=<matchId>`).

```tsx
import { useMyTurns } from '@/core/match';
import { go } from '@/core/nav';

export function WaitingGames() {
  const turns = useMyTurns(['meta-demo-match', 'party-trivia.climb']);
  return turns.map((t) => <button key={t.matchId} type="button" onClick={() => go(t.link)}>{t.feature}</button>);
}
```

## 9. `matchActions(game)` — outside React, or several steps in one go

```ts
import { matchActions } from '@/core/match';
import { game, type Move } from './rules';

export async function startWith(first: Move): Promise<string | null> {
  const actions = matchActions(game);
  const made = await actions.create({ vs: 'partner', first: 'me' });
  if (!made.ok) return null;                    // made.reason, made.message
  await actions.play(made.id, first);
  return made.id;
}
```

`create`, `play`, `resign`, `callOff`, `rematch` resolve with `{ ok: true, id, match, waiting? }` or
`{ ok: false, reason, message }`. `reason`: `'missing' | 'not-player' | 'finished' | 'not-your-turn' | 'illegal' |
'conflict' | 'offline' | 'unpaired' | 'no-ai' | 'error'`. `link(id)` gives a match's in-app link.
Never write match documents yourself.

## 10. The match document

One per match, in `<game.id>.matches`:

```ts
interface MatchDoc<S, M, C> {
  v: 1; game: string;
  players: [string, string];               // member ids or 'ai'; the index is the seat
  state: S; turn: 0 | 1 | 'both' | null; moveCount: number;
  status: 'active' | 'finished' | 'abandoned';
  result: { winner; reason?; scores? } | null;
  config: C; seed: string; aiLevel: 'easy' | 'medium' | 'hard' | null;
  startedAt: number; startedBy: string; updatedAt: number; finishedAt: number | null;
  lastMove: MoveRecord<M> | null;          // { n, seat, move, at, by }
  history: MoveRecord<M>[];                // newest `historyLimit`, oldest first
  seriesId: string; seriesGame: number; rematchId: string | null;
}
```

Two helper collections belong to the kit: `<game.id>.match-marks` (who has recorded which result) and
`<game.id>.match-sealed` (simultaneous moves).

## 11. What happens when

- **A move.** Checked locally with `game.move`, then written with compare-and-set on the match document. If the
  document changed meanwhile the newest version is loaded, nothing is played, and the player is asked to look again.
  Offline moves are refused, not queued: the board could have moved on.
- **Turn notices.** One inbox item per match (`turn:<matchId>`), sent when the turn becomes the partner's and
  cleared when it is taken. A finished match sends one `over:<matchId>` item to the other partner. When my own phone
  settles a match from the lobby (the last secret half was the partner's and I am not on the board), I get that item too.
- **Notice words.** `game.notice({ event, matchId, from, toSeat, state, config, status, result, standard })` returns
  `{ title, body?, link? }`, or `null` for no item. `event` is `'start'` (a new match the partner opens), `'turn'`,
  `'half'` (simultaneous turn: my half is in) or `'over'`. The kit keeps key and kind, so items still replace each
  other. Use it to keep an ending or a secret out of the inbox:
  `notice: ({ event, from, standard }) => (event === 'over' ? { title: `${from.name} finished. Come and see` } : standard)`.
- **The end.** Each phone records its own member's result: `stats.record` (win / loss / draw against `'partner'` or
  `'ai'`; the AI level is the `mode`; co-op records `'done'` with mode `coop-win` or `coop-loss`), its own rewards,
  and one feed item for the couple. A marker created with compare-and-set plus idempotency keys make it once per
  member, whatever is reloaded or opened twice. A partner who was away records theirs when they next open the lobby
  or the match (within 60 days).
- **Feed.** Partner matches and wins against the hard otter; nothing for other AI games or called-off matches.
- **Rematch.** The new id and seed are derived from the old match, so both partners tapping land in the same match;
  seats swap, so the other one starts. The config is reused. Asked from an older game of a series, it joins the
  game that is running, or starts the one after the last.
- **Closing the app early.** An otter that had not answered yet, or a simultaneous turn whose halves were not put
  together yet, is completed the next time a player opens the match or the lobby.
- **Resign.** Before `minMoves` moves: status `abandoned`, no result. After that the other seat wins with reason
  `'resign'` (co-op: the pair loses). Either player may resign at any time, also out of turn.

## 12. Simultaneous turns (`turn` returns `'both'`)

Supported. Each player's move is stored as a sealed document: the partner sees *that* you chose, not what. When both
are in, the server reveals them and either phone applies seat 0's move, then seat 1's, as one step
(`moveCount` + 1, two history records). A complete example with board and two-phone scenario is `toss.ts`,
`TossBoard.tsx` and `toss.play.mjs` in `src/features/meta-demo-match` (route `/f/meta-demo-match/toss`). Against the otter the step resolves at once, and `ai` never sees your choice.

What `move` has to do:

- Each half must be valid **on its own** against the state before the step (that is how it is checked when you tap).
- After seat 0's half, `turn` must return `1` or `'both'` and `result` must be null: hold the move in the state, and
  score the step in seat 1's half. The two halves get the same `rng` object, one after the other.
- Seat 1's half, called alone for the check, must not throw because seat 0's move is missing.

```ts
import { defineGame, IllegalMove } from '@/core/match/game';

type Pick = 'shell' | 'kelp' | 'wave';
const BEATS: Record<Pick, Pick> = { shell: 'kelp', kelp: 'wave', wave: 'shell' };
interface State { scores: [number, number]; held: Pick | null }

export const toss = defineGame<State, { pick: Pick }>({
  id: 'table-tide-toss',
  name: 'Tide Toss',
  setup: () => ({ scores: [0, 0], held: null }),
  turn: (s) => (Math.max(...s.scores) >= 3 ? null : s.held ? 1 : 'both'),
  result: (s) => (s.scores[0] >= 3 ? { winner: 0, scores: s.scores } : s.scores[1] >= 3 ? { winner: 1, scores: s.scores } : null),
  moves: (s, seat) => (Math.max(...s.scores) >= 3 || (s.held && seat === 0) ? [] : (['shell', 'kelp', 'wave'] as const).map((pick) => ({ pick }))),
  move: (s, { pick }, seat) => {
    if (Math.max(...s.scores) >= 3) throw new IllegalMove('The game is over');
    if (!(pick in BEATS)) throw new IllegalMove('Pick shell, kelp or wave');
    if (seat === 0) {
      if (s.held) throw new IllegalMove('You have already picked');
      return { ...s, held: pick };
    }
    if (!s.held) return s;                          // seat 1's half on its own: nothing to score yet
    const [a, b] = s.scores;
    const point = s.held === pick ? null : BEATS[s.held] === pick ? 0 : 1;
    return { held: null, scores: [a + (point === 0 ? 1 : 0), b + (point === 1 ? 1 : 0)] };
  },
  ai: (_s, _seat, _level, rng) => ({ pick: rng.pick(['shell', 'kelp', 'wave'] as const) }),
});
```

In the board, `sealedMove` is my locked-in move (`myTurn` is then false) and `opponentSealed` says the partner has
chosen. A locked-in move cannot be changed.

## 13. The AI seat

The human's phone computes the otter's move after a short pause and writes it with the same compare-and-set, so two
open devices never move twice. It is recomputed after a reload, so `ai` must be a pure function of its arguments.

- **Budget:** `ai` runs on the main thread. Aim for under 50 ms and never exceed about 150 ms on a mid-range phone
  (roughly four times slower than this machine).
- **Always return a legal move**, for every state in which the seat is to move. An illegal one is replaced by a
  random entry of `moves`; without `moves` the match is stuck.
- **Tiny games** (up to some thousand positions): full negamax with a memo map, as in the demo.
- **Board games:** negamax with alpha-beta, moves ordered best-first (captures, centre), depth-limited, with a cheap
  evaluation. Limit by **node count, not by time**: a time limit gives different moves on different phones, and
  `testGame` checks that `ai` is repeatable.
- **Dice and hidden cards:** score each candidate with a heuristic, or average a fixed number of `rng`-seeded
  playouts. Do not let the otter peek at the human's hidden cards.
- **Levels:** `easy` should lose to a relaxed adult (play a random move a good part of the time), `medium` avoid
  obvious blunders, `hard` play its best. Break ties with `rng.pick` so games differ.

## 14. Testing

`testGame(game, options?)` plays random games through the same code the phones use and throws an error that names
the broken rule, the position and the seed. It checks: `setup`, `move` and `ai` are deterministic and leave their
input alone; everything is JSON; `turn` and `result` agree; the seat to move has a move; the other seat is refused
with `IllegalMove`; a finished game stays finished; results are well formed; every AI level returns legal moves; the
game ends; the match document stays small enough to store.

How it finds moves, in this order:

1. `options.moves`, else `game.moves` — list every legal move (best: also catches a list that disagrees with `move`);
2. `options.sample(state, seat, rng)` — for moves that cannot be listed (words, drawings): return one candidate.
   Illegal candidates are drawn again, up to 200 times per turn, so aim well;
3. `game.ai` at `'easy'`.

| Option | Default | |
| --- | --- | --- |
| `randomPlayouts` | 50 | 200 is a good number for small games |
| `config` | `defaultConfig` | one config, or an array to cycle through |
| `seed` | the game id | |
| `maxMoves` | 500 | a longer game fails, unless `allowUnfinished: true` |
| `aiLevels` | all | levels to check (on every 5th game); drop `'hard'` from the big run if it is slow |
| `strictTurns` | `true` | |
| `check(state, match)` | – | your own invariant, on every position ("there are always 32 discs") |

It returns `{ playouts, moves, wins, draws, coopWins, coopLosses, unfinished, shortest, longest, aiMovesChecked }`;
assert on those too (both seats win sometimes, games end in a sensible number of moves).

`replay(game, [[seat, move], …], { seed?, config? })` runs a fixed game and returns the match document. It is for
alternating turns only.

**Hooks for `e2e.play.mjs`** (stable, use these instead of copy):

| Selector | |
| --- | --- |
| `getByTestId('match-banner')`, attribute `data-banner` | `you` my turn · `them` waiting · `good` won · `bad` lost · `neutral` tie, called off |
| `li[data-match]`, attribute `data-my-turn` | one lobby row; the button inside opens it |
| `getByTestId('head-to-head')` | the record card, "1 – 1" |
| `[data-player="me"]`, `"partner"`, `"ai"`, attribute `data-active` | the two chips above the board |
| buttons `New game`, `Start`, `Rematch` / `Join the rematch`, `All games`, `Game menu`, `Wave at <name>` | |

Wait for the board to show a move before making the next one: `play` resolves after the server has answered.

Also write tests for the rules themselves: every way to win, every refusal, scoring. In `e2e.play.mjs`, cover a
partner game to its end, the result on both phones, and a game against the otter; copy the demo's.

## 15. Board helpers

```ts
import { highlightKeys, moveLabel, possessive, turnBanner, type LastMoveInfo } from '@/core/match';

export function marked(lastMove: LastMoveInfo<{ from: number; to: number }> | null): Set<string> {
  return highlightKeys(lastMove, (move) => [move.from, move.to]);        // marked.has('12')
}
```

`highlightKeys` returns string keys and covers both halves of a simultaneous step. `turnBanner(input)` gives the
standard `{ tone, title, detail? }`, `moveLabel(match)` "Move 12", `possessive('Sam')` "Sam's". Also exported:
`otherSeat`, `seatOf`, `outcomeFor`, `aiSeat`, `hasAi`, `mayMove`, `aiLook(level)`, `AI_NAMES`, `matchPlayers`,
`opponentOf`, `matchPath`, `turnKey`, `overKey`, `matchRng`, `createRng`, `hashString`.

## 16. Several games in one feature, custom routes

Give each game an id `'<feature-id>.<variant>'`. Its matches live in `<feature-id>.<variant>.matches`, and its
lobby and matches are expected at `/<variant>` and `/<variant>/m/:id`, which is where notifications link:

```tsx
import { MatchLobby, MatchScreen } from '@/core/match';
import { useNav } from '@/core/nav';
import Board from './Board';
import { Home } from './Home';
import { passGame } from './rules';                 // id: 'arcade-duel.pass'

export default function App() {
  const nav = useNav();
  const id = nav.match('/pass/m/:id')?.id;
  if (id) return <MatchScreen key={id} game={passGame} board={Board} matchId={id} />;
  if (nav.path.startsWith('/pass')) return <MatchLobby game={passGame} />;
  return <Home />;
}
```

`createMatchFeature(passGame, Board)` handles exactly the paths below `/pass` and can be rendered the same way (the
demo's `App.tsx` does this for its two games).
With a plain id and your own lobby, use `useMatches` for the data and keep `/m/:id` for matches.

## 17. Differences from PLATFORM.md section 12

- `BoardProps.match` is the match **document**; hook values such as `busy` and `lastMove` are separate props.
- `result.winner` has two more values, `'both'` and `'nobody'`, for `coop: true` games.
- Pure entries `@/core/match/game`, `/rng` and `/testing` exist next to the index and may be imported directly.
- Added: `moves`, `rewards`, `feed`, `stats`, `notice` and the other optional fields of section 3; `callOff`,
  `matchActions`, `MatchScreen`, `useMyTurnCount`, `useMyTurns`.
