import { describe, expect, it } from 'vitest';
import { plan, type Ended } from './finish';
import { isMatchDoc, surplus } from './matches';

const base: Ended = { mode: 'sofa', key: 'k1', players: { me: 'ada', partner: 'bo', mySeat: 1 }, score: [5, 7], winner: 1, longest: 12 };
const kinds = (e: Ended): string[] => plan(e, '2026-01-02').map((r) => (r.t === 'reward' ? `${r.moment}|${r.key ?? ''}${r.big ? '|big' : ''}` : r.t));

describe('what a finished match sets off', () => {
  it('a match for two: one knot, one entry, my statistics, the same Shells, one line in the feed', () => {
    expect(plan(base, '2026-01-02')).toEqual([
      { t: 'outcome', kind: 'versus', winner: 'ada' },
      { t: 'match', status: 'finished' },
      { t: 'stats', result: 'win', vs: 'partner', mode: 'sofa' },
      { t: 'reward', moment: 'versus.played', key: 'k1' },
      { t: 'feed', text: 'played Pearl Volley, 7–5', key: 'ak:feed:arcade-pearl-volley:2026-01-02' },
    ]);
    expect(plan({ ...base, mode: 'live', winner: 0, score: [7, 5] }, 'd')[0]).toMatchObject({ winner: 'bo' });
  });
  it('a guest leaves nothing but my own play', () => {
    const guest = { ...base, players: { ...base.players, partner: null } };
    expect(plan(guest, 'd')).toEqual([{ t: 'stats', result: 'done', vs: 'solo', mode: 'guest' }]);
    expect(plan({ ...guest, mode: 'rally', winner: null }, 'd')).toHaveLength(1);
  });
  it('Pebble: my result at that level, and the first match of the day', () => {
    expect(plan({ ...base, mode: 'pebble', winner: 0, level: 'calm' }, 'd')).toEqual([
      { t: 'stats', result: 'loss', vs: 'ai', mode: 'pebble-calm' }, { t: 'reward', moment: 'run.first-of-day' },
    ]);
  });
  it('a long rally pays every milestone it passes, and is news only when it is the best', () => {
    const rally: Ended = { ...base, mode: 'rally', winner: null, score: [0, 0], longest: 52, bestBefore: 30 };
    expect(kinds(rally)).toEqual(['outcome', 'stats', 'record', 'coop.win|arcade-pearl-volley:2026-01-02',
      'coop.milestone|rally:10', 'coop.milestone|rally:25', 'coop.milestone|rally:50', 'feed']);
    expect(kinds({ ...rally, longest: 100 })).toContain('coop.milestone|rally:100|big');
    expect(kinds({ ...rally, longest: 14, bestBefore: 14 })).toEqual(['outcome', 'stats', 'record', 'coop.milestone|rally:10']);
    expect(kinds({ ...rally, longest: 0 })).toEqual([]);
  });
});

describe('recent matches', () => {
  it('keeps the newest', () => {
    const docs = Array.from({ length: 23 }, (_, i) => ({ id: `m${i}`, at: i }));
    expect(surplus(docs).sort()).toEqual(['m0', 'm1', 'm2']);
    expect(surplus(docs.slice(0, 20))).toEqual([]);
  });
  it('skips what it cannot read', () => {
    expect(isMatchDoc({ mode: 'sofa', status: 'finished', score: {}, winner: null, longest: 1, at: 1 })).toBe(true);
    for (const bad of [null, 'x', {}, { mode: 'chess', status: 'finished', score: {}, at: 1 }]) expect(isMatchDoc(bad)).toBe(false);
  });
});
