// Who can undo what, right now.
import { legalActions, previewAction } from '@/kits/rpg-engine';
import type { BattleState, ContentIndex, Id, Knot, SkillDef } from '@/kits/rpg-engine';
import { skillMarks } from '@/kits/rpg-ui';
import { otherSeat, type Seat } from './types';
import { openKnots } from './units';

export interface KnotHelp { knot: Knot; by: Record<Seat, { skillId: Id; now: boolean }[]> }

const mayUntie = (k: Knot, seat: Seat): boolean => (k.by ?? 'either') === 'either' || k.by === seat;
const unties = (def: SkillDef): boolean => {
  const walk = (effects: SkillDef['effects']): boolean => effects.some((e) => e.op === 'untie' || (e.op === 'cash' && walk(e.then ?? [])));
  return walk(def.effects);
};
/** Can this skill open this Knot for this hero? A mark opens the loops that want it; an `untie` opens any of the hero's side. */
export function opens(def: SkillDef, k: Knot, seat: Seat): boolean {
  if (def.target !== 'foe' && def.target !== 'allFoes' && !unties(def)) return false;
  if (!mayUntie(k, seat)) return false;
  return unties(def) || skillMarks(def).applies.some((m) => k.need === 'any' || k.need === m);
}

/** Every open Knot with the moves of both heroes that would undo it. `now`: the Focus is there. */
export function knotHelp(s: BattleState, uidA: Seat, uidB: Seat, c: ContentIndex): KnotHelp[] {
  const moves = (seat: Seat): { def: SkillDef; now: boolean }[] =>
    legalActions(s, seat, c).flatMap((o) => {
      const def = c.get<SkillDef>('skill', o.use);
      return def ? [{ def, now: !o.disabled }] : [];
    });
  const mine: Record<string, ReturnType<typeof moves>> = { [uidA]: moves(uidA), [uidB]: moves(uidB) };
  return openKnots(s).map((knot) => {
    const by = (seat: Seat): KnotHelp['by']['a'] => (mine[seat] ?? []).filter((m) => opens(m.def, knot, seat)).map((m) => ({ skillId: m.def.id, now: m.now }));
    return { knot, by: { a: by('a'), b: by('b') } };
  });
}

export type KnotCaption = { k: 'both' } | { k: 'partner'; need: Knot['need'] } | { k: 'guard' } | { k: 'keep' } | null;
/** One move each per round: with `rounds` rounds to go, can the two of them get to every loop? */
export function coverable(help: readonly KnotHelp[], rounds: number): boolean {
  const slots: Seat[] = Array.from({ length: Math.max(0, rounds) }, () => ['a', 'b'] as const).flat();
  const place = (i: number, free: Seat[]): boolean => {
    const h = help[i];
    if (!h) return true;
    return free.some((seat, j) => {
      const can = rounds <= 1 ? h.by[seat].some((x) => x.now) : h.by[seat].length > 0;
      return can && free.indexOf(seat) === j && place(i + 1, free.filter((_, x) => x !== j));
    });
  };
  return place(0, slots);
}

export function knotCaption(s: BattleState, me: Seat, help: readonly KnotHelp[]): KnotCaption {
  if (!help.length || !s.windUp) return null;
  const rounds = Math.max(1, s.windUp.lands - s.round + 1);
  if (!coverable(help, rounds)) return rounds <= 1 ? { k: 'guard' } : { k: 'keep' };
  const theirs = help.find((h) => !h.by[me].some((x) => x.now) && h.by[otherSeat(me)].length > 0);
  return theirs ? { k: 'partner', need: theirs.knot.need } : { k: 'both' };
}

/** How many loops the move in my slot would undo, and which ones it goes for first. */
export function untiedBy(s: BattleState, me: Seat, action: Parameters<typeof previewAction>[2], c: ContentIndex): string[] {
  const n = previewAction(s, me, action, c).unties;
  if (n < 1) return [];
  const def = c.get<SkillDef>('skill', action.use);
  const list = openKnots(s).filter((k) => (def ? opens(def, k, me) : mayUntie(k, me)));
  // a loop that wants exactly this mark goes before one that takes any
  return [...list].sort((x, y) => Number(x.need === 'any') - Number(y.need === 'any')).slice(0, n).map((k) => k.id);
}
/** The round a wind-up lands in, as an offset from the round being planned; -1 when nothing is coiled. */
export const landsAt = (s: BattleState): number => (s.windUp ? s.windUp.lands - s.round : -1);
