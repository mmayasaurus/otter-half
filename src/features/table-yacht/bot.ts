// How the Tide plays: an exact look at the rest of this turn, against what each drawer usually brings. Loaded by the
// worker too, so no React. No playouts and no peeking: it knows the odds of fair dice and nothing about the next ones.
import { ruleBased, tuneLevels } from '@/kits/table-bot-kit';
import type { BotSpec, Strategy } from '@/kits/table-bot-kit';
import type { BotLevel, Seat } from '@/kits/table-core-kit';
import { BOT } from './content';
import { BONUS_AT, BOXES, LOWER_FROM, points, upper } from './points';
import type { Box } from './points';
import { REROLLS, cardOf, game, openBoxes } from './rules';
import type { YachtMove, YachtState } from './rules';

// ---- tables, built once ------------------------------------------------------------------------------------------

interface Tables {
  /** The 252 sorted results of five dice. */
  results: number[][];
  /** The 462 collections of 0 to 5 dice, as sorted digits. */
  keeps: string[];
  /** For every collection, `[result, probability]` pairs. */
  odds: [number, number][][];
  /** For every result, the collections of fewer than five dice that can be kept from it. */
  from: number[][];
  /** worth[result * 13 + box] in points. */
  value: Float64Array;
}

const FACES = [1, 2, 3, 4, 5, 6];
const sorted = (count: number): number[][] =>
  count === 0 ? [[]] : sorted(count - 1).flatMap((d) => FACES.filter((f) => f >= (d[d.length - 1] ?? 1)).map((f) => [...d, f]));
const key = (dice: readonly number[]): string => [...dice].sort().join('');
const FACT = [1, 1, 2, 6, 24, 120];

/** In how many of 6^n ordered throws this handful comes up. */
const orders = (dice: readonly number[]): number => FACES.reduce((n, f) => n / FACT[dice.filter((d) => d === f).length]!, FACT[dice.length]!);

let built: Tables | null = null;
export function tables(): Tables {
  if (built) return built;
  const hands = [0, 1, 2, 3, 4, 5].map(sorted);
  const results = hands[5]!;
  const indexOf = new Map(results.map((d, i) => [key(d), i]));
  const all = hands.flat();
  const keepIndex = new Map(all.map((d, i) => [key(d), i]));
  const odds = all.map((kept) => {
    const free = 5 - kept.length;
    return hands[free]!.map((thrown): [number, number] => [indexOf.get(key([...kept, ...thrown]))!, orders(thrown) / 6 ** free]);
  });
  const from = results.map((d) => [...new Set(REROLLS.map((mask) => keepIndex.get(key(d.filter((_, i) => mask[i] === '1')))!))]);
  const value = new Float64Array(results.length * 13);
  results.forEach((d, r) => BOXES.forEach((b) => { value[r * 13 + b] = points(d, b); }));
  built = { results, keeps: all.map(key), odds, from, value };
  return built;
}
const keepNumber = new Map<string, number>();
const keepAt = (k: string): number => {
  if (keepNumber.size === 0) tables().keeps.forEach((name, i) => keepNumber.set(name, i));
  return keepNumber.get(k)!;
};
const resultNumber = new Map<string, number>();
const resultAt = (k: string): number => {
  if (resultNumber.size === 0) tables().results.forEach((d, i) => resultNumber.set(key(d), i));
  return resultNumber.get(k)!;
};

// ---- judging -------------------------------------------------------------------------------------------------------

/** What each drawer usually brings: a 0 in Ones costs little, a 0 in Long run a lot. */
const PAR = [2.5, 4.5, 7, 9.5, 12.5, 15, 20, 11, 18, 29, 26, 12, 25] as const;
const PULL = 0.9;
/** Points → the scale the kit's slips and wobble are made for. */
const SCALE = 20;

export function worthOf(value: number, b: Box, level: BotLevel, bonusOpen: boolean): number {
  if (level === 'ripple') return value;
  const pull = level === 'surge' && bonusOpen && b < LOWER_FROM ? PULL * (value - 3 * (b + 1)) : 0;
  return value - PAR[b] + pull;
}

/** For every collection, the average worth of the turn when it is kept with one and with two rolls to come. */
export function lookAhead(open: readonly Box[], rolls: 1 | 2, worth: (value: number, b: Box) => number): Float64Array {
  const { results, odds, from, value } = tables();
  let best = new Float64Array(results.length);
  for (let r = 0; r < results.length; r++) {
    let top = -Infinity;
    for (const b of open) top = Math.max(top, worth(value[r * 13 + b]!, b));
    best[r] = top;
  }
  const average = (): Float64Array => Float64Array.from(odds, (pairs) => pairs.reduce((sum, [r, p]) => sum + p * best[r]!, 0));
  let kept = average();
  if (rolls === 2) {
    best = best.map((now, r) => from[r]!.reduce((top, k) => Math.max(top, kept[k]!), now));
    kept = average();
  }
  return kept;
}

/** Everything worth considering, scored. Equal handfuls count once, on the lowest slots. */
export function weigh(s: YachtState, seat: Seat, level: BotLevel): { move: YachtMove; score: number }[] {
  const { dice, rolls } = s.hands[seat];
  const open = openBoxes(s, seat);
  const bonusOpen = upper(cardOf(s, seat)) < BONUS_AT;
  const worth = (value: number, b: Box): number => worthOf(value, b, level, bonusOpen);
  const at = resultAt(key(dice)) * 13;
  const list = open.map((box): { move: YachtMove; score: number } => ({ move: { t: 'score', box }, score: SCALE * worth(tables().value[at + box]!, box) }));
  if (rolls === 3 || rolls === 0) return list;
  const kept = lookAhead(open, rolls === 1 ? 2 : 1, worth);
  const seen = new Set<string>();
  for (const keep of REROLLS) {
    const k = key(dice.filter((_, i) => keep[i] === '1'));
    if (seen.has(k)) continue;
    seen.add(k);
    list.push({ move: { t: 'roll', keep }, score: SCALE * kept[keepAt(k)]! });
  }
  return list;
}

const strategy = (level: BotLevel): Strategy<YachtState, YachtMove> =>
  ruleBased((view, legal, seat) => {
    // Before the first roll there is nothing to weigh. In practice the Tide asks for turns first: without that the
    // engine would let it run through its whole card while you are still looking at yours.
    if (view.hands[seat].rolls === 0) return legal.find((m) => m.t === 'turns') ?? legal[0]!;
    return weigh(view, seat, level);
  }, { describe: BOT[level] });

export const botSpec: BotSpec<YachtState, YachtMove> = {
  game,
  strategy: { ripple: strategy('ripple'), swell: strategy('swell'), surge: strategy('surge') },
  levels: tuneLevels({ ripple: { thinkMs: [250, 500] }, swell: { thinkMs: [250, 500] }, surge: { thinkMs: [200, 450] } }),
  disclosures: { ripple: [BOT.rippleTell], all: [BOT.fair] },
};
