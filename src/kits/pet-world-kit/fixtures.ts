// Sample crews and contexts for this kit's tests and demo page. Not exported from index.ts.
import type { CrewMember, FillEnv, PronounSet, StoryContext, StoryOtter } from './types';

export const SHE: PronounSet = { subject: 'she', object: 'her', possessive: 'her' };
export const HE: PronounSet = { subject: 'he', object: 'him', possessive: 'his' };
export const THEY: PronounSet = { subject: 'they', object: 'them', possessive: 'their' };
export const CUSTOM: PronounSet = { subject: 'xe', object: 'xem', possessive: 'xyr' };

export const otter = (memberId: string, name: string, pronouns: PronounSet): StoryOtter => ({ memberId, name, pronouns });
export const MAPLE = otter('m_a', 'Maple', SHE);
export const FINN = otter('m_b', 'Finn', HE);

export const aboard = (o: StoryOtter, as: CrewMember['aboard'] = 'paddling', packed?: string): CrewMember =>
  (packed ? { ...o, aboard: as, packed } : { ...o, aboard: as });

export type ShapeName = 'solo she' | 'solo they' | 'solo custom' | 'solo, name only' | 'solo, one at home' | 'two paddlers' | 'paddler and rider';
export const SHAPES: Record<ShapeName, Pick<FillEnv, 'crew' | 'home'>> = {
  'solo she': { crew: [aboard(MAPLE)] },
  'solo they': { crew: [aboard(otter('m_a', 'Wren', THEY))] },
  'solo custom': { crew: [aboard(otter('m_a', 'Juniper', CUSTOM))] },
  'solo, name only': { crew: [aboard(otter('m_a', 'Sorrel', { ...THEY, nameOnly: true }))] },
  'solo, one at home': { crew: [aboard(MAPLE)], home: FINN },
  'two paddlers': { crew: [aboard(MAPLE), aboard(FINN)] },
  'paddler and rider': { crew: [aboard(FINN, 'riding-along'), aboard(MAPLE)] },
};

export function context(over: Partial<StoryContext> = {}): StoryContext {
  return {
    seed: 'voyage-1', destinationId: 'tall-green', length: 'drift', crew: [aboard(MAPLE), aboard(FINN)],
    season: 'welling', tide: 'mid', timeOfDay: 'day', seen: [], ...over,
  };
}
