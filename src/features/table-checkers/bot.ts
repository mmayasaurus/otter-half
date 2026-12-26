// How the Tide judges a checkers board (spec 4.10). Pure: this file also runs in its worker.
import { alphaBeta, tuneLevels, type BotSpec } from '@/kits/table-bot-kit';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import { capturesOf, crowns, game, hasJump, pieceAt, rowOf, type CkMove, type CkState } from './rules';

/** Seat 0's points minus seat 1's. */
function balance(cells: string): number {
  const rows: [number[], number[]] = [[], []];
  const kingRows: [number[], number[]] = [[], []];
  const points: [number, number] = [0, 0];
  for (let s = 1; s <= 32; s++) {
    const piece = pieceAt(cells, s);
    if (!piece) continue;
    const { seat, king } = piece;
    const row = rowOf(s);
    rows[seat].push(row);
    if (king) {
      kingRows[seat].push(row);
      points[seat] += 150 + (row >= 2 && row <= 5 ? 6 : 0);
    } else {
      const advanced = seat === 0 ? row : 7 - row;
      const k = (s - 1) % 4;
      points[seat] += 100 + 3 * advanced + (advanced === 0 ? 10 : 0) + ((row === 3 || row === 4) && (k === 1 || k === 2) ? 4 : 0);
    }
  }
  const lead = rows[0].length - rows[1].length;
  const all = rows[0].length + rows[1].length;
  let sum = points[0] - points[1];
  if (all <= 16) sum += lead * (24 - all); // ahead: every trade helps
  if (all <= 10 && lead !== 0) {
    const ahead: Seat = lead > 0 ? 0 : 1; // and then go and find them
    const prey = rows[otherSeat(ahead)];
    if (prey.length) {
      const walk = kingRows[ahead].reduce((total, row) => total + Math.min(...prey.map((r) => Math.abs(r - row))), 0);
      sum -= Math.sign(lead) * 2 * walk;
    }
  }
  return sum;
}

export function evaluate(s: CkState, seat: Seat): number {
  const mine = (seat === 0 ? 1 : -1) * balance(s.cells);
  return (s.rules.goal === 'win' ? mine : -mine) + 0; // never −0
}

/** Bigger captures first, then crowns, then the order the rules list them in. */
export function order(s: CkState, moves: CkMove[]): CkMove[] {
  if (moves.length < 2) return moves;
  return moves
    .map((move, i) => ({ move, i, rank: 2 * capturesOf(move).length + (crowns(s.cells, move) ? 1 : 0) }))
    .sort((x, y) => y.rank - x.rank || x.i - y.i)
    .map((x) => x.move);
}

export const botSpec: BotSpec<CkState, CkMove> = {
  game,
  strategy: alphaBeta<CkState, CkMove>({ evaluate, order, quiet: (s) => !hasJump(s.cells, s.turn), maxQuiesce: 8 }),
  levels: tuneLevels({
    ripple: { depth: 2, blunderRate: 0.25, evalNoise: 30 },
    swell: { depth: 5, blunderRate: 0.1, blunderSpan: 120, evalNoise: 12 },
    surge: { depth: 8, blunderRate: 0.02, blunderSpan: 40, evalNoise: 3 },
  }),
  disclosures: {
    ripple: ['Looks one exchange ahead, and sometimes forgets to.'],
    surge: ['Reads long exchanges to the end.'],
  },
};
