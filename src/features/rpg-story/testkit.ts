// Helpers for this module's own tests. Nothing in the app imports it.
import { pickBanter } from '@/kits/rpg-content';
import type { ContentIndex, SceneDef } from '@/kits/rpg-engine';
import { readScript, tieupChapter } from './script';
import type { SBeatOf, Script } from './script';
import { FRAY } from './types';
import type { Cast, CastHero, CheckBand, Id, Mark, PageDoc } from './types';
import { finishStep, freshPull, takeEnd } from './rules/pull';
import { resolvePull } from './script';
import type { Gate, WalkContext } from './rules/walk';

export const A = 'm-a';
export const B = 'm-b';
export const SEED = 'c-seeded';

export const castHero = (id: string, name: string, over: Partial<CastHero> = {}): CastHero => ({
  id, name, calling: 'breakwater', origin: 'saltmarsh', temperaments: ['hopeful', 'cautious'],
  traits: { brawn: 1, finesse: 2, wits: 2, heart: 1 }, plus: { brawn: [0, 0], finesse: [0, 0], wits: [0, 0], heart: [0, 0] }, ...over,
});
export const CAST: Cast = [castHero(A, 'Moss'), castHero(B, 'Pim', { calling: 'lightkeeper', traits: { brawn: 1, finesse: 1, wits: 3, heart: 2 } })];
export const SOLO: Cast = [CAST[0], castHero(FRAY, 'Fray', { traits: { brawn: 1, finesse: 1, wits: 1, heart: 1 } })];

export const page = (over: Partial<PageDoc> = {}): PageDoc => ({
  v: 1, runId: 'run-1', sceneId: 's', title: 'A scene', regionId: 'pebble-harbor', chapterId: 'ch0', at: 1000, openedBy: A, facts: {}, cast: CAST,
  marks: [], took: [], ...over,
});
export const scene = (sections: Record<string, unknown[]>, over: Record<string, unknown> = {}): SceneDef => ({
  id: 's', title: 'A scene', regionId: 'pebble-harbor', kind: 'scene',
  sections: Object.entries(sections).map(([id, beats]) => ({ id, beats })), ...over,
}) as unknown as SceneDef;
export const NONE = { get: () => undefined, all: () => [] };
export const script = (sections: Record<string, unknown[]>, over?: Record<string, unknown>): Script => readScript(scene(sections, over), NONE);
export const QUIET: WalkContext = { banter: () => [] };

export const contextOf = (index: ContentIndex, p: PageDoc): WalkContext => ({
  banter: (setId, key) => pickBanter(index, setId, p.cast[0].temperaments, p.cast[1].temperaments, SEED, key),
});
export function scriptOf(index: ContentIndex, sceneId: Id): Script {
  const def = index.scene(sceneId);
  const fest = tieupChapter(index, sceneId)?.festivalSceneId;
  return readScript(def, index, fest && fest !== sceneId ? index.scene(fest) : undefined);
}

/** Every way past a gate. */
export function answers(gate: Gate, index: ContentIndex, p: PageDoc): Partial<PageDoc>[] {
  const at = { beat: gate.beat.id, visit: gate.visit, at: 1 };
  const add = (m: Mark): Partial<PageDoc> => ({ marks: [...p.marks, m] });
  if (gate.k === 'choice') return (gate.beat as SBeatOf<'choice'>).options.map((o) => add({ ...at, k: 'choice', pick: o.id, label: o.label, by: A }));
  if (gate.k === 'crossroads') {
    return (gate.beat as SBeatOf<'crossroads'>).options.map((o) => add({ ...at, k: 'cross', picks: { [A]: o.id, [B]: o.id }, labels: { [o.id]: o.label }, plays: o.id, how: 'in-sync' }));
  }
  if (gate.k === 'check') {
    return (['setback', 'mixed', 'clean', 'flourish'] satisfies CheckBand[]).map((band) => add({
      ...at, k: 'check', hero: A, by: A, trait: 1, difficulty: 1, grit: 0, bonus: 0, dice: [3, 4], kept: [4, 3], total: 7, band, gritGain: band === 'setback' ? 1 : 0,
    }));
  }
  const model = resolvePull(index, (gate.beat as SBeatOf<'pull'>).pullId);
  let pull = freshPull(gate.beat.id, model, CAST);
  pull = takeEnd(pull, 0, A) ?? pull;
  pull = takeEnd(pull, 1, B) ?? pull;
  for (let i = 0; i < model.steps.length; i++) {
    pull = finishStep(pull, 0, { me: A, step: i, picks: [], total: model.steps.length, at: 1 })!;
    pull = finishStep(pull, 1, { me: B, step: i, picks: [], total: model.steps.length, at: 1 })!;
  }
  return [{ pull }];
}
