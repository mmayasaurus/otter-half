// A trade: the same number of glyphs from each side, made at the same time (spec 4.10). Pure.
import { TRADE_EACH_DEFAULT } from '../config';
import type { GlyphRound, MemberId, Outcome, ShelfRow, TradeSet } from './types';

export const tradeEach = (rounds?: number): 1 | 2 | 3 =>
  Math.min(3, Math.max(1, Math.ceil((rounds ?? 2 * TRADE_EACH_DEFAULT) / 2))) as 1 | 2 | 3;
export const tradeRid = (setId: string, maker: MemberId, slot: number): string => `${setId}.${maker}.${slot}`;

export interface TradeSlot {
  maker: MemberId;
  slot: number;
  /** the match, or its shelf entry once the match is gone */
  id?: string;
  outcome: null | Outcome;
  points: number;
}

const older = (a: GlyphRound, b: GlyphRound): number => a.startedAt - b.startedAt || a.id.localeCompare(b.id);

/** Both partners' slots in order, and the matches that were sent twice. */
export function tradeSlots(setId: string, set: Pick<TradeSet, 'each'>, rounds: readonly GlyphRound[], entries: readonly ShelfRow[], people: readonly MemberId[]): { slots: TradeSlot[]; extra: GlyphRound[] } {
  const extra: GlyphRound[] = [];
  const here = rounds.filter((r) => r.config.set === setId && r.status !== 'abandoned');
  const known = new Set(here.map((r) => r.id));
  const slots = people.flatMap((maker) => {
    const mine = Array.from({ length: set.each }, (_, i): TradeSlot => {
      const [first, ...more] = here.filter((r) => r.makerId === maker && r.config.slot === i + 1).sort(older);
      extra.push(...more);
      return { maker, slot: i + 1, outcome: first?.state.outcome ?? null, points: first?.state.points ?? 0, ...(first ? { id: first.id } : {}) };
    });
    // a trade opened again after its matches were tidied away
    const gone = entries.filter((e) => e.set === setId && e.maker === maker && !known.has(e.id)).sort((a, b) => a.at - b.at);
    return mine.map((s) => {
      const e = s.id ? undefined : gone.shift();
      return e ? { ...s, id: e.id, outcome: e.outcome, points: e.points } : s;
    });
  });
  return { slots, extra };
}

export type TradeStep = { view: 'summary' } | { view: 'make'; slot: number } | { view: 'guess'; slot: number; id: string } | { view: 'wait' };
export function tradeView(set: Pick<TradeSet, 'status'>, slots: readonly TradeSlot[], me: MemberId): TradeStep {
  if (set.status === 'done' || slots.every((s) => s.outcome !== null)) return { view: 'summary' };
  const free = slots.find((s) => s.maker === me && !s.id);
  if (free) return { view: 'make', slot: free.slot };
  const waiting = slots.find((s) => s.maker !== me && s.id && s.outcome === null);
  if (waiting) return { view: 'guess', slot: waiting.slot, id: waiting.id! };
  return { view: 'wait' };
}

/** What the other phone is busy with, from the documents alone. */
export function partnerTask(slots: readonly TradeSlot[], me: MemberId): 'making' | 'guessing' | 'done' {
  if (slots.some((s) => s.maker !== me && !s.id)) return 'making';
  return slots.some((s) => s.maker === me && s.outcome === null) ? 'guessing' : 'done';
}

export interface TradeSummary { solved: number; of: number; points: number; stars: 0 | 1 | 2; line: string }
/** Dropped glyphs, and those nobody reached, count in neither number. */
export function tradeSummary(slots: readonly TradeSlot[]): TradeSummary {
  const played = slots.filter((s) => s.outcome !== null && s.outcome !== 'dropped');
  const solved = played.filter((s) => s.outcome === 'solved').length;
  return {
    solved, of: played.length, points: played.reduce((n, s) => n + s.points, 0),
    stars: solved === 0 ? 0 : solved === played.length ? 2 : 1,
    line: played.length ? `Solved ${solved} of ${played.length} in Otterglyphs` : 'Traded emoji in Otterglyphs',
  };
}
