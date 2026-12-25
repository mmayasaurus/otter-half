import { describe, expect, it } from 'vitest';
import type { Dibs } from '../types';
import { claimDibs, holderOf, isHeld, nextLocalMidnight } from './dibs';
import type { ClaimDeps } from './dibs';
import { ME, T0, YOU } from './testkit';

describe('holding', () => {
  it('lapses by itself, and packing claims do not', () => {
    const d: Dibs = { by: YOU, at: T0, until: T0 + 10 };
    expect(isHeld(d, T0 + 9)).toBe(true);
    expect(isHeld(d, T0 + 10)).toBe(false);
    expect(holderOf({ ...d, until: null }, T0 * 2)).toBe(YOU);
    expect(holderOf(null, T0)).toBeNull();
  });
  it('ends at the claimer\'s own midnight, daylight saving included', () => {
    expect(nextLocalMidnight(Date.UTC(2027, 0, 15, 12), 'Asia/Tokyo')).toBe(Date.UTC(2027, 0, 15, 15));
    expect(nextLocalMidnight(Date.UTC(2027, 0, 15, 12), 'America/New_York')).toBe(Date.UTC(2027, 0, 16, 5));
    // Clocks go forward in New York on 14 March 2027: that day is 23 hours long.
    expect(nextLocalMidnight(Date.UTC(2027, 2, 14, 5), 'America/New_York')).toBe(Date.UTC(2027, 2, 15, 4));
  });
});

describe('claiming', () => {
  const named = (name: string) => Object.assign(new Error(name), { name });
  function world(over: Partial<ClaimDeps> = {}, doc: { rev: number; pending: boolean; dibs: Dibs | null } = { rev: 4, pending: false, dibs: null }) {
    const log: string[] = [];
    const deps: ClaimDeps = {
      read: () => doc,
      casMerge: async (p, rev) => {
        log.push(`cas ${rev}`);
        doc.dibs = p.dibs;
      },
      merge: async (p) => {
        log.push('merge');
        doc.dibs = p.dibs;
      },
      flush: async () => {
        log.push('flush');
        doc.pending = false;
      },
      now: () => T0,
      wait: () => new Promise(() => {}),
      ...over,
    };
    return { log, deps, doc };
  }

  it('claims on the revision it saw', async () => {
    const w = world();
    expect(await claimDibs(ME, null, w.deps)).toBe('claimed');
    expect(w.log).toEqual(['cas 4']);
  });
  it('sends waiting writes first', async () => {
    const w = world({}, { rev: 0, pending: true, dibs: null });
    await claimDibs(ME, null, w.deps);
    expect(w.log[0]).toBe('flush');
  });
  it('gives way when the partner was first', async () => {
    const w = world({
      casMerge: async () => {
        w.doc.dibs = { by: YOU, at: T0, until: null };
        throw named('ConflictError');
      },
    });
    expect(await claimDibs(ME, null, w.deps)).toBe('taken');
  });
  it('tries again when something else on the row changed', async () => {
    let n = 0;
    const w = world({
      casMerge: async () => {
        if (n++ < 2) throw named('ConflictError');
      },
    });
    expect(await claimDibs(ME, null, w.deps)).toBe('claimed');
    expect(n).toBe(3);
  });
  it('claims hopefully when offline or when the flush hangs', async () => {
    const off = world({ casMerge: () => Promise.reject(named('OfflineError')) });
    expect(await claimDibs(ME, null, off.deps)).toBe('optimistic');
    const slow = world({ flush: () => new Promise(() => {}), wait: async () => {} }, { rev: 0, pending: true, dibs: null });
    expect(await claimDibs(ME, null, slow.deps)).toBe('optimistic');
    expect(slow.log).toEqual(['merge']);
  });
  it('passes on real failures', async () => {
    await expect(claimDibs(ME, null, world({ casMerge: () => Promise.reject(named('ApiError')) }).deps)).rejects.toThrow('ApiError');
  });
});
