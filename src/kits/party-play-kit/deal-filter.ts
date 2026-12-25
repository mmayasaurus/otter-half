// The one type Play Kit takes from Deck Kit. Until `@/kits/party-deck-kit` exists in the tree this file
// carries a structural mirror of its `DealFilter` (party-deck-kit spec 3.1 and 3.3), so that everything
// built on Play Kit compiles. The two are assignable in both directions; see README "Deviations".
type Depth = 1 | 2 | 3 | 4;
type Mood = 'playful' | 'silly' | 'cozy' | 'nostalgic' | 'dreamy' | 'romantic'
  | 'reflective' | 'grateful' | 'competitive' | 'adventurous';
type Need = 'shared-history' | 'cohabiting' | 'voice' | 'drawing' | 'movement' | 'camera' | 'props' | 'both-online';

export interface DealFilter {
  depth?: [Depth, Depth];
  moods?: Mood[];
  minutesMax?: 1 | 3 | 10;
  categories?: string[];
  packs?: string[];
  include?: { custom?: boolean; ours?: boolean; wildcards?: boolean; saved?: boolean };
  have?: Need[];
}
