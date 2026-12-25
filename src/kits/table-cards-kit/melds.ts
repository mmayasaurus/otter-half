// Sets, runs and lay-offs. Pure, exact and independent of input order. Jokers are never part of a meld.
import { SUIT_DISPLAY, cardId, isStandard, rankOf, suitOf, suitOrder } from './model';
import { compareCards, sortHand } from './sort';
import { HIDDEN, type CardId, type MeldOptions, type MeldResult, type Suit } from './types';

type AceHigh = MeldOptions['aceHigh'];
type Value = (c: CardId) => number;
type Laid = { card: CardId; meld: number };

const byId = (a: number, b: number): number => a - b;

function clean(cards: CardId[], what: string): CardId[] {
  if (cards.includes(HIDDEN)) throw new RangeError(`${what} cannot read a face-down card; pass the owner's own view`);
  return [...new Set(cards)];
}

function compareIdLists(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i]! - b[i]!;
  return a.length - b.length;
}

const byLengthThenId = (a: CardId[], b: CardId[]): number => a.length - b.length || compareIdLists(a, b);

/** The places an ace may take in a run: 1, 14 or both. */
const lowAllowed = (aceHigh: AceHigh): boolean => aceHigh !== true;
const highAllowed = (aceHigh: AceHigh): boolean => aceHigh === true || aceHigh === 'both';

/** The card at a run position (1..14, where 14 is the ace above the king). */
const cardAt = (suit: Suit, pos: number): CardId => cardId(suit, pos === 14 ? 1 : pos);

/** First run position of a group that is a run (any order), or null. */
function runStart(cards: CardId[], aceHigh: AceHigh): number | null {
  if (cards.length === 0 || !cards.every(isStandard)) return null;
  const suit = suitOf(cards[0]!);
  if (cards.some((c) => suitOf(c) !== suit)) return null;
  const consecutive = (ace: number): number | null => {
    const pos = cards.map((c) => (rankOf(c) === 1 ? ace : rankOf(c))).sort(byId);
    return pos.every((p, i) => p === pos[0]! + i) ? pos[0]! : null;
  };
  return (lowAllowed(aceHigh) ? consecutive(1) : null) ?? (highAllowed(aceHigh) ? consecutive(14) : null);
}

/** Is this one group a set or a run? Order does not matter. */
export function meldKind(cards: CardId[], o: MeldOptions = {}): 'set' | 'run' | null {
  if (clean(cards, 'meldKind').length !== cards.length || !cards.every(isStandard)) return null;
  if (o.sets !== false && (cards.length === 3 || cards.length === 4) && cards.every((c) => rankOf(c) === rankOf(cards[0]!))) return 'set';
  if (o.runs !== false && cards.length >= (o.min ?? 3) && runStart(cards, o.aceHigh) !== null) return 'run';
  return null;
}

/** Every candidate set: four of a rank give the four-card set and its four three-card subsets. */
export function findSets(cards: CardId[]): CardId[][] {
  const hand = clean(cards, 'findSets').filter(isStandard);
  const out: CardId[][] = [];
  for (let rank = 1; rank <= 13; rank++) {
    const group = SUIT_DISPLAY.map((s) => cardId(s, rank)).filter((c) => hand.includes(c));
    if (group.length >= 3) out.push(group);
    if (group.length === 4) for (const skip of group) out.push(group.filter((c) => c !== skip));
  }
  return out.sort(byLengthThenId);
}

/** Every contiguous sub-run of `min` (3) or more cards of one suit, each in run order (Q K A when aces are high). */
export function findRuns(cards: CardId[], o: { aceHigh?: boolean | 'both'; min?: number } = {}): CardId[][] {
  const hand = new Set(clean(cards, 'findRuns').filter(isStandard));
  const min = Math.max(1, o.min ?? 3);
  const first = lowAllowed(o.aceHigh) ? 1 : 2;
  const last = highAllowed(o.aceHigh) ? 14 : 13;
  const out: CardId[][] = [];
  for (const suit of SUIT_DISPLAY) {
    for (let from = first; from <= last; from++) {
      const run: CardId[] = [];
      for (let pos = from; pos <= last && hand.has(cardAt(suit, pos)); pos++) {
        if (from === 1 && pos === 14) break; // the one ace cannot sit at both ends
        run.push(cardAt(suit, pos));
        if (run.length >= min) out.push([...run]);
      }
    }
  }
  return out.sort(byLengthThenId);
}

// ---------------------------------------------------------------------------------------------------------
// The search
// ---------------------------------------------------------------------------------------------------------

/** A meld with its lookup data. Masks are split in two 26-bit halves, so any hand of standard cards fits. */
interface Candidate {
  cards: CardId[];
  sorted: CardId[];
  lo: number;
  hi: number;
}

interface Leaf {
  melds: Candidate[]; // ordered by first id
  dead: CardId[];
  total: number;
}

const HALF = 2 ** 26;

/** Shared tie-break: lowest total, fewest deadwood cards, fewest melds, smallest list of melds. */
function compareLeaves(a: Leaf, b: Leaf): number {
  if (a.total !== b.total) return a.total - b.total;
  if (a.dead.length !== b.dead.length) return a.dead.length - b.dead.length;
  if (a.melds.length !== b.melds.length) return a.melds.length - b.melds.length;
  for (let i = 0; i < a.melds.length; i++) {
    const d = compareIdLists(a.melds[i]!.sorted, b.melds[i]!.sorted);
    if (d !== 0) return d;
  }
  return 0;
}

function withMeld(leaf: Leaf, meld: Candidate): Leaf {
  const melds = [...leaf.melds, meld].sort((a, b) => compareIdLists(a.sorted, b.sorted));
  return { ...leaf, melds };
}

/** Cards that could be melded, the candidates that hold each of them, and the cards that never can. */
function prepare(cards: CardId[], o: MeldOptions) {
  const hand = [...cards].sort(byId);
  const groups = [...(o.sets === false ? [] : findSets(hand)), ...(o.runs === false ? [] : findRuns(hand, o))];
  const useful = hand.filter((c) => groups.some((g) => g.includes(c)));
  const candidates = groups.map((g): Candidate => {
    let lo = 0;
    let hi = 0;
    for (const c of g) {
      const i = useful.indexOf(c);
      if (i < 26) lo |= 1 << i;
      else hi |= 1 << (i - 26);
    }
    return { cards: g, sorted: [...g].sort(byId), lo, hi };
  });
  const holding = useful.map((c) => candidates.filter((m) => m.cards.includes(c)));
  return { useful, holding, never: hand.filter((c) => !useful.includes(c)) };
}

const isUsed = (i: number, lo: number, hi: number): boolean => (i < 26 ? (lo >> i) & 1 : (hi >> (i - 26)) & 1) === 1;

const firstRank = (c: CardId, high: boolean): number => (high && rankOf(c) === 1 ? 14 : rankOf(c));

function sortMelds(melds: CardId[][], o: MeldOptions): CardId[][] {
  const high = o.aceHigh === true;
  return melds
    .map((m) => [...m])
    .sort((a, b) => firstRank(a[0]!, high) - firstRank(b[0]!, high) || suitOrder(a[0]!) - suitOrder(b[0]!));
}

const sortDead = (cards: CardId[], o: MeldOptions): CardId[] => sortHand(cards, 'rank', { aceHigh: o.aceHigh === true });

/**
 * The disjoint melds that leave the lowest total of `value` over the unmatched cards. Exact; ties go to fewer
 * unmatched cards, then fewer melds, then the smallest ids, so the answer never depends on input order.
 */
export function bestMelds(cards: CardId[], value: Value, o: MeldOptions = {}): MeldResult {
  const { useful, holding, never } = prepare(clean(cards, 'bestMelds'), o);
  const memo = new Map<number, Leaf>();

  // The best way to finish once the cards in (lo, hi) are decided. Every part of the comparison survives
  // adding the same melds and deadwood to both sides, so the best remainder is part of the best whole.
  const finish = (from: number, lo: number, hi: number): Leaf => {
    let i = from;
    while (i < useful.length && isUsed(i, lo, hi)) i++;
    if (i === useful.length) return { melds: [], dead: [], total: 0 };
    const key = hi * HALF + lo;
    const known = memo.get(key);
    if (known) return known;
    const card = useful[i]!;
    const rest = i < 26 ? finish(i + 1, lo | (1 << i), hi) : finish(i + 1, lo, hi | (1 << (i - 26)));
    let best: Leaf = { melds: rest.melds, dead: [card, ...rest.dead], total: rest.total + value(card) };
    for (const m of holding[i]!) {
      if ((m.lo & lo) !== 0 || (m.hi & hi) !== 0) continue;
      const option = withMeld(finish(i + 1, lo | m.lo, hi | m.hi), m);
      if (compareLeaves(option, best) < 0) best = option;
    }
    memo.set(key, best);
    return best;
  };

  const best = finish(0, 0, 0);
  const deadwood = sortDead([...best.dead, ...never], o);
  return {
    melds: sortMelds(best.melds.map((m) => m.cards), o),
    deadwood,
    total: deadwood.reduce((sum, c) => sum + value(c), 0),
  };
}

// ---------------------------------------------------------------------------------------------------------
// Lay-offs
// ---------------------------------------------------------------------------------------------------------

/** Lays every card that fits onto the given melds: runs before sets, lowest meld first, until nothing moves. */
export function layoffs(deadwood: CardId[], onto: CardId[][], o: MeldOptions = {}): { laid: Laid[]; left: CardId[]; melds: CardId[][] } {
  const targets = onto.map((cards) => {
    const kind = meldKind(cards, o);
    const from = kind === 'run' ? runStart(cards, o.aceHigh)! : 0;
    return { kind, from, to: from + cards.length - 1, suit: kind ? suitOf(cards[0]!) : null, cards: [...cards] };
  });
  for (const t of targets) {
    if (t.kind === 'set') t.cards.sort((a, b) => compareCards(a, b, 'rank'));
    if (t.kind === 'run') t.cards = t.cards.map((_, i) => cardAt(t.suit!, t.from + i));
  }
  const lowest = lowAllowed(o.aceHigh) ? 1 : 2;
  const highest = highAllowed(o.aceHigh) ? 14 : 13;

  const place = (card: CardId): number => {
    const onRun = targets.findIndex((t) => {
      if (t.kind !== 'run' || t.cards.includes(card)) return false;
      if (t.from > lowest && cardAt(t.suit!, t.from - 1) === card) {
        t.from--;
        t.cards.unshift(card);
        return true;
      }
      if (t.to < highest && cardAt(t.suit!, t.to + 1) === card) {
        t.to++;
        t.cards.push(card);
        return true;
      }
      return false;
    });
    if (onRun >= 0) return onRun;
    return targets.findIndex((t) => {
      if (t.kind !== 'set' || t.cards.length !== 3 || t.cards.includes(card) || rankOf(card) !== rankOf(t.cards[0]!)) return false;
      t.cards.push(card);
      t.cards.sort((a, b) => compareCards(a, b, 'rank'));
      return true;
    });
  };

  let left = clean(deadwood, 'layoffs');
  const laid: Laid[] = [];
  for (let moved = true; moved; ) {
    moved = false;
    const next: CardId[] = [];
    for (const card of left) {
      const meld = isStandard(card) ? place(card) : -1;
      if (meld >= 0) {
        laid.push({ card, meld });
        moved = true;
      } else next.push(card);
    }
    left = next;
  }
  return { laid, left, melds: targets.map((t) => t.cards) };
}

/** Like bestMelds, but judged by what is left after laying off on `onto`. `deadwood` and `total` are after lay-offs. */
export function bestMeldsAfterLayoffs(cards: CardId[], onto: CardId[][], value: Value, o: MeldOptions = {}): MeldResult & { laid: Laid[] } {
  const { useful, holding, never } = prepare(clean(cards, 'bestMeldsAfterLayoffs'), o);
  let best: (Leaf & { laid: Laid[] }) | null = null;

  const visit = (from: number, lo: number, hi: number, melds: Candidate[], dead: CardId[]): void => {
    let i = from;
    while (i < useful.length && isUsed(i, lo, hi)) i++;
    if (i === useful.length) {
      const { laid, left } = layoffs(sortDead([...dead, ...never], o), onto, o);
      const ordered = [...melds].sort((a, b) => compareIdLists(a.sorted, b.sorted));
      const leaf = { melds: ordered, dead: left, total: left.reduce((sum, c) => sum + value(c), 0), laid };
      if (!best || compareLeaves(leaf, best) < 0) best = leaf;
      return;
    }
    for (const m of holding[i]!) {
      if ((m.lo & lo) === 0 && (m.hi & hi) === 0) visit(i + 1, lo | m.lo, hi | m.hi, [...melds, m], dead);
    }
    if (i < 26) visit(i + 1, lo | (1 << i), hi, melds, [...dead, useful[i]!]);
    else visit(i + 1, lo, hi | (1 << (i - 26)), melds, [...dead, useful[i]!]);
  };
  visit(0, 0, 0, [], []);

  const leaf = best! as Leaf & { laid: Laid[] };
  return { melds: sortMelds(leaf.melds.map((m) => m.cards), o), deadwood: leaf.dead, total: leaf.total, laid: leaf.laid };
}

/** One entry per card: what is left after discarding it. Best first. */
export function discardOptions(cards: CardId[], value: Value, o: MeldOptions = {}): (MeldResult & { card: CardId })[] {
  const hand = clean(cards, 'discardOptions');
  return hand
    .map((card) => ({ card, ...bestMelds(hand.filter((c) => c !== card), value, o) }))
    .sort((a, b) => a.total - b.total || value(b.card) - value(a.card) || a.card - b.card);
}
