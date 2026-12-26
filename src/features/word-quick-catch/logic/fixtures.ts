// Shared by the unit tests: two partners, and rounds in any state.
import type { Appeal, Mark, MemberId, RoundFacts, RoundNo, Side, Verdicts } from '../types';

export const SAM = 'sam';
export const ROBIN = 'robin';
export const PAIR = [SAM, ROBIN] as const;

export const side = (net: readonly string[] | null, over: Partial<Side> = {}): Side =>
  ({ played: net !== null, net, verdicts: {}, judged: false, ...over });

export interface Extra {
  n?: RoundNo;
  letter?: string;
  marks?: Record<number, Mark>;
}
export const round = (sam: Side, robin: Side, { n = 1, letter = 'b', marks = {} }: Extra = {}): RoundFacts =>
  ({ n, letter, sides: { [SAM]: sam, [ROBIN]: robin }, marks });

export const mark = (state: Mark['state'], by: MemberId = SAM, undoneBy?: MemberId): Mark =>
  ({ state, by, at: 1, ...(undoneBy ? { undoneBy, undoneAt: 2 } : {}) });
export const appeal = (cat: number): Appeal => ({ cat, at: 1 });
export const really = (...cats: number[]): Verdicts => Object.fromEntries(cats.map((c) => [String(c), 'really' as const]));

/** The worked example of spec 4.10. */
export const SAM_NET = ['Butter', 'Bobbing Betty', 'Boiling kettle', 'Bounce', 'Biscuit crumbs', 'Chief Biscuit Officer'];
export const ROBIN_NET = ['butter', 'Bathtub', '', 'Bouncing', 'Bus pass', 'Bubble inspector'];
export const example = (samAppeal?: Appeal): RoundFacts => round(
  side(SAM_NET, { judged: true, ...(samAppeal ? { appeal: samAppeal } : {}) }),
  side(ROBIN_NET, { judged: true, verdicts: really(4) }),
);
