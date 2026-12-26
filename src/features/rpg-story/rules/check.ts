// Who tries, who leans in, and the dice (spec 4.7).
import { rollCheck, rollKey, checkOdds } from '@/kits/rpg-engine';
import type { CheckBand } from '@/kits/rpg-engine';
import type { SBeatOf } from '../script';
import { FRAY, seatIn, seatIndex } from '../types';
import type { Cast, CheckMark, Draft, HeroId, MemberId, PageDoc, Seat } from '../types';

export const STRAIGHT_STORY = 'straight-story';
type CheckBeat = Pick<SBeatOf<'check'>, 'id' | 'ord' | 'trait' | 'difficulty'>;

/** The heroes this phone may volunteer: my own, and the other one when nobody else can. */
export function mayTry(cast: Cast, me: MemberId, inRun: readonly MemberId[]): HeroId[] {
  return cast.map((h) => h.id).filter((id) => id === me || id === FRAY || !inRun.includes(id));
}

/** A paw is a real partner's, in the run, and never the one attempting. */
export const mayLend = (draft: Draft, who: MemberId, inRun: readonly MemberId[], paws: number): boolean =>
  draft.paw === who || (paws >= 1 && draft.hero !== who && inRun.includes(who));

/** Whether `who` holds the dice for this draft: the one who volunteered, or anybody once that one has left. */
export const mayRoll = (draft: Draft, who: MemberId, inRun: readonly MemberId[]): boolean => draft.by === who || !inRun.includes(draft.by);

const checkMarks = (page: Pick<PageDoc, 'marks'>): number => page.marks.filter((m) => m.k === 'check').length;
/** The true word helps the next check, not every check. */
export const trueWordFor = (page: Pick<PageDoc, 'marks'>, buffs: readonly string[] | undefined): 0 | 1 =>
  (buffs?.includes(STRAIGHT_STORY) && checkMarks(page) === 0 ? 1 : 0);

export function bonusFor(cast: Cast, seat: Seat, trait: CheckBeat['trait'], pawLent: boolean, trueWord: 0 | 1): number {
  return (cast[seatIndex(seat)].plus?.[trait]?.[pawLent ? 1 : 0] ?? 0) + trueWord;
}

export function oddsFor(cast: Cast, seat: Seat, beat: CheckBeat, o: { paw: boolean; grit: 0 | 1; trueWord: 0 | 1 }): { odds: Record<CheckBand, number>; modifier: number } {
  const raw = cast[seatIndex(seat)].traits[beat.trait] - beat.difficulty + o.grit + bonusFor(cast, seat, beat.trait, o.paw, o.trueWord);
  const modifier = Math.min(6, Math.max(-3, raw));
  return { odds: checkOdds(modifier, o.paw), modifier };
}

/** The dice depend on the scene, the visit and the hero, and on nothing anybody can toggle. */
export function rollDraft(o: {
  page: Pick<PageDoc, 'runId' | 'cast' | 'marks'>; draft: Draft; beat: CheckBeat; seed: string; paws: number; grit: number; buffs?: readonly string[];
}): CheckMark {
  const { page, draft, beat } = o;
  const seat = seatIn(page.cast, draft.hero) ?? 'a';
  const paw = draft.paw !== null && draft.paw !== draft.hero && o.paws >= 1 ? draft.paw : undefined;
  const grit: 0 | 1 = draft.grit === 1 && o.grit >= 1 ? 1 : 0;
  const trait = page.cast[seatIndex(seat)].traits[beat.trait];
  const bonus = bonusFor(page.cast, seat, beat.trait, paw !== undefined, trueWordFor(page, o.buffs));
  const r = rollCheck({
    seed: o.seed, key: rollKey('scene', page.runId, draft.visit, draft.hero, 'check', beat.ord), trait, difficulty: beat.difficulty,
    pawLent: paw !== undefined, gritSpent: grit, bonus,
  });
  return {
    k: 'check', hero: draft.hero, by: draft.by, trait, difficulty: beat.difficulty, ...(paw ? { paw } : {}), grit, bonus,
    dice: [...r.dice], kept: [r.kept[0]!, r.kept[1]!], total: r.total, band: r.band, gritGain: r.gritGain === 1 ? 1 : 0,
  };
}

/** The parts of a modifier, adding up to it even where the engine clamps. */
export function modifierParts(mark: Pick<CheckMark, 'trait' | 'difficulty' | 'grit' | 'bonus' | 'total' | 'kept'>): { trait: number; difficulty: number; grit: number; bonus: number; modifier: number; rest: number } {
  const modifier = mark.total - mark.kept[0] - mark.kept[1];
  const parts = { trait: mark.trait, difficulty: -mark.difficulty, grit: mark.grit, bonus: mark.bonus ?? 0 };
  return { ...parts, modifier, rest: modifier - parts.trait - parts.difficulty - parts.grit - parts.bonus };
}
