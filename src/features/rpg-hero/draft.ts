// The rules of a half-made Tender. Pure: content, ids and time come in as arguments.
import { lookFromIdentity, normalizeLook, randomLook } from '@/kits/rpg-art';
import { hash32, shuffled, stream, TRAITS } from '@/kits/rpg-engine';
import type { CallingId, ContentIndex, HeroLook, Id, TraitId } from '@/kits/rpg-engine';
import { cleanName } from '@/kits/rpg-ui';
import { NAMES } from './content/names';
import { callingOf, leanOf, NAME_MAX, originOf } from './core';
import { suggestTraits, type Traits } from './growth';

export type Step = 'look' | 'name' | 'origin' | 'temperaments' | 'calling' | 'traits' | 'sign';
export const STEPS: readonly Step[] = ['look', 'name', 'origin', 'temperaments', 'calling', 'traits', 'sign'];
export const DRAFTS = 'rpg-hero.drafts';

export interface HeroDraft {
  v: 1; seed: string; shuffles: number; step: Step; look: HeroLook; name: string; origin?: Id;
  /** Second Career only. */
  lean?: TraitId;
  /** 0 to 2, the first is the main one. */
  temperaments: Id[];
  calling?: CallingId; traits?: Traits; traitsTouched: boolean; trimKept: boolean; peek: boolean; updatedAt: number;
}

export function newDraft(me: { id: string; color: string }, unique: string, at: number): HeroDraft {
  const seed = `hero|${me.id}|${unique}`;
  return {
    v: 1, seed, shuffles: 0, step: 'look', look: lookFromIdentity(me, seed), name: '', temperaments: [], traitsTouched: false,
    trimKept: false, peek: true, updatedAt: at,
  };
}

/** A stored draft made safe to draw, or undefined when it is not one. */
export function readDraft(raw: unknown): HeroDraft | undefined {
  const d = raw as Partial<HeroDraft> | null | undefined;
  if (!d || d.v !== 1 || typeof d.seed !== 'string') return undefined;
  return {
    ...(d as HeroDraft), look: normalizeLook(d.look), name: typeof d.name === 'string' ? d.name : '',
    temperaments: Array.isArray(d.temperaments) ? d.temperaments.slice(0, 2) : [], step: STEPS.includes(d.step as Step) ? d.step! : 'look',
    shuffles: Number.isInteger(d.shuffles) ? d.shuffles! : 0, peek: d.peek !== false,
  };
}

/** 2, 1, 1, 0 in any order. */
export const isCreationArray = (t: Traits | undefined): t is Traits =>
  t !== undefined && TRAITS.map((k) => t[k]).sort((a, b) => b - a).join() === '2,1,1,0';

export function isComplete(step: Step, d: HeroDraft): boolean {
  switch (step) {
    case 'look': return true;
    case 'name': return cleanName(d.name, NAME_MAX) !== '';
    case 'origin': return d.origin !== undefined;
    case 'temperaments': return d.temperaments.length === 2 && d.temperaments[0] !== d.temperaments[1];
    case 'calling': return d.calling !== undefined;
    case 'traits': return isCreationArray(d.traits);
    default: return false;
  }
}
/** The earliest step that still wants something, or `sign`. */
export const firstIncomplete = (d: HeroDraft): Step => STEPS.find((s) => !isComplete(s, d)) ?? 'sign';

export const shuffleLook = (d: HeroDraft): Pick<HeroDraft, 'look' | 'shuffles'> =>
  ({ look: randomLook(`${d.seed}|${d.shuffles + 1}`), shuffles: d.shuffles + 1 });

/** Tapping a third word drops the older of the two; tapping a chosen one puts it down. */
export function toggleTemperament(now: readonly Id[], id: Id): Id[] {
  if (now.includes(id)) return now.filter((x) => x !== id);
  return [...now, id].slice(-2);
}

/** Fills the Trait suggestion in again after the Origin or Calling changed, unless the player has had a hand in it. */
export function withSuggestion(d: HeroDraft, c: ContentIndex): HeroDraft {
  if (d.traitsTouched) return d;
  const calling = callingOf(c, d.calling);
  if (!calling) return d;
  return { ...d, traits: suggestTraits(calling.keyTrait, calling.secondTrait, leanOf(originOf(c, d.origin), d.lean)) };
}

export function swapTraits(t: Traits, a: TraitId, b: TraitId): Traits {
  return { ...t, [a]: t[b], [b]: t[a] };
}

/** Three names at a time from the list, in this draft's own order. */
export function nameSuggestions(seed: string, page: number): string[] {
  const list = shuffled(stream(seed, 'names'), NAMES);
  const at = ((page * 3) % list.length + list.length) % list.length;
  return [0, 1, 2].map((i) => list[(at + i) % list.length]!);
}

/** Which of a Trait's three example checks this draft shows. */
export const checkIndex = (seed: string, t: TraitId): 0 | 1 | 2 => (hash32(`${seed}|check|${t}`) % 3) as 0 | 1 | 2;
