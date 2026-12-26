import { describe, expect, it } from 'vitest';
import { lanternRelay, pebbles, tideToss } from './fixtures';
import { defineGame, IllegalMove, type MatchDoc, type Players } from './game';
import {
  abandonMatch,
  activityPost,
  aiSeat,
  applyBoth,
  applyMove,
  arrangePlayers,
  capHistory,
  checkSealedMove,
  cleanupPlan,
  createMatch,
  fitId,
  hasAi,
  isMatchDoc,
  isSealedTurn,
  isStale,
  lockedIn,
  markId,
  mayMove,
  outcomeFor,
  rematchSpec,
  resignMatch,
  rewardGrants,
  sealKey,
  sealedId,
  seatOf,
  sortActive,
  sortFinished,
  statsEntry,
  toView,
} from './logic';
import { createRng, hashString, matchRng } from './rng';

const P: Players = ['ana', 'bo'];
const base = { players: P, seed: 'seed-1', now: 100, by: 'ana', aiLevel: null, seriesId: 'm1' };
const start = (config = { pebbles: 10 }) => createMatch(pebbles, { ...base, config });
const ctx = (now: number, by = 'ana') => ({ now, by });

describe('rng', () => {
  it('gives the same sequence for the same seed and different ones otherwise', () => {
    const a = createRng('x');
    const b = createRng('x');
    const c = createRng('y');
    const seqA = Array.from({ length: 20 }, () => a.next());
    expect(Array.from({ length: 20 }, () => b.next())).toEqual(seqA);
    expect(Array.from({ length: 20 }, () => c.next())).not.toEqual(seqA);
    expect(seqA.every((n) => n >= 0 && n < 1)).toBe(true);
  });

  it('derives an independent generator per match step', () => {
    expect(matchRng('s', 3).next()).toBe(matchRng('s', 3).next());
    expect(matchRng('s', 3).next()).not.toBe(matchRng('s', 4).next());
    expect(matchRng('s', 'setup').next()).not.toBe(matchRng('s', 0).next());
    const r = matchRng('s', 1);
    const before = r.fork('ai').next();
    r.next();
    expect(r.fork('ai').next()).toBe(before); // forking does not depend on how far the parent has advanced
  });

  it('int is inclusive, pick and shuffle are fair enough and leave the input alone', () => {
    const r = createRng('dice');
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) seen.add(r.int(1, 6));
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    const items = [1, 2, 3, 4, 5];
    const mixed = r.shuffle(items);
    expect(items).toEqual([1, 2, 3, 4, 5]);
    expect(mixed.slice().sort()).toEqual(items);
    expect(items).toContain(r.pick(items));
    expect(() => r.pick([])).toThrow(RangeError);
    let heads = 0;
    for (let i = 0; i < 2000; i++) if (r.chance(0.25)) heads++;
    expect(heads).toBeGreaterThan(400);
    expect(heads).toBeLessThan(600);
  });

  it('hashString is stable and id-safe', () => {
    expect(hashString('abc')).toBe(hashString('abc'));
    expect(hashString('abc')).not.toBe(hashString('abd'));
    expect(hashString('abc')).toMatch(/^[0-9a-z]{12}$/);
  });
});

describe('defineGame', () => {
  it('fills in the defaults', () => {
    expect(pebbles).toMatchObject({
      feature: 'meta-fixture-pebbles',
      collection: 'meta-fixture-pebbles.matches',
      basePath: '',
      aiLevels: ['easy', 'medium', 'hard'],
      coop: false,
      historyLimit: 60,
      minMoves: 2,
      staleDays: 21,
    });
    expect(pebbles.rewardRules).toMatchObject({ finish: 5, win: 5, aiFinish: 2, aiWin: { easy: 0, medium: 1, hard: 3 } });
    expect(lanternRelay.aiLevels).toEqual([]);
  });

  it('supports a variant id and reward overrides, and rejects bad ids', () => {
    const noop = { name: 'X', setup: () => ({}), turn: () => 0 as const, move: (s: object) => s, result: () => null };
    const g = defineGame({ ...noop, id: 'party-pack.quick-draw', rewards: { win: 2, aiWin: { easy: 0, medium: 0, hard: 1 } } });
    expect(g).toMatchObject({ feature: 'party-pack', collection: 'party-pack.quick-draw.matches', basePath: '/quick-draw' });
    expect(g.rewardRules).toMatchObject({ finish: 5, win: 2, aiWin: { hard: 1 } });
    expect(() => defineGame({ ...noop, id: 'Chess' })).toThrow(/id/);
    expect(() => defineGame({ ...noop, id: 'chess' })).toThrow(/id/);
    expect(() => defineGame({ ...noop, id: 'table-chess', name: '' })).toThrow(/name/);
  });
});

describe('seats and turns', () => {
  it('resolves seats', () => {
    expect(seatOf(P, 'ana')).toBe(0);
    expect(seatOf(P, 'bo')).toBe(1);
    expect(seatOf(P, 'cy')).toBeNull();
    expect(seatOf(['ai', 'bo'], 'ai')).toBeNull();
    expect(seatOf(P, null)).toBeNull();
    expect(hasAi(P)).toBe(false);
    expect(aiSeat(['ana', 'ai'])).toBe(1);
    expect(aiSeat(['ai', 'ana'])).toBe(0);
    expect(aiSeat(P)).toBeNull();
  });

  it('knows who may move', () => {
    expect(mayMove(0, 0)).toBe(true);
    expect(mayMove(0, 1)).toBe(false);
    expect(mayMove('both', 1)).toBe(true);
    expect(mayMove(null, 0)).toBe(false);
    expect(mayMove(0, null)).toBe(false);
  });

  it('seats the first player in seat 0', () => {
    const rng = createRng('seats');
    expect(arrangePlayers('ana', 'bo', 'me', rng)).toEqual(['ana', 'bo']);
    expect(arrangePlayers('ana', 'bo', 'partner', rng)).toEqual(['bo', 'ana']);
    const random = new Set(Array.from({ length: 40 }, (_, i) => arrangePlayers('ana', 'bo', 'random', createRng(`s${i}`))[0]));
    expect(random).toEqual(new Set(['ana', 'bo']));
    expect(arrangePlayers('ana', 'bo', 'random', createRng('same'))).toEqual(arrangePlayers('ana', 'bo', 'random', createRng('same')));
  });
});

describe('createMatch and applyMove', () => {
  it('builds the document shape', () => {
    expect(start()).toEqual({
      v: 1,
      game: 'meta-fixture-pebbles',
      players: ['ana', 'bo'],
      state: { left: 10, next: 0, winner: null },
      turn: 0,
      moveCount: 0,
      status: 'active',
      result: null,
      config: { pebbles: 10 },
      seed: 'seed-1',
      aiLevel: null,
      startedAt: 100,
      startedBy: 'ana',
      updatedAt: 100,
      finishedAt: null,
      lastMove: null,
      history: [],
      seriesId: 'm1',
      seriesGame: 1,
      rematchId: null,
    } satisfies MatchDoc);
    expect(createMatch(pebbles, { ...base, players: ['ana', 'ai'], config: { pebbles: 3 } }).aiLevel).toBe('medium');
  });

  it('advances turn, count, history and timestamps without touching the previous document', () => {
    const m0 = start();
    const frozen = JSON.stringify(m0);
    const m1 = applyMove(pebbles, m0, { take: 2 }, 0, ctx(200));
    expect(JSON.stringify(m0)).toBe(frozen);
    expect(m1).toMatchObject({ turn: 1, moveCount: 1, status: 'active', updatedAt: 200, finishedAt: null });
    expect(m1.lastMove).toEqual({ n: 1, seat: 0, move: { take: 2 }, at: 200, by: 'ana' });
    const m2 = applyMove(pebbles, m1, { take: 3 }, 1, ctx(300, 'bo'));
    expect(m2.history.map((h) => [h.n, h.seat])).toEqual([
      [1, 0],
      [2, 1],
    ]);
    expect(m2.state).toEqual({ left: 5, next: 0, winner: null });
  });

  it('rejects moves out of turn, illegal moves and moves after the end', () => {
    const m0 = start({ pebbles: 2 });
    expect(() => applyMove(pebbles, m0, { take: 1 }, 1, ctx(1))).toThrow(IllegalMove);
    expect(() => applyMove(pebbles, m0, { take: 3 }, 0, ctx(1))).toThrow('Take one, two or three pebbles');
    const done = applyMove(pebbles, m0, { take: 2 }, 0, ctx(500));
    expect(done).toMatchObject({ status: 'finished', turn: null, finishedAt: 500, result: { winner: 0, reason: 'last-pebble' } });
    expect(() => applyMove(pebbles, done, { take: 1 }, 1, ctx(1))).toThrow('already over');
  });

  it('protects the stored state from a game that mutates its input', () => {
    const sloppy = defineGame<{ n: number }, null>({
      id: 'meta-fixture-sloppy',
      name: 'Sloppy',
      setup: () => ({ n: 0 }),
      turn: (s) => (s.n >= 3 ? null : ((s.n % 2) as 0 | 1)),
      move: (s) => {
        s.n += 1;
        return s;
      },
      result: (s) => (s.n >= 3 ? { winner: 'draw' } : null),
    });
    const m0 = createMatch(sloppy, { ...base, config: {} });
    const m1 = applyMove(sloppy, m0, null, 0, ctx(1));
    expect(m0.state.n).toBe(0);
    expect(m1.state.n).toBe(1);
  });

  it('closes a game that has nobody to move and no result as a draw', () => {
    const stuck = defineGame<{ n: number }, null>({
      id: 'meta-fixture-stuck',
      name: 'Stuck',
      setup: () => ({ n: 0 }),
      turn: (s) => (s.n === 0 ? 0 : null),
      move: (s) => ({ n: s.n + 1 }),
      result: () => null,
    });
    const m1 = applyMove(stuck, createMatch(stuck, { ...base, config: {} }), null, 0, ctx(1));
    expect(m1).toMatchObject({ status: 'finished', result: { winner: 'draw', reason: 'no-moves' } });
  });

  it('caps the stored history', () => {
    const tiny = defineGame({ ...pebbles, id: 'meta-fixture-tiny', historyLimit: 3 });
    let m = createMatch(tiny, { ...base, config: { pebbles: 20 } });
    for (let i = 0; i < 8; i++) m = applyMove(tiny, m, { take: 1 }, (i % 2) as 0 | 1, ctx(i));
    expect(m.moveCount).toBe(8);
    expect(m.history.map((h) => h.n)).toEqual([6, 7, 8]);
    expect(m.lastMove!.n).toBe(8);
  });

  it('capHistory keeps the two halves of a simultaneous step together', () => {
    const rec = (n: number, seat: 0 | 1) => ({ n, seat, move: null, at: 0, by: 'x' });
    const history = [rec(1, 0), rec(1, 1), rec(2, 0), rec(2, 1), rec(3, 0), rec(3, 1)];
    expect(capHistory(history, 3).map((h) => h.n)).toEqual([3, 3]);
    expect(capHistory(history, 4).map((h) => h.n)).toEqual([2, 2, 3, 3]);
    expect(capHistory(history, 10)).toBe(history);
  });
});

describe('simultaneous steps', () => {
  const toss = () => createMatch(tideToss, { ...base, config: {} });

  it('applies seat 0 then seat 1 as one move', () => {
    const m1 = applyBoth(tideToss, toss(), [{ pick: 'wave' }, { pick: 'shell' }], ctx(10));
    expect(m1.moveCount).toBe(1);
    expect(m1.turn).toBe('both');
    expect(m1.state.scores).toEqual([1, 0]);
    expect(m1.history).toHaveLength(2);
    expect(m1.lastMove).toMatchObject({ n: 1, seat: 1, move: { pick: 'shell' } });
    const m2 = applyBoth(tideToss, m1, [{ pick: 'kelp' }, { pick: 'shell' }], ctx(20));
    const m3 = applyBoth(tideToss, m2, [{ pick: 'kelp' }, { pick: 'wave' }], ctx(30));
    expect(m3).toMatchObject({ status: 'finished', result: { winner: 0, scores: [2, 1] } });
  });

  it('validates one half on its own and refuses single moves', () => {
    const m = toss();
    expect(() => checkSealedMove(tideToss, m, { pick: 'kelp' }, 1, 5)).not.toThrow();
    expect(() => checkSealedMove(tideToss, m, { pick: 'rock' as never }, 0, 5)).toThrow(IllegalMove);
    expect(() => applyMove(tideToss, m, { pick: 'kelp' }, 0, ctx(5))).toThrow(IllegalMove);
    expect(() => applyBoth(pebbles, start(), [{ take: 1 }, { take: 1 }], ctx(5))).toThrow(IllegalMove);
  });
});

describe('resign and abandon', () => {
  it('calls off a match that has barely started', () => {
    const m = resignMatch(pebbles, start(), 0, 900);
    expect(m).toMatchObject({ status: 'abandoned', result: null, turn: null, finishedAt: 900 });
  });

  it('awards the other seat afterwards (co-op: the pair loses)', () => {
    let m = start();
    m = applyMove(pebbles, m, { take: 1 }, 0, ctx(1));
    m = applyMove(pebbles, m, { take: 1 }, 1, ctx(2));
    expect(resignMatch(pebbles, m, 0, 3)).toMatchObject({ status: 'finished', result: { winner: 1, reason: 'resign' }, turn: null });
    expect(resignMatch(pebbles, m, 1, 3).result).toEqual({ winner: 0, reason: 'resign' });
    let relay = createMatch(lanternRelay, { ...base, config: {} });
    relay = applyMove(lanternRelay, relay, { spark: true }, 0, ctx(1));
    relay = applyMove(lanternRelay, relay, { spark: true }, 1, ctx(2));
    expect(resignMatch(lanternRelay, relay, 0, 3).result).toEqual({ winner: 'nobody', reason: 'resign' });
    expect(() => resignMatch(pebbles, abandonMatch(m, 5), 0, 6)).toThrow(IllegalMove);
  });
});

function finished(moves: number[], players: Players = P, level: MatchDoc['aiLevel'] = null) {
  let m = createMatch(pebbles, { ...base, players, aiLevel: level, config: { pebbles: moves.reduce((a, b) => a + b, 0) } });
  moves.forEach((take, i) => {
    m = applyMove(pebbles, m, { take }, (i % 2) as 0 | 1, ctx(10 + i));
  });
  return m;
}

describe('results → outcome, stats, rewards, feed', () => {
  it('maps results to outcomes per seat', () => {
    expect(outcomeFor({ winner: 0 }, 0)).toBe('win');
    expect(outcomeFor({ winner: 0 }, 1)).toBe('loss');
    expect(outcomeFor({ winner: 'draw' }, 1)).toBe('draw');
    expect(outcomeFor({ winner: 'both' }, 1)).toBe('win');
    expect(outcomeFor({ winner: 'nobody' }, 0)).toBe('loss');
    expect(outcomeFor(null, 0)).toBeNull();
    expect(outcomeFor({ winner: 0 }, null)).toBeNull();
  });

  it('builds the stats entry for each perspective', () => {
    const m = finished([3, 3, 1]); // seat 0 takes the last pebble
    expect(statsEntry(pebbles, m, 0)).toEqual({ result: 'win', vs: 'partner' });
    expect(statsEntry(pebbles, m, 1)).toEqual({ result: 'loss', vs: 'partner' });
    expect(statsEntry(pebbles, m, null)).toBeNull();
    expect(statsEntry(pebbles, start(), 0)).toBeNull();
    expect(statsEntry(pebbles, abandonMatch(start(), 5), 0)).toBeNull();
    const ai = finished([3, 3, 1], ['ana', 'ai'], 'hard');
    expect(statsEntry(pebbles, ai, 0)).toEqual({ result: 'win', vs: 'ai', mode: 'hard' });
    const withScores = { ...m, result: { winner: 'draw' as const, scores: [7, 4] as [number, number] } };
    expect(statsEntry(pebbles, withScores, 1)).toEqual({ result: 'draw', vs: 'partner', score: 4 });
  });

  it('plans keyed rewards: finish for each, a bonus for the winner, nothing for a too-short match', () => {
    const m = finished([3, 3, 1]);
    expect(rewardGrants(pebbles, 'm1', m, 0)).toEqual([
      { feature: 'meta-fixture-pebbles', reason: 'Won a game', shells: 10, xp: 5, key: 'meta-fixture-pebbles:match:m1:finish:ana' },
    ]);
    expect(rewardGrants(pebbles, 'm1', m, 1)).toEqual([
      { feature: 'meta-fixture-pebbles', reason: 'Finished a game', shells: 5, xp: 5, key: 'meta-fixture-pebbles:match:m1:finish:bo' },
    ]);
    expect(rewardGrants(pebbles, 'm1', finished([1]), 0)).toEqual([]);
    expect(rewardGrants(pebbles, 'm1', start(), 0)).toEqual([]);
    const ai = finished([3, 3, 1], ['ana', 'ai'], 'hard');
    expect(rewardGrants(pebbles, 'm2', ai, 0).map((g) => [g.reason, g.shells])).toEqual([['Won a game', 5]]);
    const easy = finished([3, 3, 1], ['ana', 'ai'], 'easy');
    expect(rewardGrants(pebbles, 'm3', easy, 0)).toMatchObject([{ shells: 2 }]);
  });

  it('writes one feed item from the poster\'s point of view', () => {
    const m = finished([3, 3, 1]);
    expect(activityPost(pebbles, 'm1', m, 0, 'Bo')).toEqual({
      feature: 'meta-fixture-pebbles',
      icon: '🎲',
      key: 'meta-fixture-pebbles:match:m1:result',
      text: 'won Pebbles against Bo',
      together: false,
    });
    expect(activityPost(pebbles, 'm1', m, 1, 'Ana')!.text).toBe('played Pebbles — Ana took this one');
    expect(activityPost(pebbles, 'm1', m, 1, 'Ana')!.key).toBe(activityPost(pebbles, 'm1', m, 0, 'Bo')!.key);
    const drawn = { ...m, result: { winner: 'draw' as const } };
    expect(activityPost(pebbles, 'm1', drawn, 0, 'Bo')).toMatchObject({ text: 'tied a game of Pebbles with Bo', together: true });
    const resigned = resignMatch(pebbles, finishedButRunning(), 1, 99);
    expect(activityPost(pebbles, 'm1', resigned, 1, 'Ana')!.text).toBe('bowed out of Pebbles — this one goes to Ana');
    expect(activityPost(pebbles, 'm1', resigned, 0, 'Bo')!.text).toBe('won Pebbles against Bo — Bo waved the white flag');
    expect(activityPost(pebbles, 'm1', finished([3, 3, 1], ['ana', 'ai'], 'medium'), 0, 'the otter')).toBeNull();
    expect(activityPost(pebbles, 'm1', finished([3, 3, 1], ['ana', 'ai'], 'hard'), 0, 'the otter')!.text).toBe('beat the otter at Pebbles on hard');
    expect(activityPost(pebbles, 'm1', finished([1]), 0, 'Bo')).toBeNull();
    const worded = { ...pebbles, feedText: (match: { moveCount: number }, seat: number, name: string) => `seat ${seat} beat ${name} in ${match.moveCount}` };
    expect(activityPost(worded, 'm1', m, 0, 'Bo')).toEqual({ ...activityPost(pebbles, 'm1', m, 0, 'Bo'), text: `seat 0 beat Bo in ${m.moveCount}` });
    expect(activityPost(worded, 'm1', resigned, 1, 'Ana')!.text).toBe('bowed out of Pebbles — this one goes to Ana');
    expect(activityPost({ ...pebbles, feedText: () => ' ' }, 'm1', m, 1, 'Ana')!.text).toBe('played Pebbles — Ana took this one');
  });
});

function finishedButRunning() {
  let m = start();
  m = applyMove(pebbles, m, { take: 1 }, 0, ctx(1));
  return applyMove(pebbles, m, { take: 1 }, 1, ctx(2));
}

describe('views and ordering', () => {
  const view = (id: string, data: MatchDoc, me = 'ana') => toView({ id, rev: 1, data }, me);

  it('describes a match from my seat', () => {
    const v = view('m1', start());
    expect(v).toMatchObject({ id: 'm1', rev: 1, pending: false, mySeat: 0, myTurn: true, outcome: null, opponentId: 'bo' });
    expect(view('m1', start(), 'bo')).toMatchObject({ mySeat: 1, myTurn: false, opponentId: 'ana' });
    expect(view('m1', finished([3, 3, 1]), 'bo')).toMatchObject({ myTurn: false, outcome: 'loss' });
    expect(view('m1', createMatch(pebbles, { ...base, players: ['bo', 'ai'], config: { pebbles: 3 } }))).toMatchObject({ mySeat: null, myTurn: false });
  });

  it('puts my turn first, then the most recent; finished newest first', () => {
    const mine = { ...start(), updatedAt: 10 };
    const theirsNew = { ...applyMove(pebbles, start(), { take: 1 }, 0, ctx(50)) };
    const mineOld = { ...start(), updatedAt: 5 };
    const done = finished([3, 3, 1]);
    const views = [view('a', theirsNew), view('b', mineOld), view('c', mine), view('d', done), view('e', { ...done, finishedAt: 999 })];
    expect(sortActive(views).map((v) => v.id)).toEqual(['c', 'b', 'a']);
    expect(sortFinished(views).map((v) => v.id)).toEqual(['e', 'd']);
    expect(sortFinished(views, 1)).toHaveLength(1);
  });

  it('recognises match documents', () => {
    expect(isMatchDoc(start(), 'meta-fixture-pebbles')).toBe(true);
    expect(isMatchDoc(start(), 'other')).toBe(false);
    expect(isMatchDoc(null)).toBe(false);
    expect(isMatchDoc({ v: 1 })).toBe(false);
  });
});

describe('housekeeping', () => {
  const DAY = 86_400_000;

  it('flags stale matches', () => {
    const m = start();
    expect(isStale(pebbles, m, 100 + 20 * DAY)).toBe(false);
    expect(isStale(pebbles, m, 100 + 22 * DAY)).toBe(true);
    expect(isStale(pebbles, finished([1]), 100 + 99 * DAY)).toBe(false);
  });

  it('plans what to put away and what to delete', () => {
    const now = 100 * DAY;
    const docs = [
      { id: 'stale', data: { ...start(), updatedAt: now - 30 * DAY } },
      { id: 'live', data: { ...start(), updatedAt: now - DAY } },
      { id: 'off-old', data: abandonMatch(start(), now - 8 * DAY) },
      { id: 'off-new', data: abandonMatch(start(), now - DAY) },
      { id: 'f1', data: { ...finished([1]), finishedAt: now - 3 } },
      { id: 'f2', data: { ...finished([1]), finishedAt: now - 2 } },
      { id: 'f3', data: { ...finished([1]), finishedAt: now - 1 } },
    ];
    expect(cleanupPlan(pebbles, docs, now, 2)).toEqual({ abandon: ['stale'], remove: ['f1', 'off-old'] });
    expect(cleanupPlan(pebbles, docs, now)).toEqual({ abandon: ['stale'], remove: ['off-old'] });
  });
});

describe('derived ids', () => {
  it('gives both phones the same rematch', () => {
    const m = finished([3, 3, 1]);
    const spec = rematchSpec('m1', m);
    expect(spec).toEqual(rematchSpec('m1', m));
    expect(spec).toMatchObject({ id: 'm1-r2', players: ['bo', 'ana'], seriesId: 'm1', seriesGame: 2 });
    expect(spec.seed).not.toBe(m.seed);
    const next = rematchSpec(spec.id, { players: spec.players, seed: spec.seed, seriesId: spec.seriesId, seriesGame: spec.seriesGame });
    expect(next).toMatchObject({ id: 'm1-r3', players: ['ana', 'bo'], seriesGame: 3 });
  });

  it('keeps ids inside the platform limits', () => {
    expect(sealKey('m1', 4)).toBe('m1.4');
    expect(sealedId('m1', 4, 1)).toBe('m1.4.s1');
    expect(markId('m1', 'ana')).toBe('m1.ana');
    const long = fitId(`${'x'.repeat(70)}.${'y'.repeat(40)}`);
    expect(long.length).toBeLessThanOrEqual(80);
    expect(long).toMatch(/^[A-Za-z0-9._-]+$/);
    expect(fitId('a b/c')).toBe('a_b_c');
    expect(fitId(`${'x'.repeat(70)}.${'y'.repeat(40)}`)).toBe(long);
  });
});

describe('a locked-in half of a simultaneous turn', () => {
  const start = (players: Players, game = tideToss) =>
    createMatch(game, { players, config: {}, seed: 's', now: 1, by: 'ana', aiLevel: null, seriesId: 'm1' }) as MatchDoc;
  const view = (data: MatchDoc) => toView({ id: 'm1', rev: 1, data }, 'ana');

  it('ends my turn, for this step only', () => {
    const v = view(start(['ana', 'bo']));
    expect(v.myTurn).toBe(true);
    expect(lockedIn(v, new Set([sealedId('m1', 0, 0)])).myTurn).toBe(false);
    expect(lockedIn(v, new Set([sealedId('m1', 0, 1)]))).toBe(v); // the partner's half
    expect(lockedIn(v, new Set([sealedId('m1', 1, 0)]))).toBe(v); // another step
  });

  it('exists only in running matches between partners', () => {
    expect(isSealedTurn(start(['ana', 'bo']))).toBe(true);
    expect(isSealedTurn(start(['ana', 'ai']))).toBe(false);
    expect(isSealedTurn(abandonMatch(start(['ana', 'bo']), 5))).toBe(false);
  });
});
