// Reading a finished exchange: who did what, in which round. Built from the stored events, so it is right on a phone that was elsewhere.
import type { BattleEvent, BattleState, Id, Speed } from '@/kits/rpg-engine';
import type { Seat } from './types';

export interface RoundEvents { n: number; events: BattleEvent[]; at: number }
/** Every round opens with its own event. `at` = index of that event in the whole list. */
export function splitRounds(events: readonly BattleEvent[]): RoundEvents[] {
  const out: RoundEvents[] = [];
  events.forEach((e, i) => {
    if (e.t === 'round') out.push({ n: e.n, events: [e], at: i });
    else if (out.length) out[out.length - 1]!.events.push(e);
  });
  return out;
}

export interface PlanRow {
  round: number;
  kind: 'move' | 'splice' | 'biscuit' | 'late';
  use?: Id; was?: Id; speed?: Speed; target?: string;
  /** Zero-based index of the Standing Order that asked for it. */
  byRule?: number;
  /** The absent partner's Banked Assist. */
  assist?: boolean;
  splice?: { openId: Id; finishId: Id; half: 'open' | 'finish' };
}

const isHero = (uid: string): uid is Seat => uid === 'a' || uid === 'b';

/** What an act was aimed at: the first thing it touched before somebody else acted. */
function targetOf(events: readonly BattleEvent[], i: number, uid: string): string | undefined {
  for (let j = i + 1; j < events.length; j++) {
    const e = events[j]!;
    if (e.t === 'act' || e.t === 'round') return undefined;
    if (e.t === 'hit' && e.src === uid) return e.dst;
    if (e.t === 'steady' && e.src === uid) return e.dst;
    if (e.t === 'cover' && e.src === uid) return e.dst;
    if (e.t === 'mark') return e.dst;
    if (e.t === 'status' && e.dst !== 'field' && e.op === 'add') return e.dst;
    if (e.t === 'rally') return e.uid;
  }
  return undefined;
}

export function planRows(events: readonly BattleEvent[], start: BattleState): Record<Seat, PlanRow[]> {
  const rows: Record<Seat, PlanRow[]> = { a: [], b: [] };
  const down: Record<Seat, boolean> = {
    a: Boolean(start.units.find((u) => u.uid === 'a')?.frazzled), b: Boolean(start.units.find((u) => u.uid === 'b')?.frazzled),
  };
  for (const round of splitRounds(events)) {
    const splice = round.events.find((e): e is Extract<BattleEvent, { t: 'splice' }> => e.t === 'splice');
    for (const seat of ['a', 'b'] as const) {
      const i = round.events.findIndex((e) => e.t === 'act' && e.uid === seat && !e.held);
      const act = round.events[i];
      if (act?.t !== 'act') {
        const over = round.events.some((e) => e.t === 'end');
        const sat = down[seat] || round.events.some((e) => e.t === 'frazzle' && e.uid === seat);
        // a round that ended before this hero's turn came has no row to show, unless the hero was sitting it out
        if (sat || !over) rows[seat].push({ round: round.n, kind: sat ? 'biscuit' : 'late' });
        continue;
      }
      const target = act.use === 'guard' ? undefined : targetOf(round.events, i, seat);
      rows[seat].push({
        round: round.n, kind: splice && act.use === 'splice' ? 'splice' : 'move', use: act.use, speed: act.speed,
        ...(target !== undefined && { target }), ...(act.was !== undefined && { was: act.was }), ...(act.byRule !== undefined && { byRule: act.byRule }),
        ...(act.assist && { assist: true }),
        ...(splice && act.use === 'splice' && { splice: { openId: splice.openId, finishId: splice.finishId, half: splice.opener === seat ? 'open' : 'finish' } }),
      });
    }
    for (const e of round.events) {
      if (e.t === 'frazzle' && isHero(e.uid)) down[e.uid] = true;
      if (e.t === 'rally' && isHero(e.uid)) down[e.uid] = false;
    }
  }
  return rows;
}

/** Which rounds had a mark of one hero cashed by the other: the threads drawn between the two columns. */
export function linksOf(events: readonly BattleEvent[]): { round: number; from: Seat; to: Seat }[] {
  const out: { round: number; from: Seat; to: Seat }[] = [];
  for (const { n, events: list } of splitRounds(events)) {
    let by = '';
    const left: Record<string, string> = {};
    for (const e of list) {
      if (e.t === 'act') by = e.uid;
      if (e.t !== 'mark') continue;
      if (e.op === 'add') left[`${e.dst}/${e.id}`] = by;
      const from = left[`${e.dst}/${e.id}`];
      if (e.op === 'cash' && from && from !== by && isHero(from) && isHero(by) && !out.some((x) => x.round === n && x.from === from)) {
        out.push({ round: n, from, to: by });
      }
    }
  }
  return out;
}

export interface RoundTally { n: number; cashes: number; settled: number; knots: number; guards: number; frazzled: number; splices: number }
export const tallyRound = ({ n, events }: RoundEvents): RoundTally => {
  const count = (test: (e: BattleEvent) => boolean): number => events.filter(test).length;
  return {
    n, cashes: count((e) => e.t === 'mark' && e.op === 'cash'), settled: count((e) => e.t === 'settle'), knots: count((e) => e.t === 'knot' && e.op === 'untie'),
    guards: count((e) => e.t === 'act' && isHero(e.uid) && e.use === 'guard'), frazzled: count((e) => e.t === 'frazzle'), splices: count((e) => e.t === 'splice'),
  };
};
