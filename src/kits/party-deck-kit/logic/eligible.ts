// Which cards may be dealt: needs, active packs, the nine eligibility checks and the standing checks.
import { HISTORY_DAYS } from '../constants';
import type { AvoidableNeed, Card, DealContext, DealFilter, Heat, Need, PackDef, RaftFacts, Tonight, Topic } from '../types';

/** The needs a round can meet right now (spec 4.3 table). */
export function needsMet(i: { tonight: Tonight | null; facts: RaftFacts; raftAgeDays: number;
  have?: Need[]; avoided: ReadonlySet<AvoidableNeed> }): Set<Need> {
  const out = new Set<Need>();
  const have = new Set<Need>(i.have ?? []);
  const together = i.tonight?.setting === 'together';
  if (i.facts.history || i.raftAgeDays >= HISTORY_DAYS) out.add('shared-history');
  if (i.facts.home) out.add('cohabiting');
  if ((together || have.has('voice')) && !i.avoided.has('voice')) out.add('voice');
  if ((together || have.has('drawing')) && !i.avoided.has('drawing')) out.add('drawing');
  if (together && !i.avoided.has('movement')) out.add('movement');
  if (together) out.add('props');
  if (have.has('camera') && !i.avoided.has('camera')) out.add('camera');
  if (have.has('both-online')) out.add('both-online');
  return out;
}

/** A pack is in play: toggled on, unlocked, and inside the heat cap. */
export function packActive<P>(pack: PackDef<P>,
  ctx: Pick<DealContext, 'packsOn' | 'bondLevel' | 'raftAgeDays' | 'heatCap'>): boolean {
  if (!ctx.packsOn.has(pack.id)) return false;
  if (!packUnlocked(pack, ctx)) return false;
  if (pack.kind === 'warm' && ctx.heatCap < 2) return false;
  if (pack.kind === 'hot' && ctx.heatCap < 3) return false;
  return true;
}

export function packUnlocked<P>(pack: PackDef<P>, ctx: { bondLevel: number; raftAgeDays: number }): boolean {
  const u = pack.unlock;
  if (!u) return true;
  if (u.bondLevel !== undefined && ctx.bondLevel < u.bondLevel) return false;
  if (u.raftAgeDays !== undefined && ctx.raftAgeDays < u.raftAgeDays) return false;
  return true;
}

/** True for a pack whose data file may only be imported while it is active. */
export function isHeatPack<P>(pack: PackDef<P>): boolean {
  return pack.kind === 'warm' || pack.kind === 'hot';
}

/** The set of pack ids switched on, given the stored toggles and the optIn defaults. */
export function packsOnFrom<P>(packs: PackDef<P>[], toggles: Record<string, boolean | null | undefined> | undefined): Set<string> {
  const on = new Set<string>();
  for (const p of packs) {
    const t = toggles?.[p.id];
    if (t === true || (t !== false && !p.optIn)) on.add(p.id);
  }
  return on;
}

/** The nine checks of spec 4.3, in order. `filter.packs` is applied by the pool builder. */
export function eligible<P>(card: Card<P>, filter: DealFilter | undefined, ctx: DealContext): boolean {
  if (card.retired === true || ctx.retiredIds.has(card.id)) return false;                       // 1
  if (card.heat > ctx.heatCap) return false;                                                    // 2
  if (card.topics) for (const t of card.topics) if (ctx.fences.has(t)) return false;            // 3
  const setting = card.setting ?? 'anywhere';                                                   // 4
  if (setting !== 'anywhere' && !(ctx.tonight !== null && ctx.tonight.setting === setting)) return false;
  if (card.needs) for (const n of card.needs) if (!ctx.needsMet.has(n)) return false;           // 5
  if (!filter) return true;
  if (filter.depth) {                                                                           // 6
    const [lo, hi] = filter.depth;
    if (card.depth < lo || card.depth > hi) return false;
  }
  if (filter.moods && filter.moods.length > 0) {                                                // 7
    const mine = card.mood ?? [];
    if (!filter.moods.some((m) => mine.includes(m))) return false;
  }
  if (filter.minutesMax !== undefined && (card.minutes ?? 3) > filter.minutesMax) return false; // 8
  if (filter.categories && filter.categories.length > 0) {                                      // 9
    if (card.category === undefined || !filter.categories.includes(card.category)) return false;
  }
  return true;
}

export interface StandingContext {
  heatCap: Heat;
  fences: ReadonlySet<Topic>;
  avoided: ReadonlySet<AvoidableNeed>;
  retiredIds: ReadonlySet<string>;
  facts: RaftFacts;
  raftAgeDays: number;
}

/** The checks resolve() re-applies to a card that was dealt earlier (spec 4.9). Tonight, the transient
 *  needs and pack toggles are deliberately not part of it. */
export function standing<P>(card: Card<P>, s: StandingContext): boolean {
  if (card.retired === true || s.retiredIds.has(card.id)) return false;
  if (card.heat > s.heatCap) return false;
  if (card.topics) for (const t of card.topics) if (s.fences.has(t)) return false;
  if (card.needs) {
    for (const n of card.needs) {
      if ((n === 'movement' || n === 'voice' || n === 'camera' || n === 'drawing') && s.avoided.has(n)) return false;
      if (n === 'cohabiting' && !s.facts.home) return false;
      if (n === 'shared-history' && !(s.facts.history || s.raftAgeDays >= HISTORY_DAYS)) return false;
    }
  }
  return true;
}
