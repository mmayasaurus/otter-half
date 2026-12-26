import { describe, expect, it } from 'vitest';
import { A, B, SEED } from '../testkit';
import { alike, crossMark, currentToss, holderAfter, nextLead, nodsMissing, settleAlone, settleVotes, swayNow } from './vote';

const options = [{ id: 'x', way: 'a' as const, label: 'X' }, { id: 'x2', way: 'a' as const, label: 'X two' }, { id: 'y', way: 'b' as const, label: 'Y' }, { id: 'z', label: 'Z' }];
const settle = (one: string, two: string, holder: string | null, toss: 0 | 1 = 0, current = false) =>
  settleVotes({ pair: [A, B], picks: { [A]: one, [B]: two }, options, holder, toss, current });

describe('the Sway table', () => {
  it.each([
    ['nobody, alike', settle('x', 'x', null), { how: 'in-sync', plays: 'x' }, null, null],
    ['A, alike', settle('x', 'x', A), { how: 'in-sync', plays: 'x' }, A, A],
    ['A, split', settle('x', 'y', A), { how: 'sway', plays: 'x', swayTo: B }, A, B],
    ['B, split', settle('x', 'y', B), { how: 'sway', plays: 'y', swayTo: A }, B, A],
    ['nobody, split, current to A', settle('x', 'y', null, 0, true), { how: 'coin', plays: 'x', swayTo: B }, null, B],
    ['nobody, split, current to B', settle('x', 'y', null, 1, true), { how: 'coin', plays: 'y', swayTo: A }, null, A],
    ['anyone, A alone', settleAlone({ mine: 'x', partner: B, together: true }), { how: 'alone', plays: 'x', swayTo: B }, A, B],
    ['not together', settleAlone({ mine: 'x', partner: B, together: false }), { how: 'solo', plays: 'x' }, A, A],
    ['one Tender', settleAlone({ mine: 'x', partner: null, together: true }), { how: 'solo', plays: 'x' }, null, null],
  ])('%s', (_, result, expected, before, after) => {
    expect(result).toEqual(expected);
    expect(holderAfter(before, result!)).toBe(after);
  });

  it('waits for two answers, and for the two of them when nobody holds it', () => {
    expect(settle('x', 'y', null)).toBeNull();
    expect(settleVotes({ pair: [A, B], picks: { [A]: 'x' }, options, holder: A, toss: 0 })).toBeNull();
  });

  it('counts two reasons for the same way as one answer', () => {
    expect(alike('x', 'x2', options)).toBe(true);
    expect(alike('z', 'y', options)).toBe(false);
    expect(settle('x', 'x2', null, 1)).toEqual({ how: 'in-sync', plays: 'x2' });
  });

  it('never overrules the same partner at two splits running, in 10,000 sequences', () => {
    let seed = 99;
    const next = (n: number): number => (seed = (seed * 48271) % 2147483647) % n;
    const wrong: string[] = []; // a hundred thousand expects would take most of the time
    const must = (ok: boolean, what: string): void => { if (!ok) wrong.push(what); };
    for (let i = 0; i < 10_000; i++) {
      let holder: string | null = null;
      let last: string | null = null;
      for (let j = 0; j < 12; j++) {
        if (next(6) === 0) {
          const who = next(2) ? A : B;
          const other = who === A ? B : A;
          holder = holderAfter(holder, settleAlone({ mine: 'x', partner: other, together: true }));
          must(holder === other, `${i}.${j} the one who had no vote holds it`);
          last = null; // one vote is not a split, and it leaves the Sway with the one who had none
          continue;
        }
        const [one, two] = [options[next(4)]!.id, options[next(4)]!.id];
        const r = settle(one, two, holder, next(2) as 0 | 1, true)!;
        if (r.how !== 'in-sync') {
          const overruled = r.plays === one ? B : A;
          must(overruled !== last, `${i}.${j} twice running`);
          must(r.swayTo === overruled, `${i}.${j} the Sway goes to the overruled one`);
          last = overruled;
        }
        holder = holderAfter(holder, r);
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe('around the vote', () => {
  it('tosses the same on both phones, and afresh for a new round', () => {
    expect(currentToss(SEED, 'r', 0, 4)).toBe(currentToss(SEED, 'r', 0, 4));
    expect(new Set(Array.from({ length: 30 }, (_, i) => currentToss(SEED, 'r', i, 4))).size).toBe(2);
  });
  it('needs a nod from everybody in the run, and from nobody who left', () => {
    expect(nodsMissing([A, B], [A])).toEqual([B]);
    expect(nodsMissing([A], [A])).toEqual([]);
    expect(nodsMissing([A], undefined)).toEqual([A]);
  });
  it('alternates the lead', () => {
    expect(nextLead([A, B], undefined, B)).toBe(B);
    expect(nextLead([A, B], B, B)).toBe(A);
    expect(nextLead([A, B], 'somebody-else', A)).toBe(A);
    expect(nextLead([A], A, A)).toBe(A);
  });
  it('writes down both answers with their words', () => {
    expect(crossMark({ [A]: 'x', [B]: 'y' }, options, { how: 'coin', plays: 'x', swayTo: B }))
      .toEqual({ k: 'cross', picks: { [A]: 'x', [B]: 'y' }, plays: 'x', how: 'coin', labels: { x: 'X', y: 'Y' }, swayTo: B });
  });
  it('counts a Sway that is not handed over yet', () => {
    expect(swayNow(A, [])).toBe(A);
    expect(swayNow(A, [{ k: 'cross', swayTo: B }])).toBe(B);
    expect(swayNow(A, [{ k: 'cross', swayTo: B, swayDone: true }])).toBe(A);
    expect(swayNow(null, [], { swayTo: B })).toBe(B);
  });
});
