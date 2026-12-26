// The public entry: every v1 name of the spec, the overview's signatures, and the README's examples.
import { expect, it, vi } from 'vitest';
import * as kit from './index';
import {
  alphaBeta, BOT_LEVELS, connectBot, decide, fixtures, greedy, levelCard, localBot, moveKey, pickOne, ruleBased, selfPlay, switchStrategy,
  tuneLevels, withTuning,
} from './index';
import type { BotHandle, BotSpec, LevelTuning, Strategy } from './index';
import type { BotChooser, BotLevel, Seat, TableGame } from './types';

vi.setConfig({ testTimeout: 30_000 }); // real searches, on a machine that may be very busy

type State = Parameters<typeof fixtures.nim.toMove>[0];
type Move = ReturnType<typeof fixtures.nim.legalMoves>[number];
const game = fixtures.nim;

it('exports exactly the v1 surface', () => {
  expect(Object.keys(kit).sort()).toEqual([
    'BLUNDER_ANY', 'BOT_LEVELS', 'BotCancelled', 'BotNoMoves', 'BotNotToMove', 'DECISIVE', 'DEFAULT_LEVELS', 'MAX_PLY',
    'PROTOCOL_VERSION', 'TIDE_HONOUR_LINE', 'TIDE_LINES', 'WIN', 'alphaBeta', 'argMax', 'chance', 'checkDeterminize', 'connectBot',
    'decide', 'fakeClock', 'fixtures', 'greedy', 'isBotCancelled', 'levelCard', 'localBot', 'moveKey', 'pickOne', 'ruleBased',
    'selfPlay', 'serveBot', 'shuffleWith', 'switchStrategy', 'tuneLevels', 'withTuning',
  ].sort());
});

it('type-checks against the overview sketch', () => {
  type Sketch = {
    alphaBeta: (o: { evaluate(s: State, seat: Seat): number; order?(s: State, moves: Move[]): Move[]; quiet?(s: State): boolean }) => Strategy<State, Move>;
    greedy: (o: { score(s: State, m: Move, seat: Seat): number }) => Strategy<State, Move>;
    ruleBased: (pick: (view: State, legal: Move[], seat: Seat, level: BotLevel, rng: () => number) => Move) => Strategy<State, Move>;
    serveBot: (spec: BotSpec<State, Move>) => void;
    connectBot: (makeWorker: () => Worker, spec: BotSpec<State, Move>) =>
      { choose: BotChooser<State, Move>; hint(view: State, seat: Seat): Promise<Move | null>; dispose(): void };
    DEFAULT_LEVELS: Record<BotLevel, LevelTuning>;
  };
  const surface: Sketch = kit;
  const pick: (g: TableGame<State, Move, any, any>, v: State, s: Seat, t: LevelTuning, r: () => number) => Move =
    surface.greedy({ score: () => 0 }).pick;
  const plain: LevelTuning = { timeBoxMs: 100, blunderRate: 0, evalNoise: 0, thinkMs: [0, 0] };
  expect(pick(game, { pile: 1, turn: 0, last: null }, 0, plain, () => 0)).toEqual({ take: 1 });
});

it('README: a whole bot, its level card, and its tests', async () => {
  const spec: BotSpec<State, Move> = {
    game,
    strategy: alphaBeta({
      evaluate: (s, seat) => (s.pile % 4 === 0 ? -100 : 100) * (s.turn === seat ? 1 : -1),
      order: (_s, moves) => [...moves].sort((a, b) => b.take - a.take),
    }),
    levels: tuneLevels({ ripple: { depth: 1 }, swell: { depth: 3 }, surge: { depth: 6 } }),
  };
  const d = decide(spec, { pile: 7, turn: 1, last: 0 }, 1, 'surge', 'seed-1');
  expect(moveKey(spec.game, d.move)).toBe('3');
  const r = selfPlay(spec, { games: 40, levels: ['surge', 'ripple'], rules: { pile: 15 }, seed: 'sp-1' });
  expect(r.wins[0]).toBeGreaterThan(r.wins[1]);
  expect(levelCard(spec, 'surge').facts[0]).toBe('Looks up to 6 steps ahead.');

  const handle: BotHandle<State, Move> = connectBot(() => { throw new Error('no worker in this test'); }, spec);
  handle.setPace(0);
  expect(await handle.choose({ pile: 7, turn: 1, last: 0 }, 1, 'surge', 'seed-1')).toEqual({ take: 3 });
  handle.dispose();
  expect(BOT_LEVELS).toHaveLength(3);
});

it('README: two approaches in one game, and a policy that returns scored options', () => {
  const opening = ruleBased<State, Move>((_view, legal, _seat, _level, rng) => pickOne(rng, legal));
  const habit = ruleBased<State, Move>(
    (view, legal) => legal.map((move) => ({ move, score: (view.pile - move.take) % 4 === 0 ? 100 : 0 })),
    { describe: 'Likes to leave a multiple of four.' });
  const look = alphaBeta<State, Move>({ evaluate: () => 0 });
  const exact = withTuning(look, { depth: 12, timeBoxMs: 1200, evalNoise: 0, blunderRate: 0 });
  const strategy = switchStrategy<State, Move>((v) => (v.pile > 30 ? opening : v.pile > 9 ? habit : exact));
  const spec: BotSpec<State, Move> = { game, strategy, levels: tuneLevels({ surge: { blunderRate: 0, evalNoise: 0 } }) };
  const at = (pile: number) => decide(spec, { pile, turn: 0, last: null }, 0, 'surge', 's');
  expect([at(40).info.strategy, at(14).info.strategy, at(9).info.strategy]).toEqual(['ruleBased', 'ruleBased', 'alphaBeta']);
  expect([at(14).move.take, at(9).move.take]).toEqual([2, 1]);
  expect(greedy<State, Move>({ score: () => 0 }).name).toBe('greedy');
  expect(localBot(spec).status.where).toBe('inline');
});

it('README: a quick rule, then a search', () => {
  const guard = (view: State): Move | null => (view.pile === 21 ? { take: 1 } : null);
  const search = alphaBeta<State, Move>({ evaluate: () => 0 });
  const strategy = switchStrategy<State, Move>((view, _seat, _level, _rng, _tune) => {
    const move = guard(view);
    return move ? ruleBased(() => move) : search;
  }, { describe: 'Knows one pile by heart, then looks ahead.' });
  const spec: BotSpec<State, Move> = { game, strategy, levels: tuneLevels({}) };
  const at = (pile: number) => decide(spec, { pile, turn: 0, last: null }, 0, 'surge', 's');
  expect(at(21)).toMatchObject({ move: { take: 1 }, info: { strategy: 'ruleBased' } });
  expect(at(7)).toMatchObject({ move: { take: 3 }, info: { strategy: 'alphaBeta', timedOut: false } });
  expect(levelCard(spec, 'surge').facts[0]).toBe('Knows one pile by heart, then looks ahead.');
});
