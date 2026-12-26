// Scores, seeds, comfort, codec, sealed keys, rope (spec 11).
import { describe, expect, it } from 'vitest';
import type { ScoreSpec } from '../types';
import { heldBack, holdTarget, shownBest, stillSealed, unopened } from './bests';
import { byComfort } from './comfort';
import {
  GHOST_MAX_BYTES, createInputLog, decodeInputs, decodedSize, encodeInputs, ghostCursor, ghostFits,
} from './codec';
import { outcomeIncs, rivalryView, weekView } from './rope';
import type { RivalryDoc, WeekDoc } from './rope';
import { compareScores, detailFacts, formatGap, formatScore, isBetter, normalizeScore } from './scores';
import { docKey, pairView } from './sealed';
import { dailySeedFor, dayFromNumber, dayNumber, newSeed, seedFrom, shiftDay } from './seeds';

const points: ScoreSpec = { unit: 'points', better: 'higher' };
const time: ScoreSpec = { unit: 'ms', better: 'lower' };
const pours: ScoreSpec = { unit: 'moves', better: 'lower', unitLabel: ['pour', 'pours'] };
const as = (unit: ScoreSpec['unit']): ScoreSpec => ({ unit, better: 'higher' });

describe('scores', () => {
  it('compares in both directions, and an equal score is never better', () => {
    expect([compareScores(points, 2, 1), compareScores(points, 1, 2), compareScores(points, 2, 2)]).toEqual([1, -1, 0]);
    expect([compareScores(time, 1, 2), compareScores(time, 2, 1), compareScores(time, 2, 2)]).toEqual([1, -1, 0]);
    expect(isBetter(points, 5, 5)).toBe(false);
    expect(isBetter(time, 4, 5)).toBe(true);
    expect(isBetter(time, 5, undefined)).toBe(true);
  });

  it('formats every unit', () => {
    const grouped = new Intl.NumberFormat().format(12400);
    expect(formatScore(points, 12400)).toBe(grouped);
    expect(formatScore(as('meters'), 340)).toBe('340 m');
    expect(formatScore(as('rows'), 14)).toBe('14 rows');
    expect(formatScore(as('stones'), 1)).toBe('1 stone');
    expect(formatScore(as('moves'), 1)).toBe('1 move');
    expect(formatScore(pours, 1)).toBe('1 pour');
    expect(formatScore(pours, 31)).toBe('31 pours');
    expect(formatScore(pours, 31, { compact: true })).toBe('31');
  });

  it('formats times with tenths, and hours from one hour up', () => {
    expect(formatScore(time, 102349)).toBe('1:42.3');
    expect(formatScore(time, 0)).toBe('0:00.0');
    expect(formatScore(time, 3_599_999)).toBe('59:59.9');
    expect(formatScore(time, 3_600_000)).toBe('1:00:00');
    expect(formatGap(time, 100_000, 104_200)).toBe('0:04.2');
    expect(formatGap(pours, 31, 34)).toBe('3');
  });

  it('accepts only finite, non-negative scores', () => {
    expect(normalizeScore(12.6)).toBe(13);
    expect(normalizeScore(1e12)).toBe(2_147_483_647);
    expect([NaN, Infinity, -1].map(normalizeScore)).toEqual([null, null, null]);
  });
});

describe('details', () => {
  it('keeps six printable facts and shortens long ones', () => {
    expect(detailFacts(undefined)).toEqual([]);
    expect(detailFacts({ a: 1, bad: Number.NaN, b: 'x'.repeat(40), c: 3, d: 4, e: 5, f: 6, g: 7 }))
      .toEqual([['a', 1], ['b', 'x'.repeat(24)], ['c', 3], ['d', 4], ['e', 5], ['f', 6]]);
  });
});

describe('seeds', () => {
  it('reproduces the reference vectors', () => {
    expect(seedFrom()).toBe(2872998923);
    expect(seedFrom('a')).toBe(2038317898);
    expect(seedFrom('a', 'b')).toBe(3135105168);
    expect(seedFrom('ab')).toBe(3510823906);
    expect(seedFrom(7)).toBe(3264917568);
    expect(seedFrom('otter', 42, 'half')).toBe(1999639760);
    expect(seedFrom('dip', 'raft-demo', '2026-12-25', 'arcade-tidestack', 'sprint')).toBe(872710305);
    expect(seedFrom('dip-cycle', 'raft-demo', 2939)).toBe(2381900764);
    expect(dayNumber('2026-12-25')).toBe(20812);
  });

  it('gives every Raft, day, game and variant its own daily seed', () => {
    const base = dailySeedFor('r', '2026-12-25', 'arcade-tidestack', 'sprint');
    expect(base).toBe(dailySeedFor('r', '2026-12-25', 'arcade-tidestack', 'sprint'));
    const others = [
      dailySeedFor('q', '2026-12-25', 'arcade-tidestack', 'sprint'), dailySeedFor('r', '2026-12-26', 'arcade-tidestack', 'sprint'),
      dailySeedFor('r', '2026-12-25', 'arcade-cairn', 'sprint'), dailySeedFor('r', '2026-12-25', 'arcade-tidestack', 'endless'),
    ];
    expect(new Set([base, ...others]).size).toBe(5);
    const fresh = newSeed();
    expect(Number.isInteger(fresh) && fresh >= 0 && fresh < 2 ** 32).toBe(true);
  });

  it('does day arithmetic across years and leap days', () => {
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDay('2028-03-01', -1)).toBe('2028-02-29');
    expect(dayFromNumber(dayNumber('2026-07-04'))).toBe('2026-07-04');
    expect(() => dayNumber('yesterday')).toThrow(RangeError);
  });
});

describe('comfort', () => {
  it('picks the lever and treats anything unknown as rolling', () => {
    const table = { calm: 1, rolling: 2, choppy: 3 };
    expect(byComfort('calm', table)).toBe(1);
    expect(byComfort('stormy' as 'calm', table)).toBe(2);
  });
});

describe('ghost codec', () => {
  const events = [[0, 1], [12, 0], [12, 3], [140, 2], [400, 200], [70000, 5]].map(([step, code]) => ({ step: step!, code: code! }));

  it('matches the spec vectors', () => {
    expect(encodeInputs(events)).toBe('AAEMAAADgAEChALIAeCfBAU');
    expect(decodeInputs('AAEMAAADgAEChALIAeCfBAU')).toEqual(events);
    expect(encodeInputs([])).toBe('');
    expect(decodeInputs('')).toEqual([]);
    const many = Array.from({ length: 1800 }, (_, k) => ({ step: 6 * k, code: k % 7 }));
    expect(encodeInputs(many)).toHaveLength(4800);
    expect(decodeInputs(encodeInputs(many))).toEqual(many);
  });

  it('round-trips the largest values and rejects bad ones', () => {
    const big = [{ step: 2 ** 32 - 1, code: 2 ** 32 - 1 }];
    expect(decodeInputs(encodeInputs(big))).toEqual(big);
    expect(() => encodeInputs([{ step: 5, code: 0 }, { step: 4, code: 0 }])).toThrow(RangeError);
    for (const code of [-1, 1.5, 2 ** 32, NaN]) expect(() => encodeInputs([{ step: 0, code }])).toThrow(RangeError);
    expect(() => decodeInputs('AAE!')).toThrow(RangeError);
    expect(() => decodeInputs('gA')).toThrow(RangeError); // one byte with its continuation bit set
  });

  it('gives up on the ghost just past 8192 bytes', () => {
    const log = createInputLog();
    for (let k = 0; k < GHOST_MAX_BYTES / 2; k++) log.push(k, 1);
    const meta = { seed: 1, rulesVersion: 1, score: 10 };
    const full = log.toGhost(meta)!;
    expect(decodedSize(full.inputs)).toBe(GHOST_MAX_BYTES);
    expect(ghostFits(full)).toBe(true);
    log.push(GHOST_MAX_BYTES, 1);
    expect(log.toGhost(meta)).toBeUndefined();
  });

  it('hands out the codes due at each step, several on one step included', () => {
    const cursor = ghostCursor({ v: 1, seed: 1, rulesVersion: 1, score: 0, inputs: encodeInputs(events) });
    expect(cursor.take(0)).toEqual([1]);
    expect(cursor.take(11)).toEqual([]);
    expect(cursor.take(12)).toEqual([0, 3]);
    expect(cursor.done()).toBe(false);
    expect(cursor.take(70000)).toEqual([2, 200, 5]);
    expect(cursor.done()).toBe(true);
    expect(cursor.lastStep).toBe(70000);
    expect(ghostCursor({ v: 1, seed: 1, rulesVersion: 1, score: 0, inputs: 'gA' }).done()).toBe(true);
  });
});

describe('sealed', () => {
  it('makes short, stable, id-safe keys', () => {
    expect(docKey('c.abc')).toBe('c-abc');
    expect(docKey('d.2026-12-25')).toBe('d-2026-12-25');
    const long = `arcade-splash-duels/${'round'.repeat(20)}`;
    expect(docKey(long)).toBe(docKey(long));
    expect(docKey(long).length).toBeLessThanOrEqual(40);
    expect(docKey(long)).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(docKey(long)).not.toBe(docKey(`${long}x`));
  });

  it('derives the pair for every combination of presence', () => {
    const open = (data: object) => ({ data, locked: false });
    const locked = { data: null, locked: true };
    expect(pairView(undefined, undefined)).toMatchObject({ mineIn: false, theirsIn: false, open: false });
    expect(pairView<number>(open({ v: 5, at: 1 }), undefined)).toMatchObject({ mine: 5, mineIn: true, theirsIn: false, open: false });
    const waiting = pairView<number>(undefined, locked);
    expect(waiting).toMatchObject({ theirsIn: true, open: false });
    expect(waiting.theirs).toBeUndefined();
    expect(pairView<number>(open({ v: 5, at: 1 }), open({ v: 7, at: 2 }))).toMatchObject({ mine: 5, theirs: 7, open: true });
    const voided = pairView<number>(open({ void: true, at: 1 }), open({ v: 7, at: 2 }));
    expect(voided).toMatchObject({ mineVoid: true, theirs: 7, open: true });
    expect(voided.mine).toBeUndefined();
  });
});

describe('bests behind a seal', () => {
  const day = { today: '2026-12-25', challengeOpen: false };
  const pair = (open: boolean, theirsIn: boolean) => ({ open, theirsIn });
  it('reads the scope', () => {
    expect(holdTarget('c.abc')).toEqual({ kind: 'challenge', id: 'abc' });
    expect(holdTarget('d.2026-12-25')).toEqual({ kind: 'daily', raftDay: '2026-12-25' });
    expect(holdTarget('x.1')).toBeUndefined();
    expect(holdTarget('')).toBeUndefined();
  });
  it('is sealed until the pair opens, the challenge closes or the day is over', () => {
    const c = holdTarget('c.abc');
    expect(stillSealed(c, pair(false, true), day)).toBe(true);
    expect(stillSealed(c, pair(false, false), { ...day, challengeOpen: true })).toBe(true); // the entry is on its way
    expect(stillSealed(c, pair(false, false), day)).toBe(false);
    expect(stillSealed(c, pair(true, true), { ...day, challengeOpen: true })).toBe(false);
    const on = (raftDay: string, theirsIn: boolean) => stillSealed(holdTarget(`d.${raftDay}`), pair(false, theirsIn), day);
    expect([on('2026-12-25', false), on('2026-12-25', true), on('2026-12-24', true), on('2026-12-24', false), on('2026-12-22', true)])
      .toEqual([true, true, true, false, false]);
  });
  it('waits a little longer for me to open the shells, but never for good', () => {
    const f = { seen: false, today: '2026-12-25', now: 10 * 86_400_000 };
    const days = ['2026-12-25', '2026-12-23', '2026-12-22'].map((d) => unopened(holdTarget(`d.${d}`), true, f));
    expect(days).toEqual([true, true, false]);
    const c = holdTarget('c.abc');
    expect(unopened(c, true, { ...f, closedAt: 9 * 86_400_000 })).toBe(true);
    expect(unopened(c, true, { ...f, closedAt: 6 * 86_400_000 })).toBe(false);
    expect(unopened(c, true, { ...f, closedAt: 9 * 86_400_000, seen: true })).toBe(false);
    expect(unopened(c, false, f)).toBe(false); // somebody never dipped: there is no reveal to spoil
  });
  it('puts both together for one reader', () => {
    const both = { ...pairView(undefined, undefined), open: true, mineIn: true, theirsIn: true, mine: {}, theirs: {} };
    const f = { pair: both, reader: 'me', today: '2026-12-25', now: 10 * 86_400_000 };
    const duel = { status: 'revealed' as const, closedAt: f.now - 1000 };
    expect(heldBack(undefined, f)).toBe(false);
    expect(heldBack('c.abc', { ...f, duel })).toBe(true);
    expect(heldBack('c.abc', { ...f, duel: { ...duel, seen: { jo: true } } })).toBe(true); // they opened it, I have not
    expect(heldBack('c.abc', { ...f, duel: { ...duel, seen: { me: true } } })).toBe(false);
    expect(heldBack('c.abc', { ...f, duel: { status: 'revealed' } })).toBe(false); // closed, nobody knows when: long ago
    expect(heldBack('c.abc', { ...f, duel: { status: 'open' } })).toBe(true); // both in, about to close
    expect(heldBack('c.abc', f)).toBe(false); // pruned
    expect(heldBack('d.2026-12-25', { ...f, day: { seen: { jo: true } } })).toBe(true);
    expect(heldBack('d.2026-12-25', { ...f, day: { seen: { me: true } } })).toBe(false);
    expect(heldBack('d.2026-12-24', { ...f, pair: { ...both, theirs: undefined, theirsVoid: true } })).toBe(false);
  });
  it('shows the best before it meanwhile', () => {
    const doc = { score: 9, at: 2, comfort: 'calm' as const, prev: { score: 5, at: 1, comfort: 'choppy' as const } };
    expect(shownBest(doc, 'jo', true)).toEqual({ memberId: 'jo', score: 5, at: 1, comfort: 'choppy' });
    expect(shownBest(doc, 'jo', false)).toMatchObject({ score: 9, comfort: 'calm' });
    expect(shownBest({ score: 9 }, 'jo', true)).toBeUndefined();
    expect(shownBest({ runs: 2 } as object, 'jo', false)).toBeUndefined();
  });
});

describe('kelp tug', () => {
  const weeks = (docs: Record<string, WeekDoc>) => (id: string) => docs[id];
  const view = (docs: Record<string, WeekDoc>) => weekView(weeks(docs), 'w2', 'w1', 'me', 'you');

  it('pulls towards more knots, at most seven', () => {
    expect(view({})).toMatchObject({ myKnots: 0, partnerKnots: 0, pull: 0, together: 0, togetherFull: false });
    expect(view({ 'w2.me': { knots: 3 }, 'w2.you': { knots: 5 } }).pull).toBe(-2);
    expect(view({ 'w2.me': { knots: 12 }, 'w2.raft': { together: 7 } })).toMatchObject({ myKnots: 12, pull: 7, togetherFull: true });
  });

  it('names last week\'s captain', () => {
    expect(view({}).captainLastWeek).toBeUndefined();
    expect(view({ 'w1.me': { knots: 2 }, 'w1.you': { knots: 1 } }).captainLastWeek).toBe('me');
    expect(view({ 'w1.you': { knots: 1 } }).captainLastWeek).toBe('you');
    expect(view({ 'w1.raft': { together: 1 } }).captainLastWeek).toBe('tie');
  });

  it('moves one rivalry counter and one weekly counter per outcome', () => {
    const gameId = 'arcade-cairn' as const;
    expect(outcomeIncs({ gameId, kind: 'versus', winner: 'you' }, 'w2')).toEqual([
      { table: 'rivalry', id: 'arcade-cairn.you', field: 'wins' }, { table: 'weeks', id: 'w2.you', field: 'knots' },
    ]);
    expect(outcomeIncs({ gameId, kind: 'versus', winner: 'tie' }, 'w2').map((i) => i.field)).toEqual(['ties', 'together']);
    expect(outcomeIncs({ gameId, kind: 'coop' }, 'w2').map((i) => i.field)).toEqual(['coop', 'together']);
    const docs: Record<string, RivalryDoc> = { 'arcade-cairn.me': { wins: 2 }, 'arcade-cairn.raft': { ties: 1, coop: 4 } };
    expect(rivalryView((id) => docs[id], gameId, 'me', 'you')).toEqual({ myWins: 2, partnerWins: 0, ties: 1, coopWins: 4 });
  });
});
