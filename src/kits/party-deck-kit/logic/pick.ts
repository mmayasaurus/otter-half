// Choosing cards: pickDeal (spec 4.6) and the wildcard and bottle cadence (spec 4.5 step 4). Pure.
import { hash32 } from '../hash';
import type { Card, DeckDef, PickOpts } from '../types';

const positions = new WeakMap<readonly string[], Map<string, number>>();

/** id -> index, cached per order array (orders are memoised by the engine and never mutated). */
function positionsOf(order: readonly string[]): Map<string, number> {
  let m = positions.get(order);
  if (!m) {
    m = new Map();
    for (let i = 0; i < order.length; i++) if (!m.has(order[i])) m.set(order[i], i);
    positions.set(order, m);
  }
  return m;
}

const TIER_FRESH = 0;
const TIER_WAITING = 1;
const TIER_REPEAT = 2;

/** True when `b` may not directly follow `a`. */
export function breaksSpacing(a: Card<unknown> | undefined, b: Card<unknown>, spacing: DeckDef<unknown>['spacing']): boolean {
  if (!a) return false;
  if ((spacing?.noRepeatCategory ?? true) && a.category !== undefined && a.category === b.category) return true;
  if ((spacing?.noConsecutiveDive ?? true) && a.depth === 4 && b.depth === 4) return true;
  return false;
}

export function pickDeal<P>(pool: Card<P>[], seen: ReadonlySet<string>, order: string[], n: number,
  spacing: DeckDef<P>['spacing'], lastDealt: Card<P>[], opts: PickOpts = {}): Card<P>[] {
  const { skipped, prevSeen, age, trail, preferMood, repeats = true } = opts;
  const pos = positionsOf(order);
  const used = new Set<string>();
  const queue: { card: Card<P>; key: [number, number, number, number, number] }[] = [];
  for (const card of pool) {
    if (used.has(card.id)) continue;
    used.add(card.id);
    const tier = skipped?.has(card.id) ? TIER_WAITING : seen.has(card.id) ? TIER_REPEAT : TIER_FRESH;
    if (tier === TIER_REPEAT && (!repeats || trail?.has(card.id))) continue;
    const at = pos.get(card.id) ?? order.length;
    queue.push({
      card,
      key: tier === TIER_REPEAT
        ? [tier, 0, 0, age ? age(card.id) : 0, at]
        : [tier,
          preferMood && !(card.mood ?? []).includes(preferMood) ? 1 : 0,
          tier === TIER_FRESH && prevSeen?.has(card.id) ? 1 : 0,
          at, 0],
    });
  }
  queue.sort((a, b) => {
    for (let i = 0; i < a.key.length; i++) {
      const d = a.key[i] - b.key[i];
      if (d !== 0) return d;
    }
    return a.card.id < b.card.id ? -1 : a.card.id > b.card.id ? 1 : 0;
  });

  const out: Card<P>[] = [];
  let prev: Card<P> | undefined = lastDealt.at(-1);
  while (out.length < n && queue.length > 0) {
    // Spacing defers a card, it never makes the deal shorter: with no fitting candidate the first one goes.
    const fit = queue.findIndex((q) => !breaksSpacing(prev, q.card, spacing));
    const [next] = queue.splice(fit < 0 ? 0 : fit, 1);
    out.push(next.card);
    prev = next.card;
  }
  return out;
}

// ---- cadence ------------------------------------------------------------------------------------------------

export type SlotKind = 'card' | 'wild' | 'bottle';

export interface Cadence {
  sinceWild: number; wilds: number;
  sinceBottle: number; bottles: number;
  /** What the slot before the next one was, so specials never sit side by side, across deals too. */
  tail: SlotKind | null;
}

export interface CadenceRules {
  seed: string;
  /** undefined: no wildcards in this deal. */
  wildcardEvery?: [number, number];
  /** false: no bottles in this deal. */
  bottles: boolean;
  /** Average cards per bottle in the first tide. */
  rate: number;
  cycle: number;
}

/** The card count at which the next wildcard is due, lo..hi. */
export function wildAt(seed: string, wilds: number, [lo, hi]: [number, number]): number {
  return lo + (hash32(`${seed}|w|${wilds}`) % (hi - lo + 1));
}

/** How many cards go by before the next bottle: rate - 3 .. rate + 1, a little denser from the second tide on. */
export function bottleGap(seed: string, bottles: number, rate: number, cycle: number): number {
  const r = cycle >= 2 ? Math.max(3, rate - 2) : rate;
  return r - 3 + (hash32(`${seed}|b|${bottles}`) % 5);
}

/** What the next slot should hold. `waiting` = at least one bottle could be dealt right now. */
export function nextSlot(c: Cadence, rules: CadenceRules, waiting: boolean): SlotKind {
  const afterCard = c.tail === null || c.tail === 'card';
  if (rules.wildcardEvery && afterCard && c.sinceWild >= wildAt(rules.seed, c.wilds, rules.wildcardEvery) - 1) return 'wild';
  if (rules.bottles && waiting && afterCard
    && c.sinceBottle >= bottleGap(rules.seed, c.bottles, rules.rate, rules.cycle)) return 'bottle';
  return 'card';
}

/** The counters after a slot was really filled. */
export function advance(c: Cadence, kind: SlotKind, waiting: boolean): Cadence {
  if (kind === 'wild') return { ...c, sinceWild: 0, wilds: c.wilds + 1, tail: 'wild' };
  if (kind === 'bottle') return { ...c, sinceBottle: 0, bottles: c.bottles + 1, tail: 'bottle' };
  return { ...c, sinceWild: c.sinceWild + 1, sinceBottle: c.sinceBottle + (waiting ? 1 : 0), tail: 'card' };
}

/** The kinds of the next n slots, assuming every slot can be filled. */
export function planSlots(n: number, start: Cadence, rules: CadenceRules, waitingBottles: number):
  { slots: SlotKind[]; cadence: Cadence } {
  let c = start;
  let left = waitingBottles;
  const slots: SlotKind[] = [];
  for (let i = 0; i < n; i++) {
    const kind = nextSlot(c, rules, left > 0);
    c = advance(c, kind, left > 0);
    if (kind === 'bottle') left--;
    slots.push(kind);
  }
  return { slots, cadence: c };
}
