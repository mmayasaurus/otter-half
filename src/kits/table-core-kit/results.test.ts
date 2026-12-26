import { describe, expect, it } from 'vitest';
import { ROBIN, SAM, T0, commit, newDoc, playAll } from './fixtures/match';
import { pebbles } from './fixtures/pebbles';
import { buildResult, feedLines, headToHead, payoutFor, statsFor } from './results.logic';
import type { Outcome, ResultRecord } from './types';

const DAY = new Date(T0).toISOString().slice(0, 10);
const win = (winner: 0 | 1): Outcome => ({ kind: 'win', winner, reason: 'x' });
const rec = (over: Partial<ResultRecord> = {}): ResultRecord => ({
  matchId: 'm1', game: 'table-reversi', mode: 'partner', finishedAt: T0, outcome: win(0), seats: [SAM, ROBIN], firstSeat: 0, commits: 30,
  feats: [], tags: {}, rewarded: true, weight: 2, ...over,
});
const brief = (r: ResultRecord, me = SAM) =>
  payoutFor(r, me).map((p) => [p.key, p.shells ?? 0, p.pearls ?? 0, p.xp, p.uncapped ?? false]);

describe('payoutFor', () => {
  it('pays win, loss and draw alike', () => {
    const want = [['table:m1:shells:m-sam', 8, 0, 0, false], ['table:m1:bond', 0, 0, 10, false]];
    for (const outcome of [win(0), win(1), { kind: 'draw', reason: '' } as Outcome]) expect(brief(rec({ outcome }))).toEqual(want);
    expect(brief(rec(), ROBIN)[0]).toEqual(['table:m1:shells:m-robin', 8, 0, 0, false]);
    expect(brief(rec(), ROBIN)[1]).toEqual(want[1]);
  });
  it('pays a duet by tier', () => {
    const duet = (tier: 0 | 1 | 2 | 3) => brief(rec({ outcome: { kind: 'together', reason: '', tier } }));
    expect(duet(0)).toEqual([['table:m1:shells:m-sam', 2, 0, 0, false], ['table:m1:bond', 0, 0, 4, false]]);
    expect(duet(1)).toEqual([['table:m1:shells:m-sam', 4, 0, 0, false], ['table:m1:bond', 0, 0, 10, false]]);
    expect(duet(3)[2]).toEqual([`table:duet-pearl:${DAY}`, 0, 1, 0, false]);
  });
  it('pays a team win and a team loss', () => {
    const team = (winner: 0 | 1) => brief(rec({ mode: 'team', seats: [SAM, 'tide'], outcome: win(winner) }));
    expect(team(0)).toEqual([['table:m1:shells:m-sam', 8, 0, 0, false], ['table:m1:bond', 0, 0, 16, false], [`table:team-pearl:${DAY}`, 0, 1, 0, false]]);
    expect(team(1)).toEqual([['table:m1:shells:m-sam', 4, 0, 0, false], ['table:m1:bond', 0, 0, 8, false]]);
  });
  it('adds the passport stamp once per member and once per couple', () => {
    expect(brief(rec({ passport: true })).slice(2)).toEqual([
      ['table:passport:table-reversi:m-sam', 10, 0, 0, true], ['table:passport:table-reversi', 0, 1, 20, true],
    ]);
  });
  it('pays nothing below the floor', () => expect(payoutFor(rec({ rewarded: false }), SAM)).toEqual([]));
});

describe('statsFor', () => {
  it('counts each side, by who moved first', () => {
    const r = rec({ scores: [40, 24] });
    expect(statsFor(r, SAM)[0]).toEqual({ feature: 'table-reversi', result: 'win', vs: 'partner', mode: 'first', key: 'table:m1', score: 40 });
    expect(statsFor(r, ROBIN)[0]).toMatchObject({ result: 'loss', mode: 'second', score: 24 });
    expect(statsFor(rec({ headStart: { forSeat: 1, optionId: 'x' } }), ROBIN)[0]!.mode).toBe('second-hs');
    expect(statsFor(rec({ outcome: { kind: 'draw', reason: '' } }), SAM)[0]!.result).toBe('draw');
  });
  it('counts duets, team results, stamps and the domain total', () => {
    expect(statsFor(rec({ outcome: { kind: 'together', reason: '', tier: 2, score: 310 } }), SAM)[0]).toMatchObject({ result: 'done', mode: 'duet', score: 310 });
    expect(statsFor(rec({ mode: 'team', seats: [SAM, 'tide'] }), SAM).map((s) => s.mode)).toEqual(['team-win', 'finished', 'team-win']);
    expect(statsFor(rec({ passport: true }), SAM).map((s) => s.mode)).toEqual(['first', 'finished', 'passport']);
    expect(statsFor(rec({ rewarded: false }), SAM)).toEqual([]);
  });
});

describe('feedLines', () => {
  const name = (id: string) => (id === SAM ? 'Sam' : 'Robin');
  const text = (r: ResultRecord) => feedLines(r, name).map((l) => l.text);
  it('words each ending', () => {
    expect(text(rec({ scores: [24, 40], outcome: win(1) }))).toEqual(['finished Reversi — this one goes to Robin, 40 – 24']);
    expect(text(rec())).toEqual(['finished Reversi — this one goes to Sam']);
    expect(text(rec({ outcome: { kind: 'draw', reason: '' } }))).toEqual(['played Reversi to a draw']);
    expect(text(rec({ game: 'table-yacht', outcome: { kind: 'together', reason: '', tier: 1, score: 1250 } }))).toEqual(['played a Yacht Dice duet and scored 1,250']);
    expect(text(rec({ featLines: ['A corner sweep', 'second'] }))).toEqual(['finished Reversi — this one goes to Sam · A corner sweep']);
    expect(feedLines(rec({ passport: true }), name)[1]).toEqual({ key: 'table:passport:table-reversi', text: 'stamped Reversi in the Table Passport' });
  });
  it('posts a team win only at Surge', () => {
    const team = rec({ mode: 'team', seats: [SAM, 'tide'], botLevel: 'surge' });
    expect(text(team)).toEqual(['beat the Tide at Reversi on Surge, together']);
    expect(text({ ...team, botLevel: 'swell' })).toEqual([]);
    expect(text({ ...team, outcome: win(1) })).toEqual([]);
  });
  it('stays quiet about called and uncounted matches', () => {
    expect(text(rec({ called: true }))).toEqual([]);
    expect(text(rec({ rewarded: false }))).toEqual([]);
  });
});

describe('buildResult', () => {
  const doc = playAll(newDoc(pebbles, { pile: 9 }, { presetId: 'quick', stake: 'tea', tags: { night: 'n1' } }), pebbles, [
    [SAM, { take: 1 }], [ROBIN, { take: 1 }], [SAM, { take: 1 }], [ROBIN, { take: 1 }], [SAM, { take: 1 }], [ROBIN, { take: 1 }], [SAM, { take: 1 }],
  ]);
  const end = commit(doc, pebbles, ROBIN, { take: 2 });
  it('records what happened', () => {
    expect(buildResult('m9', end.doc, end.outcome!, { weight: 1 }, [])).toEqual({
      matchId: 'm9', game: 'table-four-in-a-row', mode: 'partner', finishedAt: T0 + 1000, outcome: { kind: 'win', winner: 1, reason: 'last pebble' },
      seats: [SAM, ROBIN], firstSeat: 0, scores: [4, 5], commits: 8, presetId: 'quick', feats: [], tags: { night: 'n1' }, rewarded: true, weight: 1,
      stake: 'tea', passport: true,
    });
  });
  it('stamps the passport only the first time', () => {
    const again = (over: Partial<ResultRecord>) => buildResult('m9', end.doc, end.outcome!, { weight: 1 }, [rec({ game: 'table-four-in-a-row', ...over })]).passport;
    expect(again({})).toBeUndefined();
    expect(again({ rewarded: false })).toBe(true);
    expect(again({ mode: 'team' })).toBe(true);
    expect(again({ game: 'table-chess' })).toBe(true);
  });
  it('marks a called match', () => {
    expect(buildResult('m9', end.doc, { kind: 'win', winner: 0, reason: 'called' }, { weight: 1 }, []).called).toBe(true);
  });
});

describe('headToHead', () => {
  let n = 0;
  const game = (who: 's' | 'r' | '=', over: Partial<ResultRecord> = {}): ResultRecord => {
    n += 1;
    return rec({ matchId: `g${n}`, finishedAt: T0 + n, outcome: who === '=' ? { kind: 'draw', reason: '' } : win(who === 's' ? 0 : 1), ...over });
  };
  it('adds up counted partner games, newest first', () => {
    const list = [
      game('s'), game('r', { firstSeat: 1 }), game('='), game('s', { firstSeat: 1 }), game('s', { rewarded: false }), game('s', { mode: 'team' }),
      game('r', { headStart: { forSeat: 1, optionId: 'a' } }), game('=', { outcome: { kind: 'together', reason: '', tier: 3 } }),
    ];
    expect(headToHead(list)).toEqual({
      played: 4, wins: { [SAM]: 2, [ROBIN]: 1 }, draws: 1, form: [SAM, 'draw', ROBIN, SAM], byFirstSeat: [2, 1],
      headStart: { played: 1, wins: { [SAM]: 0, [ROBIN]: 1 }, draws: 0 },
    });
  });
  it('keeps ten in the form and does not change its input', () => {
    const list = Object.freeze(Array.from({ length: 14 }, () => game('s')));
    expect(headToHead(list).form).toHaveLength(10);
    expect(headToHead(list).played).toBe(14);
  });
  it('notices five of the last six, not before', () => {
    const seq = (text: string) => headToHead([...text].map((c) => game(c as 's' | 'r' | '='))).lopsided;
    expect(seq('sssss')).toBeUndefined();
    expect(seq('rsssss')).toBe(SAM);
    expect(seq('rrssss')).toBeUndefined();
    expect(seq('rs=ss=ss')).toBe(SAM);
    expect(seq('ssssssrr')).toBeUndefined();
  });
  it('copes with nothing', () => {
    expect(headToHead([], [SAM, ROBIN])).toMatchObject({ played: 0, wins: { [SAM]: 0, [ROBIN]: 0 }, form: [] });
    expect(headToHead([]).wins).toEqual({});
  });
});
