import { describe, expect, it } from 'vitest';
import {
  deriveMatch, overlapRank, overlapWinners, planAck, planLatch, planReset, planShareDone, planVote,
  type MatchCtx, type MatchSnapshot,
} from './match-logic';
import { FakeServer, mergePatch } from './testing/fake';
import type { BatchOp, Json } from '@/core/sdk';
import type { Vote } from './types';

const OPTIONS = ['w', 'x', 'y', 'z'];
const C = 'x.votes';

/** Two phones over one fake server; each sees shared docs and only its own private doc. */
function deck() {
  const server = new FakeServer();
  const snap = (me: string, partner: string): MatchSnapshot => {
    const docs = server.visibleTo(me);
    const get = (id: string) => docs.get(`${C}/${id}`)?.data;
    return { myYes: get(`d1.y.${me}`), theirYes: get(`d1.y.${partner}`), mine: get(`d1.n.${me}`), latch: get('d1.m') };
  };
  const phone = (me: string, partner: string) => {
    const ctx = (): MatchCtx => ({ coll: C, deckId: 'd1', me, now: server.now });
    const view = () => deriveMatch(snap(me, partner), OPTIONS);
    const latch = () => server.apply(planLatch(view(), ctx()), me);
    return {
      ctx, view,
      snap: () => snap(me, partner),
      vote(id: string, v: Vote | null) { server.now += 10; server.apply(planVote(snap(me, partner), OPTIONS, ctx(), id, v), me); latch(); },
      observe: latch,
      ack(ids?: string[]) { server.apply(planAck(view(), ctx(), ids), me); },
      reset() { server.apply(planReset(snap(me, partner), ctx()), me); },
    };
  };
  return { server, a: phone('a', 'b'), b: phone('b', 'a') };
}

describe('blind match', () => {
  it('a match needs a yes from both; noes and laters never leave the phone', () => {
    const { server, a, b } = deck();
    a.vote('x', 'yes');
    a.vote('y', 'no');
    a.vote('z', 'later');
    expect(a.view().myVotes).toEqual({ x: 'yes', y: 'no', z: 'later' });
    expect(a.view().matches).toEqual([]);
    // what B's phone can see of A: only the yes doc
    const visibleToB = [...server.visibleTo('b').keys()];
    expect(visibleToB).toContain(`${C}/d1.y.a`);
    expect(visibleToB).not.toContain(`${C}/d1.n.a`);
    b.vote('y', 'yes');
    expect(b.view().matches).toEqual([]);
    b.vote('x', 'yes');
    a.observe();
    expect(a.view().matches).toEqual(['x']);
    expect(b.view().matches).toEqual(['x']);
    expect(Object.keys(a.view().matchedAt)).toEqual(['x']);
  });

  it('a latched match survives a retracted yes, and matched options ignore further votes', () => {
    const { a, b } = deck();
    a.vote('x', 'yes');
    b.vote('x', 'yes');
    expect(planVote(a.snap(), OPTIONS, a.ctx(), 'x', null)).toEqual([]); // ignored once matched
    // even if a yes disappears from the data (a reset), the match stands
    a.reset();
    expect(a.view().myVotes).toEqual({});
    expect(a.view().matches).toEqual(['x']);
    expect(b.view().matches).toEqual(['x']);
    expect(a.view().queue).toEqual(['w', 'y', 'z']); // matched options do not come back into the queue
  });

  it('votes are exclusive: yes, no and later replace each other; unvote clears', () => {
    const { a } = deck();
    a.vote('x', 'no');
    a.vote('x', 'later');
    expect(a.view().myVotes).toEqual({ x: 'later' });
    a.vote('x', 'yes');
    expect(a.view().myVotes).toEqual({ x: 'yes' });
    expect(a.snap().mine).toMatchObject({ no: {}, later: {} });
    a.vote('x', null);
    expect(a.view().myVotes).toEqual({});
    expect(a.view().queue).toEqual(OPTIONS);
  });

  it('unknown ids are ignored', () => {
    const { a } = deck();
    expect(planVote(a.snap(), OPTIONS, a.ctx(), 'nope', 'yes')).toEqual([]);
    expect(planVote(a.snap(), OPTIONS, a.ctx(), 'has.dot', 'yes')).toEqual([]);
  });

  it('queue: undecided in deck order, then laters oldest first; a re-latered card goes to the back', () => {
    const { a } = deck();
    a.vote('x', 'later');
    a.vote('w', 'later');
    expect(a.view().queue).toEqual(['y', 'z', 'x', 'w']);
    a.vote('x', 'later'); // again → back of the line
    expect(a.view().queue).toEqual(['y', 'z', 'w', 'x']);
    expect(a.view().mineLeft).toBe(4);
    expect(a.view().done).toBe(false);
  });

  it('done: only when nothing is left, laters included, and never for an empty deck', () => {
    const { a } = deck();
    for (const id of ['w', 'x', 'y']) a.vote(id, 'no');
    a.vote('z', 'later');
    expect(a.view().done).toBe(false);
    a.vote('z', 'yes');
    expect(a.view().done).toBe(true);
    expect(deriveMatch({}, []).done).toBe(false);
    // the deck grows: not done any more
    expect(deriveMatch(a.snap(), [...OPTIONS, 'new1']).done).toBe(false);
  });

  it('newMatches are the latched ids I have not acknowledged, newest first', () => {
    const { a, b } = deck();
    a.vote('x', 'yes'); a.vote('y', 'yes');
    b.vote('x', 'yes'); b.vote('y', 'yes');
    a.observe();
    expect(a.view().matches).toEqual(['y', 'x']);
    expect(a.view().newMatches).toEqual(['y', 'x']);
    a.ack(['x']);
    expect(a.view().newMatches).toEqual(['y']);
    expect(b.view().newMatches).toEqual(['y', 'x']); // acks are private, per person
    a.ack();
    expect(a.view().newMatches).toEqual([]);
    expect(planAck(a.view(), a.ctx())).toEqual([]);
    a.reset();
    expect(a.view().newMatches).toEqual([]); // a reset keeps what I have already seen
  });

  it('matches include latched ids that left the deck; ties break by id', () => {
    const view = deriveMatch({ latch: { at: { gone: 5, b: 9, a: 9 } } }, OPTIONS);
    expect(view.matches).toEqual(['a', 'b', 'gone']);
  });

  it('two devices writing different votes merge instead of overwriting', () => {
    const { a } = deck();
    const ctx = a.ctx();
    // both devices plan against the same empty snapshot
    const ops1 = planVote({}, OPTIONS, ctx, 'x', 'yes');
    const ops2 = planVote({}, OPTIONS, { ...ctx, now: ctx.now + 1 }, 'y', 'yes');
    let yes: Json | undefined;
    for (const op of [...ops1, ...ops2] as BatchOp[]) if (op.op === 'merge' && op.id === 'd1.y.a') yes = mergePatch(yes, op.patch);
    expect((yes as { yes: Record<string, number> }).yes).toEqual({ x: ctx.now, y: ctx.now + 1 });
  });

  it('shareDone keeps doneAt in step and exposes only "finished"', () => {
    const { server, a, b } = deck();
    expect(planShareDone(a.snap(), a.view(), a.ctx())).toEqual([]);
    for (const id of OPTIONS) a.vote(id, 'no');
    const set = planShareDone(a.snap(), a.view(), a.ctx());
    expect(set).toHaveLength(1);
    server.apply(set, 'a');
    expect(planShareDone(a.snap(), a.view(), a.ctx())).toEqual([]);
    expect(b.view().partnerDone).toBe(true);
    expect(JSON.stringify(b.snap().theirYes)).not.toContain('"no"');
    a.vote('w', null); // unvote → not done → doneAt removed
    server.apply(planShareDone(a.snap(), a.view(), a.ctx()), 'a');
    expect(b.view().partnerDone).toBe(false);
  });
});

describe('option ids', () => {
  const empty: MatchSnapshot = { myYes: undefined, theirYes: undefined, mine: undefined, latch: undefined };
  it('an id the kit cannot store is refused by name instead of missing from the pile', () => {
    expect(() => deriveMatch(empty, ['kayak', 'mac.cheese'])).toThrow(/mac\.cheese/);
  });
  it('words that every object knows are ordinary options', () => {
    const odd = ['constructor', 'toString', 'valueOf'];
    expect(deriveMatch(empty, odd)).toMatchObject({ queue: odd, matches: [] });
  });
});

describe('overlapRank / overlapWinners', () => {
  const ids = (a: string[], b: string[]) => overlapRank(a, b).map((e) => e.id);

  it('worked example 1: X and Y tie', () => {
    const ranked = overlapRank(['X', 'Y', 'Z'], ['Y', 'X', 'Z']);
    expect(ranked).toEqual([
      { id: 'X', score: 5, mutual: true, a: 1, b: 2 },
      { id: 'Y', score: 5, mutual: true, a: 2, b: 1 },
      { id: 'Z', score: 2, mutual: true, a: 3, b: 3 },
    ]);
    expect(overlapWinners(ranked)).toEqual(['X', 'Y']);
  });
  it('worked example 2: the balanced choice wins a full score tie', () => {
    const ranked = overlapRank(['X', 'Y', 'Z'], ['Z', 'Y', 'X']);
    expect(ranked.map((e) => e.score)).toEqual([4, 4, 4]);
    expect(ranked.map((e) => e.id)).toEqual(['Y', 'X', 'Z']);
    expect(overlapWinners(ranked)).toEqual(['Y']);
  });
  it('worked example 3: the only mutual choice wins; the others follow at 3', () => {
    const ranked = overlapRank(['X', 'Y'], ['Q', 'Y']);
    expect(ranked).toEqual([
      { id: 'Y', score: 4, mutual: true, a: 2, b: 2 },
      { id: 'Q', score: 3, mutual: false, a: null, b: 1 },
      { id: 'X', score: 3, mutual: false, a: 1, b: null },
    ]);
    expect(overlapWinners(ranked)).toEqual(['Y']);
  });
  it('mutual beats a higher-scoring one-sided favourite', () => {
    // n = 5. P: a's first (5 points, not mutual). M: a's last and b's last → 1 + 2 = 3 points, mutual.
    const ranked = overlapRank(['P', 'Q', 'R', 'S', 'M'], ['T', 'M']);
    expect(ranked[0]).toMatchObject({ id: 'M', mutual: true });
    expect(overlapWinners(ranked)).toEqual(['M']);
  });
  it('full ties return every tied id', () => {
    expect(overlapWinners(overlapRank(['A', 'B'], ['B', 'A']))).toEqual(['A', 'B']);
    expect(overlapWinners(overlapRank(['A'], ['B']))).toEqual(['A', 'B']); // nothing mutual: both tie
  });
  it('partial lists of different lengths', () => {
    const ranked = overlapRank(['A', 'B', 'C', 'D'], ['C']);
    expect(ranked[0]).toEqual({ id: 'C', score: 6, mutual: true, a: 3, b: 1 });
    expect(ids(['A', 'B', 'C', 'D'], ['C']).slice(1)).toEqual(['A', 'B', 'D']);
  });
  it('repeats inside a list keep the first position', () => {
    expect(overlapRank(['A', 'B', 'A', 'B'], ['B', 'B', 'A'])).toEqual(overlapRank(['A', 'B'], ['B', 'A']));
  });
  it('is symmetric apart from the swapped rank fields', () => {
    const cases: [string[], string[]][] = [
      [['X', 'Y', 'Z'], ['Y', 'X', 'Z']], [['X', 'Y'], ['Q', 'Y']], [['A', 'B', 'C', 'D'], ['C']], [[], ['A', 'B']],
      [['k', 'a', 'z', 'm'], ['m', 'q', 'a']],
    ];
    for (const [a, b] of cases) {
      const ab = overlapRank(a, b);
      const ba = overlapRank(b, a).map((e) => ({ ...e, a: e.b, b: e.a }));
      expect(ba).toEqual(ab);
      expect(overlapWinners(overlapRank(b, a))).toEqual(overlapWinners(ab));
    }
  });
  it('empty input', () => {
    expect(overlapRank([], [])).toEqual([]);
    expect(overlapWinners([])).toEqual([]);
    expect(overlapRank(['A'], [])).toEqual([{ id: 'A', score: 1, mutual: false, a: 1, b: null }]);
  });
});
