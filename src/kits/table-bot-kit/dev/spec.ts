// Two specs for the real-worker check: one whose caps bind (same move everywhere), one that uses its whole box.
import { alphaBeta, fixtures, tuneLevels } from '../index';
import type { BotSpec } from '../index';

type Walk = Parameters<typeof fixtures.endless.toMove>[0];
type Step = ReturnType<typeof fixtures.endless.legalMoves>[number];

const strategy = alphaBeta<Walk, Step>({ evaluate: (s, seat) => ((s.path % 401) - 200) * (seat === 0 ? 1 : -1) });

export const spec: BotSpec<Walk, Step> = {
  game: fixtures.endless,
  strategy,
  levels: tuneLevels({ ripple: { depth: 3, timeBoxMs: 1500 }, swell: { depth: 40 }, surge: { depth: 40, timeBoxMs: 1500 } }),
  hint: { level: 'ripple' },
};
