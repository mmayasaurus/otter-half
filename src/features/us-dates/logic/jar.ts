// The Date Jar: what fits, drawing three, and what a draw has come to (spec 4.7, 4.8). Pure.
import { rng } from '@/core/gamekit';
import { overlapRank, overlapWinners } from '@/kits/us-seal-kit';
import { COST_RANK, ENERGY_RANK, type DrawDoc, type DrawPhase, type Idea, type JarFilters, type Row } from '../types';

export const DAY_MS = 86_400_000;
export const MAX_RESHAKES = 2;

export function fits(card: Idea, f: JarFilters): boolean {
  return (f.len === 'any' || card.len === f.len)
    && COST_RANK[card.cost] <= COST_RANK[f.cost]
    && ENERGY_RANK[card.energy] <= ENERGY_RANK[f.energy]
    && (f.place === 'either' || card.place === f.place)
    && (f.apart ? card.apart : card.sameRoom);
}

/** Loosened one after the other, each on top of the last. `apart` is not here on purpose: it is never loosened. */
const LADDER: readonly Partial<JarFilters>[] = [{ energy: 'high' }, { cost: 'splurge' }, { len: 'any' }, { place: 'either' }];

interface Rung {
  filters: JarFilters;
  relaxed: (keyof JarFilters)[];
}

function rungs(filters: JarFilters): Rung[] {
  const out: Rung[] = [{ filters, relaxed: [] }];
  for (const step of LADDER) {
    const last = out[out.length - 1];
    const [key] = Object.keys(step) as (keyof JarFilters)[];
    if (last.filters[key] === step[key]) continue;
    out.push({ filters: { ...last.filters, ...step }, relaxed: [...last.relaxed, key] });
  }
  return out;
}

export interface DrawInput {
  filters: JarFilters;
  /** cards in the Yes pile now */
  pile: readonly Idea[];
  /** bundled, live cards that are neither in the pile, nor tucked away, nor done */
  deck: readonly Idea[];
  /** the shaker's own private "not for us" */
  myNoes: ReadonlySet<string>;
  prev: readonly string[];
  seed: string;
}

const sorted = (cards: readonly Idea[]): Idea[] => [...cards].sort((a, b) => (a.id < b.id ? -1 : 1));

export function drawThree(input: DrawInput): { cardIds: string[]; relaxed: (keyof JarFilters)[] } {
  const { filters, seed } = input;
  const pile = sorted(input.pile);
  const inPile = new Set(pile.map((c) => c.id));
  const deck = sorted(input.deck.filter((c) => !input.myNoes.has(c.id) && !inPile.has(c.id)));
  const r = rng(seed);
  const steps = rungs(filters);

  const pools = (f: JarFilters, prev: ReadonlySet<string>): { P: string[]; D: string[] } => {
    const pick = (cards: Idea[]): string[] => cards.filter((c) => !prev.has(c.id) && fits(c, f)).map((c) => c.id);
    return { P: pick(pile), D: pick(deck) };
  };
  const three = ({ P, D }: { P: string[]; D: string[] }): string[] | null => {
    if (P.length + D.length < 3) return null;
    if (filters.pool === 'deck') return r.shuffle([...P, ...D].sort()).slice(0, 3);
    return P.length >= 3 ? r.shuffle(P).slice(0, 3) : [...P, ...r.shuffle(D).slice(0, 3 - P.length)];
  };

  for (const prev of input.prev.length > 0 ? [new Set(input.prev), new Set<string>()] : [new Set<string>()]) {
    for (const step of steps) {
      const chosen = three(pools(step.filters, prev));
      if (chosen) return { cardIds: r.shuffle(chosen), relaxed: step.relaxed };
    }
  }
  const last = steps[steps.length - 1];
  const { P, D } = pools(last.filters, new Set());
  return { cardIds: r.shuffle([...P, ...D].slice(0, 3)), relaxed: last.relaxed };
}

/** The live line under the controls: how many pile cards fit as set. */
export const fitting = (pile: readonly Idea[], filters: JarFilters): number => pile.filter((c) => fits(c, filters)).length;

// ------------------------------------------------------------------------------------------- order and result

/** The part of a sealed pair this module looks at. */
export interface PairView {
  mine?: { body?: { order: string[] }; removed?: boolean };
  theirs?: { body?: { order: string[] }; removed?: boolean };
  waiting?: 'partner' | 'rule' | 'sync';
}

/** cyrb53: a small, fast, well-spread string hash. */
function hash53(s: string): number {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    a = Math.imul(a ^ ch, 2654435761);
    b = Math.imul(b ^ ch, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return 4294967296 * (2097151 & b) + (a >>> 0);
}

/** The id of a draw's sealed pair. Seal ids are shorter than document ids may be. */
export const pairIdOf = (drawId: string): string =>
  (/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(drawId) ? drawId : `j_${hash53(drawId).toString(36)}`);

/** What a draw has come to. Derived the same way on both phones, so nothing has to be written to publish it. */
export function drawPhase(draw: Row<DrawDoc>, pair: PairView | undefined, now: number): DrawPhase {
  if (draw.closedAt) return { phase: 'closed', reason: draw.closedReason ?? 'shelved' };
  if (draw.cardIds.length === 1) return { phase: 'picked', cardId: draw.cardIds[0], via: 'only-one', bothFirst: false };
  const mine = pair?.mine?.body?.order;
  const theirs = pair?.theirs?.body?.order;
  if (mine && theirs) {
    const ranked = overlapRank(mine, theirs);
    if (!ranked[0]?.mutual) return { phase: 'no-overlap' };
    const winners = overlapWinners(ranked);
    const tie = winners.length > 1;
    const cardId = tie ? rng(`${draw.id}:tide`).pick([...winners].sort()) : winners[0];
    return { phase: 'picked', cardId, via: tie ? 'tide' : 'overlap', bothFirst: mine[0] === cardId && theirs[0] === cardId };
  }
  if (draw.solo) return { phase: 'picked', cardId: draw.solo.cardId, via: 'solo', bothFirst: false, soloBy: draw.solo.by };
  if (now >= draw.at + DAY_MS) return { phase: 'expired' };
  const mineSealed = pair?.mine !== undefined && !pair.mine.removed;
  const theirsSealed = pair?.theirs !== undefined && !pair.theirs.removed;
  return { phase: 'ordering', mineSealed, theirsSealed, waitingOnSync: mineSealed && theirsSealed && pair?.waiting === 'sync' };
}

export type PairLookup = (drawId: string) => PairView | undefined;

export interface CurrentDraw {
  draw: Row<DrawDoc>;
  phase: DrawPhase;
}

/** The one draw the jar is about, and the twins of a simultaneous shake that have to be closed. */
export function currentDraw(
  draws: readonly Row<DrawDoc>[], pairOf: PairLookup, now: number,
): { current: CurrentDraw | null; twins: Row<DrawDoc>[]; expired: Row<DrawDoc>[] } {
  const all = draws.map((draw) => ({ draw, phase: drawPhase(draw, pairOf(draw.id), now) }));
  const ordering = all.filter((d) => d.phase.phase === 'ordering').sort((a, b) => (a.draw.id < b.draw.id ? -1 : 1));
  const expired = all.filter((d) => d.phase.phase === 'expired').map((d) => d.draw);
  if (ordering.length > 0) return { current: ordering[0], twins: ordering.slice(1).map((d) => d.draw), expired };
  const recent = all
    .filter((d) => (d.phase.phase === 'picked' || d.phase.phase === 'no-overlap') && now < d.draw.at + DAY_MS)
    .sort((a, b) => b.draw.at - a.draw.at || (a.draw.id < b.draw.id ? 1 : -1));
  return { current: recent[0] ?? null, twins: [], expired };
}

export function canReshake(current: CurrentDraw): boolean {
  return current.phase.phase === 'ordering' && !current.phase.theirsSealed && current.draw.shake < MAX_RESHAKES;
}

// ------------------------------------------------------------------------------------------- numbering the three

/** Tap a card: it gets the next number, or gives its number up. */
export const toggleRank = (order: readonly string[], id: string): string[] =>
  (order.includes(id) ? order.filter((x) => x !== id) : [...order, id]);

/** Move a numbered card one place up (-1) or down (1). */
export function moveRank(order: readonly string[], id: string, by: -1 | 1): string[] {
  const at = order.indexOf(id);
  const to = at + by;
  if (at < 0 || to < 0 || to >= order.length) return [...order];
  const next = [...order];
  [next[at], next[to]] = [next[to], next[at]];
  return next;
}
