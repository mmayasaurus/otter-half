// The compact row format of the fact files. Where each fact was checked is in sources.ts, which is never shipped.
import type { Topic } from '@/kits/party-deck-kit';
import type { Difficulty, FactCard, FactCategory, FactKind, FactStyle } from '../logic/types';

export interface FactExtra {
  /** Default 'lower'. */
  style?: FactStyle;
  /** Default 'word'. */
  kind?: FactKind;
  alts?: string[];
  topics?: Topic[];
  /** Could move over the years: look at it again now and then. */
  slow?: true;
}
/** number, difficulty, stem, answer, three decoys, payoff */
export type FactRowData = [n: number, d: Difficulty, text: string, answer: string, decoys: [string, string, string], payoff: string, extra?: FactExtra];

export const factId = (n: number): string => `fsh-${String(n).padStart(4, '0')}`;

export function toFacts(category: FactCategory, rows: readonly FactRowData[], topics?: Topic[]): FactCard[] {
  return rows.map(([n, difficulty, text, answer, decoys, payoff, x = {}]) => {
    const tags = x.topics ?? topics;
    return {
      id: factId(n), category, depth: 1, heat: 0, minutes: 1, mood: ['playful'], ...(tags ? { topics: tags } : {}),
      text, answer, ...(x.alts ? { alts: x.alts } : {}), decoys, payoff, style: x.style ?? 'lower', kind: x.kind ?? 'word',
      difficulty, stability: x.slow ? 'slow' : 'timeless',
    };
  });
}
