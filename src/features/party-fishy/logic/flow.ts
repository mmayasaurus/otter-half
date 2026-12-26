// What /s/:id shows next, and which row a round gets in the lobby (spec 4.5, 4.11). Pure.
// Fact f owns two sealed steps: the fake W(f) = f and the pick P(f) = n + f.

export interface FactsFlowInput {
  n: number;
  flow: 'batch' | 'fact';
  /** Step indexes. `watched` also holds picks with nothing to show: a fact somebody skipped has no reveal. */
  mine: readonly number[];
  theirs: readonly number[];
  watched: readonly number[];
  /** I chose to write ahead while my partner catches up; reset after each of my seals. */
  keepGoing: boolean;
  /** I have been to the end of this round. */
  finished: boolean;
  /** The round has ended for both (a finish or "Wrap up here"): what is left are the reveals I have not seen. */
  ended?: boolean;
  /** Facts that rest since the deal: nobody sees them, nobody waits for them. */
  resting?: readonly number[];
}

export type FactsView =
  | { kind: 'write'; f: number } | { kind: 'pick'; f: number } | { kind: 'reveal'; f: number }
  | { kind: 'waiting'; f?: number; canContinue: boolean; on: 'fakes' | 'picks' }
  | { kind: 'summary' };

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

function marks(i: FactsFlowInput) {
  const mine = new Set(i.mine);
  const theirs = new Set(i.theirs);
  const watched = new Set(i.watched);
  const pick = (f: number): number => i.n + f;
  return {
    canWrite: (f: number): boolean => !i.ended && !mine.has(f),
    canPick: (f: number): boolean => !i.ended && mine.has(f) && theirs.has(f) && !mine.has(pick(f)),
    canReveal: (f: number): boolean => mine.has(pick(f)) && theirs.has(pick(f)) && !watched.has(pick(f)),
    closed: (f: number): boolean => mine.has(pick(f)) && theirs.has(pick(f)) && watched.has(pick(f)),
    fakeOut: (f: number): boolean => !theirs.has(f),
  };
}

type Action = Extract<FactsView, { kind: 'write' | 'pick' | 'reveal' }>;

function firstAction(m: ReturnType<typeof marks>, facts: readonly number[]): Action | undefined {
  const w = facts.find(m.canWrite);
  if (w !== undefined) return { kind: 'write', f: w };
  const p = facts.find(m.canPick);
  if (p !== undefined) return { kind: 'pick', f: p };
  const r = facts.find(m.canReveal);
  return r === undefined ? undefined : { kind: 'reveal', f: r };
}

export function nextFactsView(i: FactsFlowInput): FactsView {
  if (i.finished) return { kind: 'summary' };
  const m = marks(i);
  const facts = range(i.n).filter((f) => !i.resting?.includes(f));
  if (i.ended) return firstAction(m, facts) ?? { kind: 'summary' };
  if (i.flow === 'batch') {
    const action = firstAction(m, facts);
    if (action) return action;
    if (facts.every(m.closed)) return { kind: 'summary' };
    return { kind: 'waiting', canContinue: false, on: facts.some(m.fakeOut) ? 'fakes' : 'picks' };
  }
  const g = facts.find((f) => !m.closed(f));
  if (g === undefined) return { kind: 'summary' };
  const here = firstAction(m, [g]);
  if (here) return here;
  const ahead = firstAction(m, facts.filter((f) => f > g));
  if (i.keepGoing && ahead) return ahead;
  return { kind: 'waiting', f: g, canContinue: ahead !== undefined, on: m.fakeOut(g) ? 'fakes' : 'picks' };
}

export function sameView(a: FactsView, b: FactsView): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'summary' || b.kind === 'summary') return true;
  if (a.f !== b.f) return false;
  return a.kind !== 'waiting' || b.kind !== 'waiting' || (a.canContinue === b.canContinue && a.on === b.on);
}

export type FactsBucket = 'done' | 'reveal' | 'lineup' | 'write' | 'resume' | 'floating';

/** The row of a round in the lobby. It always names what opening the round leads to. */
export function factsBucket(i: Omit<FactsFlowInput, 'keepGoing'> & { archived?: boolean }): FactsBucket {
  if (i.finished || i.archived) return 'done';
  const view = nextFactsView({ ...i, keepGoing: true });
  if (view.kind === 'reveal' || view.kind === 'summary') return 'reveal';
  if (view.kind === 'pick') return 'lineup';
  if (view.kind === 'write') return i.theirs.length > 0 ? 'write' : 'resume';
  return 'floating';
}

/** How many facts wait for me at that stage, for "3 line-ups ready". */
export function countFor(kind: 'write' | 'pick', i: Omit<FactsFlowInput, 'keepGoing'>): number {
  const m = marks({ ...i, keepGoing: false });
  return range(i.n).filter((f) => !i.resting?.includes(f)).filter(kind === 'write' ? m.canWrite : m.canPick).length;
}
