// How the Tide judges a backgammon board (spec 4.12). Pure: this file also runs in its worker. It looks at the position
// after each play of the dice on the table and takes the best one; it never sees a roll before it is thrown.
import { WIN, greedy, tuneLevels, type BotSpec } from '@/kits/table-bot-kit';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import { TIDE_CARDS } from './content';
import { BAR, HOME, OFF, inContact, pips, rearmost } from './moves';
import { game, settle, type BgMove, type BgState } from './rules';

type Side = readonly number[];
/** 100 points are about 8 pips. */
const PER_PIP = 12.5;

const HOME_POINTS = [0, 7, 9, 12, 15, 17, 15];
const madeAtHome = (side: Side): number => HOME_POINTS.reduce((n, _, p) => n + (p > 0 && side[p]! >= 2 ? 1 : 0), 0);

/** Can `them` reach their own index `target` with this roll, when `open` says where they may stop on the way? */
function hitsWith(them: Side, target: number, open: (at: number) => boolean, a: number, b: number): boolean {
  const stands = (at: number): boolean => at >= 1 && at <= 24 && them[at]! > 0;
  const waiting = them[BAR]!;
  if (waiting >= 2) return BAR - a === target || BAR - b === target;
  if (waiting === 1) {
    if (BAR - a === target || BAR - b === target) return true;
    if (a === b) {
      if (!open(BAR - a)) return false;
      // three dice are left: anyone may use them, the checker that just came in too
      for (let k = 1; k <= 3; k++) {
        if (stands(target + k * a) || target + k * a === BAR - a) return true;
        if (!open(target + k * a)) return false;
      }
      return false;
    }
    return ([[a, b], [b, a]] as const).some(([enter, go]) => open(BAR - enter) && (stands(target + go) || target + go === BAR - enter));
  }
  if (stands(target + a) || stands(target + b)) return true;
  if (a !== b) return stands(target + a + b) && (open(target + a) || open(target + b));
  for (let k = 2; k <= 4; k++) {
    if (!open(target + (k - 1) * a)) return false;
    if (stands(target + k * a)) return true;
  }
  return false;
}

/** How many of the 36 rolls let the other side bump a lone checker on my point `p`. */
export function shots(mine: Side, them: Side, p: number): number {
  const target = BAR - p;
  if (rearmost(them) <= target) return 0; // everybody has gone past it
  const open = (at: number): boolean => at >= 1 && at <= 24 && mine[BAR - at]! < 2;
  let n = 0;
  for (let a = 1; a <= 6; a++) for (let b = a; b <= 6; b++) if (hitsWith(them, target, open, a, b)) n += a === b ? 1 : 2;
  return n;
}

const WALL = [0, 0, 0, 6, 16, 34, 60];

function contactSide(mine: Side, them: Side): number {
  const shut = madeAtHome(them);
  const theirRear = BAR - rearmost(them); // in my numbering; 0 when they wait on the bar
  let sum = 4 * mine[OFF]! - mine[BAR]! * (6.4 + 8 * shut);
  let run = 0;
  let wall = 0;
  for (let p = 1; p <= 24; p++) {
    const n = mine[p]!;
    if (n === 1) sum -= (shots(mine, them, p) / 36) * (BAR - p + 6 * shut);
    if (n > 4) sum -= 2 * (n - 4);
    if (n < 2) {
      run = 0;
      continue;
    }
    if (p <= HOME) sum += HOME_POINTS[p]!;
    else if (p <= 8) sum += 5;
    else if (p >= 19) sum += p === 20 || p === 21 ? 12 : 8;
    run += 1;
    if (theirRear < p - run + 1) wall = Math.max(wall, run);
  }
  return sum + WALL[Math.min(wall, 6)]!;
}

/** Pips a bear-off is likely to waste. */
const waste = (side: Side): number => {
  let sum = 2 * Math.max(0, side[1]! - 2);
  for (let p = 1; p <= HOME; p++) if (!side[p]) sum += 2;
  return sum;
};

export function evaluate(s: BgState, seat: Seat): number {
  if (s.over) return s.over.winner === seat ? WIN : -WIN;
  const me = s.pts[seat];
  const op = s.pts[otherSeat(seat)];
  const lead = pips(op) - pips(me);
  const rest = inContact(s.pts)
    ? contactSide(me, op) - contactSide(op, me)
    : 4.2 * (me[OFF]! - op[OFF]!) + 0.5 * (waste(op) - waste(me));
  return PER_PIP * (lead + rest) + 0; // never −0
}

export const botSpec: BotSpec<BgState, BgMove> = {
  game,
  strategy: greedy<BgState, BgMove>({ score: (s, m, seat) => (m.t === 'roll' ? 0 : evaluate(settle(s, seat, m.steps).state, seat)) }),
  levels: tuneLevels({
    ripple: { blunderRate: 0.4, blunderSpan: 600, evalNoise: 110, timeBoxMs: 200 },
    swell: { blunderRate: 0.18, blunderSpan: 300, evalNoise: 50, timeBoxMs: 250 },
    surge: { blunderRate: 0.02, blunderSpan: 100, evalNoise: 6, timeBoxMs: 400 },
  }),
  disclosures: { ripple: [TIDE_CARDS.ripple], swell: [TIDE_CARDS.swell], surge: [TIDE_CARDS.surge] },
};
