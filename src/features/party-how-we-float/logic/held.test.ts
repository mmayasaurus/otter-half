import { describe, expect, it } from 'vitest';
import { place } from './held';
import type { Given, Op } from './held';
import { toss } from './fixtures';

/** A tiny Play Kit: a draft that commits by itself the moment every step is in it. */
function desk(count: number) {
  const draft = new Map<number, Given>();
  let held: Given | null = null;
  let commits = 0;
  const log: string[] = [];
  const run = (op: Op): void => {
    log.push(`${op.do} ${op.step}`);
    if (op.do === 'unseal') { draft.delete(op.step); return; }
    if (draft.has(op.step)) return; // a second seal alone is ignored
    draft.set(op.step, op);
    if (draft.size === count) commits++;
  };
  return {
    draft, log,
    give(step: number, side: 'a' | 'b' = 'a') { const r = place(count, new Set(draft.keys()), held, { step, answer: toss(side) }); r.ops.forEach(run); held = r.held; },
    unseal(step: number) { draft.delete(step); held = null; },
    reload() { held = null; },
    sealIt() { if (held) run({ do: 'seal', ...held }); held = null; },
    get held() { return held; }, get commits() { return commits; },
    side: (step: number) => { const g = held?.step === step ? held : draft.get(step); return g?.answer?.k === 'toss' ? g.answer.opt : null; },
  };
}

describe('the held answer', () => {
  it('first pass: the last answer stays here until Seal it', () => {
    const d = desk(3);
    [0, 1, 2].forEach((s) => d.give(s));
    expect([d.draft.size, d.held?.step, d.commits]).toEqual([2, 2, 0]);
    d.sealIt();
    expect([d.draft.size, d.commits]).toEqual([3, 1]);
  });
  it('going back before the end changes the draft in place', () => {
    const d = desk(3);
    d.give(0); d.give(1); d.give(0, 'b');
    expect(d.log.slice(-2)).toEqual(['unseal 0', 'seal 0']);
    expect([d.side(0), d.held, d.commits]).toEqual(['b', null, 0]);
  });
  it('editing two rows in turn never commits', () => {
    const d = desk(4);
    [0, 1, 2, 3].forEach((s) => d.give(s));
    d.give(1, 'b');
    expect(d.log.slice(-2)).toEqual(['unseal 1', 'seal 3']);
    expect(d.held?.step).toBe(1);
    d.give(2, 'b');
    expect(d.log.slice(-2)).toEqual(['unseal 2', 'seal 1']);
    expect([d.held?.step, d.commits, d.side(1), d.side(2), d.side(3)]).toEqual([2, 0, 'b', 'b', 'a']);
    d.sealIt();
    expect(d.commits).toBe(1);
  });
  it('editing the held row touches nothing but memory', () => {
    const d = desk(2);
    d.give(0); d.give(1);
    const before = d.log.length;
    d.give(1, 'b');
    expect([d.log.length, d.side(1), d.commits]).toEqual([before, 'b', 0]);
  });
  it('after sealing: the reopened step is the held one, by the same rule', () => {
    const d = desk(3);
    [0, 1, 2].forEach((s) => d.give(s));
    d.sealIt();
    d.unseal(1);
    d.give(1, 'b');
    expect([d.held?.step, d.commits]).toEqual([1, 1]);
    d.give(0, 'b');
    expect([d.held?.step, d.commits, d.side(1)]).toEqual([0, 1, 'b']);
    d.sealIt();
    expect(d.commits).toBe(2);
  });
  it('a reload on the review list loses exactly the held answer', () => {
    const d = desk(3);
    [0, 1, 2].forEach((s) => d.give(s));
    d.reload();
    expect([...d.draft.keys()]).toEqual([0, 1]);
    d.give(2, 'b');
    expect([d.held?.step, d.commits]).toEqual([2, 0]);
  });
  it('works for a quiz of one or two steps', () => {
    const d = desk(1);
    d.give(0);
    expect([d.held?.step, d.commits]).toEqual([0, 0]);
  });
});
