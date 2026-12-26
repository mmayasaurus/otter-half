import type { Id, Rarity } from '@/kits/rpg-engine';
import { DEFAULT_BANDS } from '../define';

export const tuning = {
  gear: {
    rarityBase: [2, 3, 5, 7] as [number, number, number, number], ilvlDiv: 10, plusStep: 1,
    rarityWeights: [62, 28, 10, 0] as [number, number, number, number],
    traitChancePct: [0, 35, 100, 100] as [number, number, number, number],
    pityRare: 9,                     // the engine counts items under Rare in a row; at 9 the next one, the 10th, is Rare
    callingLean: 3, staleAfter: 8,
  },
  upgradeRarityMult: [1, 1, 2, 3] as [number, number, number, number],
  breakDown: {
    0: { 'spare-line': 2 },
    1: { 'spare-line': 3, 'tumbled-glass': 1 },
    2: { 'spare-line': 4, 'tumbled-glass': 2, 'weathered-plank': 1 },
    3: {},
  } as Record<Rarity, Record<Id, number>>,
  /** Shell prices a trader asks. Small, medium and large items; materials one at a time. */
  trader: {
    itemShells: [12, 25, 50] as [number, number, number],
    materialShells: {
      'spare-line': 3, 'tumbled-glass': 5, 'weathered-plank': 8, 'ember-salt': 20,
      'true-word': 10, 'fair-weather-token': 10, 'sturdy-patch': 10, 'now-stamp': 10,
      'pv-crackers': 10, 'pv-toffee': 10, 'pv-calm-tea': 10, 'pv-fizz': 10, 'pv-second-wind': 10,
    } as Record<Id, number>,
  },
  defaultBands: DEFAULT_BANDS,
  /** The lowest encounter level each tier belongs in. */
  tierMinLevel: [1, 3, 6, 9] as [number, number, number, number],
};
