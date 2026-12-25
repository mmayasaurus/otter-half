import { describe, expect, it } from 'vitest';
import { applyRecord, emptyStats, emptyTally, headToHead, modeKey, normalizeStats, planRecord, recentlyPlayed } from './stats.logic';
import type { PlayRecord, StatsData } from './stats.logic';

/** Apply a plan the way the data layer does: increments on dotted paths, then a JSON merge patch. */
function execute(stats: StatsData, rec: PlayRecord, at: number): StatsData {
  const plan = planRecord(stats, rec, at);
  const doc = JSON.parse(JSON.stringify(stats)) as Record<string, unknown>;
  for (const [path, by] of plan.incs) {
    const parts = path.split('.');
    let node = doc;
    for (const part of parts.slice(0, -1)) {
      if (typeof node[part] !== 'object' || node[part] === null) node[part] = {};
      node = node[part] as Record<string, unknown>;
    }
    const leaf = parts[parts.length - 1];
    node[leaf] = (typeof node[leaf] === 'number' ? (node[leaf] as number) : 0) + by;
  }
  const merge = (target: Record<string, unknown>, patch: Record<string, unknown>): void => {
    for (const [k, v] of Object.entries(patch)) {
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        if (typeof target[k] !== 'object' || target[k] === null) target[k] = {};
        merge(target[k] as Record<string, unknown>, v as Record<string, unknown>);
      } else target[k] = v;
    }
  };
  merge(doc, plan.patch);
  return normalizeStats(doc);
}

describe('recording plays', () => {
  it('counts plays and results', () => {
    let s = emptyStats('m1', 'table-chess');
    s = execute(s, { result: 'win', vs: 'partner' }, 1000);
    s = execute(s, { result: 'loss', vs: 'partner' }, 2000);
    s = execute(s, { result: 'draw', vs: 'ai' }, 3000);
    s = execute(s, { result: 'done' }, 4000);
    s = execute(s, {}, 5000);
    expect(s).toMatchObject({ plays: 5, wins: 1, losses: 1, draws: 1, done: 1, lastPlayedAt: 5000 });
    expect(s.vs.partner).toMatchObject({ plays: 2, wins: 1, losses: 1, draws: 0 });
    expect(s.vs.ai).toMatchObject({ plays: 1, draws: 1 });
    expect(s.vs.solo).toEqual(emptyTally());
    expect(s.member).toBe('m1');
    expect(s.feature).toBe('table-chess');
  });

  it('tracks best, total and scored count', () => {
    let s = emptyStats('m1', 'arcade-hop');
    s = execute(s, { score: 120, vs: 'solo' }, 1);
    expect(planRecord(s, { score: 90 }, 2).newBest).toBe(false);
    s = execute(s, { score: 90, vs: 'solo' }, 2);
    expect(planRecord(s, { score: 300 }, 3).newBest).toBe(true);
    s = execute(s, { score: 300, vs: 'solo' }, 3);
    expect(s).toMatchObject({ bestScore: 300, totalScore: 510, scored: 3, plays: 3 });
    expect(s.vs.solo).toMatchObject({ bestScore: 300, totalScore: 510, scored: 3 });
  });

  it('treats a first score of zero as a best and ignores junk scores', () => {
    let s = emptyStats('m1', 'f');
    s = execute(s, { score: 0 }, 1);
    expect(s.bestScore).toBe(0);
    s = execute(s, { score: Number.NaN }, 2);
    expect(s).toMatchObject({ bestScore: 0, totalScore: 0, scored: 1, plays: 2 });
  });

  it('supports lower-is-better scores', () => {
    let s = emptyStats('m1', 'arcade-maze');
    s = execute(s, { score: 95, best: 'low' }, 1);
    s = execute(s, { score: 120, best: 'low' }, 2);
    s = execute(s, { score: 61, best: 'low' }, 3);
    expect(s.bestScore).toBe(61);
  });

  it('keeps a per-mode breakdown with its own bests', () => {
    let s = emptyStats('m1', 'word-hunt');
    s = execute(s, { result: 'win', score: 40, mode: 'blitz', vs: 'partner' }, 1);
    s = execute(s, { result: 'loss', score: 70, mode: 'classic', vs: 'partner' }, 2);
    s = execute(s, { result: 'win', score: 55, mode: 'blitz', vs: 'ai' }, 3);
    expect(s.modes.blitz).toMatchObject({ plays: 2, wins: 2, bestScore: 55, totalScore: 95 });
    expect(s.modes.classic).toMatchObject({ plays: 1, losses: 1, bestScore: 70 });
    expect(s.bestScore).toBe(70);
    expect(s.vs.partner).toMatchObject({ plays: 2, wins: 1, losses: 1, bestScore: 70 });
  });

  it('stores awkward mode names under a safe key', () => {
    expect(modeKey(' best.of 3 ')).toBe('best_of_3');
    const s = execute(emptyStats('m1', 'f'), { mode: 'best.of 3', result: 'win' }, 1);
    expect(s.modes.best_of_3.wins).toBe(1);
    expect(execute(emptyStats('m1', 'f'), { mode: '   ' }, 1).modes).toEqual({});
  });

  it('never moves lastPlayedAt backwards', () => {
    let s = emptyStats('m1', 'f');
    s = execute(s, {}, 5000);
    s = execute(s, {}, 4000);
    expect(s.lastPlayedAt).toBe(5000);
  });

  it('applyRecord agrees with the planned writes', () => {
    const plays: PlayRecord[] = [
      { result: 'win', score: 12, vs: 'partner', mode: 'quick' },
      { result: 'loss', score: 30, vs: 'ai' },
      { result: 'draw', vs: 'partner' },
      { score: 5, best: 'high', mode: 'quick' },
      { result: 'done', score: 44, vs: 'solo', mode: 'zen' },
    ];
    let viaPlan = emptyStats('m1', 'f');
    let viaApply = emptyStats('m1', 'f');
    plays.forEach((rec, i) => {
      viaPlan = execute(viaPlan, rec, 100 + i);
      viaApply = applyRecord(viaApply, rec, 100 + i);
    });
    expect(viaApply).toEqual(viaPlan);
  });
});

describe('normalizeStats', () => {
  it('fills everything in for a missing or partial document', () => {
    expect(normalizeStats(undefined, 'm1', 'f')).toEqual(emptyStats('m1', 'f'));
    const partial = normalizeStats({ plays: 3, vs: { partner: { wins: 2 } }, modes: { a: { plays: 1 } } }, 'm1', 'f');
    expect(partial.plays).toBe(3);
    expect(partial.vs.partner).toEqual({ ...emptyTally(), wins: 2 });
    expect(partial.vs.ai).toEqual(emptyTally());
    expect(partial.modes.a).toEqual({ ...emptyTally(), plays: 1 });
    expect(partial.bestScore).toBeNull();
  });

  it('ignores junk values', () => {
    const s = normalizeStats({ plays: 'many', bestScore: 'high', vs: 7, modes: null });
    expect(s.plays).toBe(0);
    expect(s.bestScore).toBeNull();
    expect(s.vs.solo).toEqual(emptyTally());
    expect(s.modes).toEqual({});
  });
});

describe('headToHead', () => {
  const withVs = (wins: number, losses: number, draws: number): StatsData => {
    const s = emptyStats('x', 'f');
    s.vs.partner = { ...emptyTally(), plays: wins + losses + draws, wins, losses, draws };
    return s;
  };

  it('reads both sides when both phones have recorded', () => {
    expect(headToHead(withVs(3, 2, 1), withVs(2, 3, 1))).toEqual({ me: 3, partner: 2, draws: 1, plays: 6 });
  });

  it('is already right when only one phone has recorded', () => {
    expect(headToHead(withVs(3, 2, 1), undefined)).toEqual({ me: 3, partner: 2, draws: 1, plays: 6 });
    expect(headToHead(null, withVs(2, 3, 1))).toEqual({ me: 3, partner: 2, draws: 1, plays: 6 });
  });

  it('takes the fuller count while one side lags behind', () => {
    // I have recorded my 4th win; my partner's phone has only recorded 3 of those losses so far.
    expect(headToHead(withVs(4, 2, 0), withVs(2, 3, 0))).toEqual({ me: 4, partner: 2, draws: 0, plays: 6 });
  });

  it('ignores games against the AI or solo', () => {
    const mine = emptyStats('a', 'f');
    mine.wins = 9;
    mine.vs.ai = { ...emptyTally(), plays: 9, wins: 9 };
    expect(headToHead(mine, emptyStats('b', 'f'))).toEqual({ me: 0, partner: 0, draws: 0, plays: 0 });
  });
});

describe('recentlyPlayed', () => {
  const docs = [
    { member: 'a', feature: 'table-chess', lastPlayedAt: 500, plays: 4 },
    { member: 'b', feature: 'table-chess', lastPlayedAt: 900, plays: 3 },
    { member: 'a', feature: 'word-hunt', lastPlayedAt: 700, plays: 1 },
    { member: 'b', feature: 'arcade-hop', lastPlayedAt: 100, plays: 2 },
    { member: 'a', feature: 'never', lastPlayedAt: 0, plays: 0 },
  ];

  it('lists features by the latest play of either partner', () => {
    expect(recentlyPlayed(docs, 'a')).toEqual([
      { feature: 'table-chess', lastPlayedAt: 900, mine: 500, theirs: 900, plays: 7 },
      { feature: 'word-hunt', lastPlayedAt: 700, mine: 700, theirs: null, plays: 1 },
      { feature: 'arcade-hop', lastPlayedAt: 100, mine: null, theirs: 100, plays: 2 },
    ]);
  });

  it('applies the limit and skips never-played features', () => {
    expect(recentlyPlayed(docs, 'a', 1).map((r) => r.feature)).toEqual(['table-chess']);
    expect(recentlyPlayed([], 'a')).toEqual([]);
  });
});
