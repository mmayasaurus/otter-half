// What the pretend economy pays, for tests and the demo (the real numbers live in meta-economy's config).
export const STARTER_SHELLS = 150;
export const PAYS: Record<string, { scope: 'member' | 'raft'; shells: number; pearls: number; bondXp: number }> = {
  'milestone.pairing': { scope: 'raft', shells: 0, pearls: 5, bondXp: 40 },
  'milestone.otter-made': { scope: 'member', shells: 0, pearls: 0, bondXp: 20 },
  'milestone.first-touch': { scope: 'raft', shells: 0, pearls: 0, bondXp: 20 },
  'milestone.raft-built': { scope: 'member', shells: 50, pearls: 0, bondXp: 30 },
  'ritual.question': { scope: 'member', shells: 10, pearls: 0, bondXp: 5 },
};
export const PAIR_PAYS = { pearls: 1, bondXp: 10 };
export const XP_PER_LEVEL = 80;
