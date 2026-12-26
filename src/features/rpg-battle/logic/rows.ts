// Plans as rows of words: the one I sealed, and the two that were opened.
import type { Action, BattleState, ContentIndex, Id, SkillDef } from '@/kits/rpg-engine';
import type { Row } from '../parts/PlanRows';
import { say, T } from '../strings';
import { nameOfUse } from './beat';
import type { PlanRow } from './reveal';
import type { Seat } from './types';

export interface RowWords { names: Record<string, string>; basics: Record<string, string>; spliceName(half: 'open' | 'finish', seat: Seat): string }
/** A target only says something when it is somebody else. */
const worth = (uid: string | undefined, seat: Seat): string | undefined => (uid && uid !== seat ? uid : undefined);

export function rowsOfPlan(actions: readonly Action[], round: number, seat: Seat, down: boolean, c: ContentIndex, w: RowWords): Row[] {
  return actions.map((a, i): Row => {
    if (down && i === 0) return { round, use: 'guard', text: say(T.biscuit) };
    const def = c.get<SkillDef>('skill', a.use);
    const wide = def && (def.target === 'allFoes' || def.target === 'party');
    const target = wide ? undefined : worth(a.targets[0], seat);
    return {
      round: round + i, use: a.use, text: a.use === 'splice' && a.splice ? w.spliceName(a.splice, seat) : nameOfUse(c, seat, a.use, w.basics),
      ...(target && { target }), ...(def && { speed: def.speed }), ...(a.splice && { tone: 'splice' as const }),
    };
  });
}

export function rowsOfReveal(rows: readonly PlanRow[], seat: Seat, c: ContentIndex, w: RowWords, o: { fray: boolean; linked: ReadonlySet<number> }): Row[] {
  const word = (use: Id): string => (use === 'splice' ? say(T.slotSplice) : nameOfUse(c, seat, use, w.basics));
  return rows.map((r): Row => {
    if (r.kind === 'biscuit') return { round: r.round, use: 'guard', text: say(T.biscuit), tone: 'quiet' };
    if (r.kind === 'late' || r.use === undefined) return { round: r.round, text: say(T.late), tone: 'quiet' };
    const text = r.splice ? w.spliceName(r.splice.half, seat) : word(r.use);
    const note = r.assist ? say(T.assistDone, { hero: w.names[seat] ?? '' }) : r.byRule !== undefined ? say(T.byOrder, { hero: w.names[seat] ?? '', n: r.byRule + 1 }) : o.fray ? say(T.byStance, { hero: w.names[seat] ?? '' }) : undefined;
    const target = worth(r.target, seat);
    return {
      round: r.round, use: r.use, text: r.was !== undefined && r.was !== r.use ? say(T.insteadOf, { was: word(r.was), now: text }) : text,
      ...(target && { target }), ...(r.speed && { speed: r.speed }), ...(note && { note }), ...(r.splice && { tone: 'splice' as const }), ...(o.linked.has(r.round) && { linked: true }),
    };
  });
}
export const isDown = (s: BattleState, seat: Seat): boolean => Boolean(s.units.find((u) => u.uid === seat)?.frazzled);
