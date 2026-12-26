// The Tide at Golf (spec 4.13): arithmetic on what its seat can see. It works in strokes; a score of 100 is five strokes.
import { BLUNDER_ANY, ruleBased, tuneLevels } from '@/kits/table-bot-kit';
import type { BotSpec, Scored } from '@/kits/table-bot-kit';
import { HIDDEN, otherSeat } from '@/kits/table-core-kit';
import type { BotLevel, Seat } from '@/kits/table-core-kit';
import { JOKER_A, isJoker, rankOf } from '@/kits/table-cards-kit';
import type { CardId } from '@/kits/table-cards-kit';
import { TIDE_NOTES } from './content';
import { CELLS, COLUMNS, cardStrokes, columnStrokes, game, gridStrokes, isLastTurn } from './rules';
import type { GolfMove, GolfState } from './rules';

/** What the Tide knows of a grid: a card where one lies face up, null where it does not. */
type Known = readonly (CardId | null)[];

const SCALE = 20;
/** An unknown card is feared no more than this while there is still time to replace it. */
const CAP = 4.8;
const PROGRESS = 0.8;
const ONE_COLUMN = -10;

/** The cards nobody has shown this seat, by rank (0 stands for the jokers). */
export interface Unseen {
  /** One stand-in card per kind, with how many of that kind are left. */
  kinds: { card: CardId; count: number }[];
  total: number;
  mean: number;
  chance(card: CardId): number;
}

const kindOf = (c: CardId): number => (isJoker(c) ? 0 : rankOf(c));
const standIn = (kind: number): CardId => (kind === 0 ? JOKER_A : kind - 1);

export function unseenCards(s: GolfState, counting: boolean): Unseen {
  const left = Array.from({ length: 14 }, (_, kind) => (kind === 0 ? (s.rules.jokers ? 2 : 0) : 4));
  if (counting) {
    const seen = [...s.pile, ...s.grids[0].filter((_, i) => s.up[0][i]), ...s.grids[1].filter((_, i) => s.up[1][i]), ...(s.held === null || s.held === HIDDEN ? [] : [s.held])];
    for (const c of seen) left[kindOf(c)]! -= 1;
  }
  const kinds = left.flatMap((count, kind) => (count > 0 ? [{ card: standIn(kind), count }] : []));
  const total = kinds.reduce((n, k) => n + k.count, 0);
  const mean = kinds.reduce((sum, k) => sum + k.count * cardStrokes(k.card), 0) / total;
  return { kinds, total, mean, chance: (card) => left[kindOf(card)]! / total };
}

/** Strokes a grid will probably end on with about `turns` left; `hope` weighs the matches that may still come. */
export function expected(cells: Known, unseen: Unseen, turns: number, cap: number, hope: number): number {
  const m = Math.min(unseen.mean, cap);
  const match = (c: CardId): number => (isJoker(c) || hope === 0 ? 0 : 1 - (1 - Math.min(1, 1.6 * unseen.chance(c))) ** turns);
  return COLUMNS.reduce((sum, [i, j]) => {
    const a = cells[i]!;
    const b = cells[j]!;
    if (a === null && b === null) return sum + 2 * m;
    if (a !== null && b !== null) {
      const x = columnStrokes(a, b);
      if (!isJoker(a) && !isJoker(b) && rankOf(a) === rankOf(b)) return sum;
      return sum + x - hope * Math.max(0, x) * Math.max(match(a), match(b));
    }
    const lone = (a ?? b)!;
    const x = cardStrokes(lone) + m;
    return sum + x - hope * Math.max(0, x) * match(lone);
  }, 0);
}

const known = (s: GolfState, seat: Seat): Known => s.grids[seat].map((c, i) => (s.up[seat][i] ? c : null));
const withCard = (cells: Known, cell: number, card: CardId): Known => cells.map((c, i) => (i === cell ? card : c));
const clamp = (n: number, low: number, high: number): number => Math.min(high, Math.max(low, n));

/** Every legal move with its worth. */
export function scoreMoves(s: GolfState, legal: readonly GolfMove[], seat: Seat, level: BotLevel): Scored<GolfMove>[] {
  const mine = known(s, seat);
  const theirs = known(s, otherSeat(seat));
  const unseen = unseenCards(s, level !== 'ripple');
  const last = isLastTurn(s);
  const down = mine.filter((c) => c === null).length;
  const turns = last ? 0 : clamp(1.6 * down + 1, 1, 6);
  const cap = last ? Infinity : CAP;
  const hope = level === 'ripple' ? 0 : 0.6;
  const base = expected(mine, unseen, turns, cap, hope);
  const across = level === 'surge' ? expected(theirs, unseen, 2, CAP, 0.3) : 0;
  const theirNow = expected(theirs, unseen, 1, CAP, 0);

  /** What the turn is worth when my grid ends up like this. */
  const value = (after: Known, turnedOne: boolean): number => {
    if (!last && level !== 'ripple' && !after.includes(null)) {
      const end = gridStrokes(after as CardId[]);
      return base - end + (level === 'surge' ? clamp(0.5 * (across - 1 - end), -4, 4) : 0);
    }
    return base - expected(after, unseen, Math.max(0, turns - 1), cap, hope) + (turnedOne && !last ? PROGRESS : 0);
  };
  /** What letting this card go gives away. Only Surge minds. */
  const feed = (card: CardId): number => {
    if (level !== 'surge' || last) return 0;
    const gain = theirNow - Math.min(...CELLS.map((c) => expected(withCard(theirs, c, card), unseen, 1, CAP, 0)));
    return -0.35 * Math.max(0, gain - 2);
  };
  const place = (cell: number, card: CardId): number => {
    const out = mine[cell]!;
    return value(withCard(mine, cell, card), out === null) + (out === null ? 0 : feed(out));
  };
  const turnUp = CELLS.map((cell) =>
    mine[cell] !== null ? 0 : unseen.kinds.reduce((sum, k) => sum + k.count * value(withCard(mine, cell, k.card), true), 0) / unseen.total);
  const throwBack = (flip: number | null, card: CardId): number => feed(card) + (flip === null ? (last ? 0 : -0.1) : turnUp[flip]!);

  const top = s.pile[s.pile.length - 1]!;
  const strokesFor = (m: GolfMove): number => {
    switch (m.t) {
      case 'up':
        return m.cells[1] - m.cells[0] === 3 ? ONE_COLUMN : 0;
      case 'take':
        return place(m.cell, top);
      case 'swap':
        return place(m.cell, s.held!);
      case 'toss':
        return throwBack(m.flip, s.held!);
      case 'draw': {
        const flips: (number | null)[] = last ? [null] : CELLS.filter((c) => mine[c] === null);
        if (!last && !s.rules.mustFlip) flips.push(null);
        const best = (card: CardId): number => Math.max(...CELLS.map((c) => place(c, card)), ...flips.map((f) => throwBack(f, card)));
        return unseen.kinds.reduce((sum, k) => sum + k.count * best(k.card), 0) / unseen.total;
      }
    }
  };
  return legal.map((move) => ({ move, score: strokesFor(move) * SCALE }));
}

export const botSpec: BotSpec<GolfState, GolfMove> = {
  game,
  strategy: ruleBased((view, legal, seat, level) => scoreMoves(view, legal, seat, level), { describe: TIDE_NOTES.how }),
  levels: tuneLevels({
    ripple: { blunderRate: 0.2, blunderSpan: BLUNDER_ANY, evalNoise: 45 },
    swell: { blunderRate: 0.1, blunderSpan: 60, evalNoise: 25 },
    surge: { blunderRate: 0.02, blunderSpan: 30, evalNoise: 6 },
  }),
  disclosures: { ripple: [TIDE_NOTES.ripple], surge: [TIDE_NOTES.surge] },
};
