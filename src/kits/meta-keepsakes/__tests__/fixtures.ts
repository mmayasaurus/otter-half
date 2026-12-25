import type { KeystoneDef, SetDef } from '../types';

export const keystone = (over: Partial<KeystoneDef> = {}): KeystoneDef => ({
  id: 'word-dive.deep-divers', moduleId: 'word-dive', title: 'Deep Divers', icon: '🤿',
  blurb: 'Dives the two of you have finished, in any order.', scope: 'raft',
  source: { stat: 'word-dive.plays' }, tiers: [5, 30, 100], pace: 3, ...over,
});

export const mirror = (over: Partial<KeystoneDef> = {}): KeystoneDef =>
  keystone({
    id: 'word-dive.echo', title: 'Echo', blurb: 'One of you calls, the other answers.',
    source: { mirror: ['word-dive.called', 'word-dive.answered'] }, tiers: [1, 3, 2], roles: ['calls', 'answers'], ...over,
  });

export const wholeSet = (n = 8, over: Partial<SetDef> = {}): SetDef => {
  const id = over.id ?? 'pet-voyage.beach';
  return {
    id, moduleId: id.split('.')[0]!, title: 'Beach Finds',
    items: Array.from({ length: n }, (_, i) => ({ id: `${id}.i${i}`, name: `Pebble ${i}`, icon: '🪨' })), ...over,
  };
};

export const halfSet = (pairs = 4, over: Partial<SetDef> = {}): SetDef => {
  const id = over.id ?? 'pet-voyage.kelp-forest';
  return {
    id, moduleId: id.split('.')[0]!, title: 'Kelp Forest Twins',
    items: Array.from({ length: pairs }, (_, i) => (['left', 'right'] as const).map((half) => ({
      id: `${id}.p${i}-${half[0]}`, name: `Clam ${i}`, icon: '🐚', half, pair: `p${i}`,
    }))).flat(),
    ...over,
  };
};
