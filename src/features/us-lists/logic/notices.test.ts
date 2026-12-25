import { describe, expect, it } from 'vitest';
import { DIGEST_QUIET_MS, FLARE_GAP_MS } from '../constants';
import { createDigester, digestAdd, digestAllowed, digestDue, digestMessage, digestSpent, emptyDigest, nextDigestAt } from './digest';
import type { Burst } from './digest';
import { flareGate, flareSpent, flaresLeft } from './flare';
import { T0, TODAY } from './testkit';

describe('flares', () => {
  it('allows three a day, a minute apart, and starts over tomorrow', () => {
    let log = flareSpent(null, TODAY, T0);
    expect(flareGate(null, TODAY, T0)).toBe(true);
    expect(flareGate(log, TODAY, T0 + FLARE_GAP_MS - 1)).toBe(false);
    expect(flareGate(log, TODAY, T0 + FLARE_GAP_MS)).toBe(true);
    log = flareSpent(flareSpent(log, TODAY, T0 + 1), TODAY, T0 + 2);
    expect(flaresLeft(log, TODAY)).toBe(0);
    expect(flareGate(log, TODAY, T0 + 9_000_000)).toBe(false);
    expect(flareGate(log, '2027-01-16', T0 + 9_000_000)).toBe(true);
    expect(flaresLeft(log, '2027-01-16')).toBe(3);
  });
});

describe('the add digest', () => {
  it('gathers a burst per list until it goes quiet', () => {
    let s = digestAdd(emptyDigest(), 'g', ['milk'], T0, false);
    s = digestAdd(s, 'g', ['rice', 'eggs'], T0 + 60_000, false);
    s = digestAdd(s, 't', ['bins'], T0, true);
    expect(nextDigestAt(s)).toBe(T0 + 20_000);
    const first = digestDue(s, T0 + 60_000);
    expect(first.due.map((b) => b.listId)).toEqual(['t']);
    const second = digestDue(first.state, T0 + 60_000 + DIGEST_QUIET_MS);
    expect(second.due[0]).toMatchObject({ start: T0, titles: ['milk', 'rice', 'eggs'] });
    expect(nextDigestAt(second.state)).toBeNull();
  });
  it('stays quiet when the partner is watching that list, or after six today', () => {
    const b: Burst = { listId: 'g', start: T0, last: T0, titles: ['x'], quietMs: 1 };
    expect(digestAllowed(b, '/f/us-lists/list/g/run', '/f/us-lists/list/g', null, TODAY)).toBe(false);
    expect(digestAllowed(b, '/f/us-lists/list/g', '/f/us-lists/list/g', null, TODAY)).toBe(false);
    expect(digestAllowed(b, '/f/us-lists/list/g2', '/f/us-lists/list/g', null, TODAY)).toBe(true);
    let log = digestSpent(null, TODAY);
    for (let i = 0; i < 5; i++) log = digestSpent(log, TODAY);
    expect(digestAllowed(b, null, '/x', log, TODAY)).toBe(false);
    expect(digestAllowed(b, null, '/x', log, '2027-01-16')).toBe(true);
  });
  it('names one thing in the title and three in the body', () => {
    expect(digestMessage('Sam', 'Groceries', ['oat milk'])).toEqual({ title: 'Sam added oat milk to Groceries' });
    expect(digestMessage('Sam', 'Groceries', ['a', 'b', 'c', 'd', 'a'])).toEqual({ title: 'Sam added 4 things to Groceries', body: 'a, b, c +1' });
  });
  it('sends once per burst, on time or when flushed', () => {
    const sent: Burst[] = [];
    let clock = T0;
    let armed: (() => void) | null = null;
    const d = createDigester((b) => sent.push(b), () => clock, {
      set: (fn) => {
        armed = fn;
        return 1;
      },
      clear: () => {
        armed = null;
      },
    });
    d.add('g', ['milk'], false);
    clock += DIGEST_QUIET_MS + 5;
    (armed as (() => void) | null)?.();
    expect(sent).toHaveLength(1);
    d.add('g', ['rice'], false);
    d.flush();
    d.flush();
    expect(sent.map((b) => b.titles)).toEqual([['milk'], ['rice']]);
    expect(d.pending()).toBe(0);
  });
});
