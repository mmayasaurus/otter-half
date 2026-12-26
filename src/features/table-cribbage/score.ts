// What cards are worth: while laying them, in the show, and in Count it yourself. Pure.
import { cardCode, fifteens, pairsIn, pipValue, rankOf, runsIn, sameRank, suitOf, type CardId } from '@/kits/table-cards-kit';

export const LIMIT = 31;

// ---- laying cards ------------------------------------------------------------------------------------------

export interface PegPoints {
  count: number;
  fifteen: 0 | 2;
  thirtyOne: 0 | 2;
  pair: 0 | 2 | 6 | 12;
  /** Length of the run the last card completes, in points too. */
  run: number;
}

export const countOf = (cards: readonly CardId[]): number => cards.reduce((sum, c) => sum + pipValue(c), 0);

/** What the LAST card of `run` pegs, `run` being every card of the current count. */
export function pegPoints(run: readonly CardId[]): PegPoints {
  const count = countOf(run);
  const last = run[run.length - 1];
  let alike = 0;
  while (last !== undefined && alike < run.length && sameRank(run[run.length - 1 - alike]!, last)) alike++;
  let length = 0;
  for (let n = run.length; n >= 3 && !length; n--) {
    const ranks = run.slice(-n).map(rankOf);
    if (new Set(ranks).size === n && Math.max(...ranks) - Math.min(...ranks) === n - 1) length = n;
  }
  return {
    count,
    fifteen: count === 15 ? 2 : 0,
    thirtyOne: count === LIMIT ? 2 : 0,
    pair: alike >= 2 ? ((alike * (alike - 1)) as 2 | 6 | 12) : 0,
    run: length,
  };
}

export const pegTotal = (p: PegPoints): number => p.fifteen + p.thirtyOne + p.pair + p.run;

/** The cards at the end of the count that made those points, for the bounce. */
export function pegCards(run: readonly CardId[], why: string): CardId[] {
  const p = pegPoints(run);
  if (why === '15' || why === '31') return [...run];
  if (why === 'pair') return run.slice(-(p.pair === 12 ? 4 : p.pair === 6 ? 3 : 2));
  if (why === 'run') return run.slice(-p.run);
  return run.slice(-1);
}

// ---- the show ----------------------------------------------------------------------------------------------

export type ComboKind = 'fifteen' | 'pair' | 'run' | 'flush' | 'nobs';
export interface Combo {
  kind: ComboKind;
  cards: CardId[];
  pts: number;
}

const sameSuits = (cards: readonly CardId[]): boolean => cards.every((c) => suitOf(c) === suitOf(cards[0]!));

/** The part of a score that depends on suits. */
export function suitCombos(four: readonly CardId[], cut: CardId, crib: boolean): Combo[] {
  const out: Combo[] = [];
  if (sameSuits(four)) {
    if (suitOf(cut) === suitOf(four[0]!)) out.push({ kind: 'flush', cards: [...four, cut], pts: 5 });
    else if (!crib) out.push({ kind: 'flush', cards: [...four], pts: 4 });
  }
  const jack = four.find((c) => rankOf(c) === 11 && suitOf(c) === suitOf(cut));
  if (jack !== undefined) out.push({ kind: 'nobs', cards: [jack], pts: 1 });
  return out;
}

export function showScore(four: readonly CardId[], cut: CardId, crib: boolean): { pts: number; combos: Combo[] } {
  const five = [...four, cut];
  const combos: Combo[] = [
    ...fifteens(five).map((cards): Combo => ({ kind: 'fifteen', cards, pts: 2 })),
    ...pairsIn(five).map((cards): Combo => ({ kind: 'pair', cards, pts: 2 })),
    ...runsIn(five).map((cards): Combo => ({ kind: 'run', cards, pts: cards.length })),
    ...suitCombos(four, cut, crib),
  ];
  return { pts: combos.reduce((sum, c) => sum + c.pts, 0), combos };
}

/** Combos of one kind (and length) belong on one chip. */
export interface ComboGroup {
  key: string;
  kind: ComboKind;
  /** Cards in each combo: only runs differ. */
  size: number;
  combos: Combo[];
  pts: number;
}

export function groupCombos(combos: readonly Combo[]): ComboGroup[] {
  const groups: ComboGroup[] = [];
  for (const c of combos) {
    let group = groups.find((g) => g.kind === c.kind);
    if (!group) groups.push((group = { key: c.kind, kind: c.kind, size: c.cards.length, combos: [], pts: 0 }));
    group.combos.push(c);
    group.pts += c.pts;
  }
  return groups;
}

// ---- Count it yourself -------------------------------------------------------------------------------------

export type ClaimMiss = 'nothing' | 'already' | 'longer-run' | 'flush-cut' | 'crib-flush';
export interface CountSet {
  four: CardId[];
  cut: CardId;
  crib: boolean;
}

export const comboKey = (c: Pick<Combo, 'kind' | 'cards'>): string => `${c.kind}:${c.cards.map(cardCode).sort().join(' ')}`;

const sameCards = (a: readonly CardId[], b: readonly CardId[]): boolean => a.length === b.length && a.every((c) => b.includes(c));

function isNamed(combo: Combo, sel: readonly CardId[], cut: CardId): boolean {
  if (combo.kind === 'pair') return sel.length >= 2 && sel.every((c) => sameRank(c, sel[0]!)) && combo.cards.every((c) => sel.includes(c));
  if (combo.kind === 'nobs') return sameCards(sel, combo.cards) || sameCards(sel, [...combo.cards, cut]);
  return sameCards(sel, combo.cards);
}

/** Everything new that a selection of cards is worth, or a friendly reason why it is worth nothing. */
export function claim(sel: readonly CardId[], set: CountSet, done: readonly string[]): { ok: true; add: Combo[] } | { ok: false; line: ClaimMiss } {
  const { combos } = showScore(set.four, set.cut, set.crib);
  const named = combos.filter((c) => isNamed(c, sel, set.cut));
  const add = named.filter((c) => !done.includes(comboKey(c)));
  if (add.length) return { ok: true, add };
  if (named.length) return { ok: false, line: 'already' };
  if (runsIn([...sel]).some((r) => r.length === sel.length) && combos.some((c) => c.kind === 'run' && sel.every((x) => c.cards.includes(x)))) {
    return { ok: false, line: 'longer-run' };
  }
  if (sel.length === 4 && sameSuits(sel)) {
    if (combos.some((c) => c.kind === 'flush' && c.pts === 5)) return { ok: false, line: 'flush-cut' };
    if (set.crib) return { ok: false, line: 'crib-flush' };
  }
  return { ok: false, line: 'nothing' };
}

/** The combos of a set whose keys are in `done`, and what they add up to. */
export function claimed(set: CountSet, done: readonly string[]): { combos: Combo[]; pts: number } {
  const combos = showScore(set.four, set.cut, set.crib).combos.filter((c) => done.includes(comboKey(c)));
  return { combos, pts: combos.reduce((sum, c) => sum + c.pts, 0) };
}

// ---- what to keep ------------------------------------------------------------------------------------------

/** The 15 ways to lay two of six away, as indexes. The order is part of the rules (`legalMoves`). */
export const SLOTS: readonly (readonly [number, number])[] = [0, 1, 2, 3, 4].flatMap((i) => [1, 2, 3, 4, 5].filter((j) => j > i).map((j) => [i, j] as const));

/** Fifteens, pairs and runs only. */
export const plainPoints = (cards: readonly CardId[]): number =>
  fifteens([...cards]).length * 2 + pairsIn([...cards]).length * 2 + runsIn([...cards]).reduce((sum, r) => sum + r.length, 0);

const rankPart = new Map<string, number>();
/** `showScore(...).pts` for a hand, remembering the part that only depends on the five ranks. */
function handPoints(four: readonly CardId[], cut: CardId): number {
  const key = [...four, cut].map(rankOf).sort((a, b) => a - b).join(',');
  let pts = rankPart.get(key);
  if (pts === undefined) rankPart.set(key, (pts = plainPoints([...four, cut])));
  return pts + suitCombos(four, cut, false).reduce((sum, c) => sum + c.pts, 0);
}

export interface KeepValue {
  slots: [number, number];
  keep: CardId[];
  toss: [CardId, CardId];
  /** Exact average of the kept hand over the 46 cards that could be cut. */
  avg: number;
}

export function keepValues(six: readonly CardId[]): KeepValue[] {
  const unseen = Array.from({ length: 52 }, (_, c) => c).filter((c) => !six.includes(c));
  return SLOTS.map(([i, j]) => {
    const keep = six.filter((_, k) => k !== i && k !== j);
    return { slots: [i, j], keep, toss: [six[i]!, six[j]!], avg: unseen.reduce((sum, cut) => sum + handPoints(keep, cut), 0) / unseen.length };
  });
}

/** What two cards bring a crib on average, fitted to 20,000 sampled cribs per pair of ranks. */
export function toss(a: CardId, b: CardId): number {
  const gap = Math.abs(rankOf(a) - rankOf(b));
  const pips = pipValue(a) + pipValue(b);
  const fives = [a, b].filter((c) => rankOf(c) === 5).length;
  return (gap === 0 ? 2.4 : gap === 1 ? 0.9 : gap === 2 ? 0.5 : 0) + (pips === 15 ? 2 : 0) + (pips === 5 && gap > 0 ? 0.6 : 0) + 1.6 * fives;
}
