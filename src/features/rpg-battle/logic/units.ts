// Small readers of a battle state, and what everybody in it is called.
import type { BattleState, CallingId, ContentIndex, Id, Knot, MarkId, Unit } from '@/kits/rpg-engine';
import { otherSeat, type Seat } from './types';

export const unit = (s: BattleState, uid: string | undefined): Unit | undefined => s.units.find((u) => u.uid === uid);
export const heroOf = (s: BattleState, seat: Seat): Unit | undefined => unit(s, seat);
export const foesOf = (s: BattleState): Unit[] => s.units.filter((u) => u.side === 'foe');
export const upright = (u: Unit | undefined): boolean => u !== undefined && (u.side === 'hero' ? !u.frazzled && u.hp > 0 : !u.settled && !u.away);
export const openKnots = (s: BattleState): Knot[] => s.knots.filter((k) => !k.untied);
export const canAct = (s: BattleState): boolean => upright(unit(s, 'a')) && upright(unit(s, 'b'));

export const speedAt = { swift: 0, steady: 1, slow: 2 } as const;
export const SPEED_LANES = ['swift', 'steady', 'slow'] as const;
/** Turned Wind and its like: every n-th round runs Slow, Steady, Swift. */
export const isReversed = (s: BattleState, round = s.round): boolean =>
  (s.rules ?? []).some((r) => r.k === 'reverseOrderEvery' && r.n >= 1 && round % r.n === 0);
export const signalsPerPlan = (s: BattleState | undefined): number =>
  Math.min(3, Math.max(1, ...(s?.rules ?? []).map((r) => (r.k === 'signalsPerPlan' ? r.value : 1))));

/** Hero names by seat; Loose Ends of one kind are numbered so that a sentence can tell which one it means. */
export function unitNames(s: BattleState, c: ContentIndex, heroes: Record<Seat, string>): Record<string, string> {
  const names: Record<string, string> = { a: heroes.a, b: heroes.b };
  const kin: Record<Id, number> = {};
  for (const u of foesOf(s)) kin[u.defId] = (kin[u.defId] ?? 0) + 1;
  const seen: Record<Id, number> = {};
  for (const u of foesOf(s)) {
    const name = c.get<{ name: string }>(u.kind === 'snarl' ? 'snarl' : 'looseEnd', u.defId)?.name ?? 'Loose End';
    const n = (seen[u.defId] = (seen[u.defId] ?? 0) + 1);
    names[u.uid] = kin[u.defId]! > 1 ? `${name} ${n}` : name;
  }
  return names;
}

export const callingOf = (s: BattleState, seat: Seat): CallingId | undefined => heroOf(s, seat)?.calling;
/** Could the partner of `seat` cash a mark of this kind with something equipped? */
export function cashersOf(s: BattleState, seat: Seat, mark: MarkId, c: ContentIndex, cashes: (skillId: Id) => readonly MarkId[]): Id[] {
  return (heroOf(s, otherSeat(seat))?.skillIds ?? []).filter((id) => c.has('skill', id) && cashes(id).includes(mark));
}
