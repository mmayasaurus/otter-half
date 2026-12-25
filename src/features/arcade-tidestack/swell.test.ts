import { describe, expect, it } from 'vitest';
import { queuedRows, armedRows, resolveSwells, swellOut, type SwellEntry } from './swell';

const armed = (rows: number): SwellEntry => ({ rows, armed: true });
const fresh = (rows: number): SwellEntry => ({ rows, armed: false });

describe('swells', () => {
  it('sends 0, 1, 2 and 3 rows, plus one for a chain and two for a clean raft', () => {
    expect([0, 1, 2, 3, 4].map((k) => swellOut(k, 1, false))).toEqual([0, 0, 1, 2, 3]);
    expect(swellOut(1, 2, false)).toBe(1);
    expect(swellOut(4, 3, true)).toBe(6);
  });

  it('worked example 1: a three-row clear cancels two armed rows', () => {
    const q = [armed(2)];
    expect(resolveSwells(q, swellOut(3, 1, false), 0, 2)).toEqual({ cancelled: 2, sent: 0, landed: 0, rises: 0, carry: 0 });
    expect(q).toEqual([]);
  });

  it('worked example 2: cancels the oldest first and arms what is left', () => {
    const q = [armed(1), fresh(2)];
    expect(resolveSwells(q, swellOut(2, 2, false), 0, 2)).toMatchObject({ cancelled: 2, sent: 0, landed: 0, rises: 0 });
    expect(q).toEqual([armed(1)]);
  });

  it('worked example 3: calm lands half and carries the half row', () => {
    const q = [armed(3)];
    const first = resolveSwells(q, 0, 0, 1);
    expect(first).toMatchObject({ landed: 3, rises: 1, carry: 1 });
    q.push(armed(1));
    expect(resolveSwells(q, 0, first.carry, 1)).toMatchObject({ landed: 1, rises: 1, carry: 0 });
  });

  it('worked example 4: choppy lands one and a half', () => {
    expect(resolveSwells([armed(1)], 0, 0, 3)).toMatchObject({ rises: 1, carry: 1 });
  });

  it('always gives one whole piece to answer', () => {
    const q = [fresh(2)];
    expect(resolveSwells(q, 0, 0, 2).rises).toBe(0);
    expect(armedRows(q)).toBe(2);
    expect(resolveSwells(q, 0, 0, 2).rises).toBe(2);
    expect(queuedRows(q)).toBe(0);
  });

  it('sends only what the queue did not swallow, and never carries more than a half', () => {
    const q = [armed(1)];
    expect(resolveSwells(q, 3, 1, 1)).toEqual({ cancelled: 1, sent: 2, landed: 0, rises: 0, carry: 1 });
    let carry = 0;
    let rises = 0;
    for (let i = 0; i < 50; i++) {
      const r = resolveSwells([armed(1 + (i % 4))], 0, carry, 3);
      carry = r.carry;
      rises += r.rises;
      expect(carry === 0 || carry === 1).toBe(true);
    }
    const rows = Array.from({ length: 50 }, (_, i) => 1 + (i % 4)).reduce((a, b) => a + b, 0);
    expect(rises * 2 + carry).toBe(rows * 3);
  });
});
