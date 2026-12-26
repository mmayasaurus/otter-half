// The Tide at Dominoes (spec 4.11): one lay at a time, from its own rack and what is face up. It never sees more.
import { ruleBased, tuneLevels, type BotSpec, type LevelTuning } from '@/kits/table-bot-kit';
import { otherSeat, type BotLevel, type Seat } from '@/kits/table-core-kit';
import { TIDE } from './content';
import { ends, game, withTile, type DominoMove, type DominoState } from './rules';
import { PER_NUMBER, SET_PIPS, TILES, TILE_COUNT, has, isDouble, pipSum, pipsOf } from './tiles';

/** What one lay is worth to `seat`. Everything but a play is the only legal move and scores 0. */
export function score(view: DominoState, m: DominoMove, seat: Seat, level: BotLevel): number {
  if (m.t !== 'play') return 0;
  const other = otherSeat(seat);
  const rest = view.hands[seat].filter((id) => id !== m.tile);
  const after = withTile(view, m.tile, m.end);
  const [x, y] = ends(after)!;
  let sum = 10 * pipsOf(m.tile) + (isDouble(m.tile) ? 25 : 0);
  if (level === 'ripple') return sum;

  sum += 12 * new Set(rest.flatMap((id) => [TILES[id]!.hi, TILES[id]!.lo])).size;
  sum += 20 * Math.min(3, rest.filter((id) => has(id, x) || has(id, y)).length);
  if (level === 'swell') return sum;

  const dry = [x, y].filter((n) => (view.voids[other] & (1 << n)) !== 0).length;
  sum += 45 * dry + (dry === 2 ? 60 : 0);
  const line = after.line.map((t) => t.id);
  const seen = (n: number): number => [...line, ...rest].filter((id) => has(id, n)).length;
  sum += 8 * (seen(x) + seen(y) - 4);
  const onTable = (n: number): number => line.filter((id) => has(id, n)).length;
  if (onTable(x) === PER_NUMBER && onTable(y) === PER_NUMBER) {
    const mine = pipSum(rest);
    const unseen = TILE_COUNT - line.length - rest.length;
    const theirs = unseen > 0 ? ((SET_PIPS - pipSum(line) - mine) / unseen) * view.hands[other].length : 0;
    sum += 20 * (theirs - mine);
  }
  return sum;
}

const levels: Record<BotLevel, LevelTuning> = tuneLevels({
  ripple: { blunderRate: 0.25, evalNoise: 40 },
  swell: { blunderRate: 0.1, blunderSpan: 120, evalNoise: 15 },
  surge: { blunderRate: 0.02, blunderSpan: 40, evalNoise: 3 },
});

export const botSpec: BotSpec<DominoState, DominoMove> = {
  game,
  strategy: ruleBased<DominoState, DominoMove>(
    (view, legal, seat, level) => legal.map((move) => ({ move, score: score(view, move, seat, level) })), { describe: TIDE.style },
  ),
  levels,
  disclosures: { ripple: [TIDE.ripple], swell: [TIDE.swell], surge: [TIDE.surge] },
};
