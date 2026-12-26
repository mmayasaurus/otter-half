import { describe, expect, it } from 'vitest';
import { highRoll } from './fixtures/highRoll';
import { ID, ROBIN, SAM, T0, commit, newDoc, playAll } from './fixtures/match';
import { CARD_BASE, peekDraw } from './fixtures/peekDraw';
import { both, pebbles } from './fixtures/pebbles';
import {
  awaiting, buildIndex, buildLastRun, classifyConflict, fitId, isTableMatch, pickFirstSeat, planCommit, readRunEvents, readState, turnId, unseenPart,
} from './machine';
import { compareSummaries, summarize, tidyPlan } from './matches.logic';
import { isSealed } from './seal';
import type { IndexDoc, LastRun, TableEvent } from './types';

const take = (n: number) => ({ take: n });

describe('a new match', () => {
  it('is a valid envelope with an empty log', () => {
    const doc = newDoc(pebbles, { pile: 9 }, { stake: `  ${'tea '.repeat(40)}`, rulesName: ' ', tags: {} });
    expect(isTableMatch(doc)).toBe(true);
    expect(doc).toMatchObject({ v: 1, game: 'table-four-in-a-row', turn: 0, moveCount: 0, status: 'active', seriesId: ID, seriesGame: 1, rematchId: null });
    expect(doc.table).toMatchObject({ v: 3, commitNo: 0, toMove: 0, liveBy: {}, lastRun: null, seen: {}, scores: [0, 0] });
    expect(doc.table.stake!.length).toBeLessThanOrEqual(60);
    expect(doc.table).not.toHaveProperty('rulesName');
    expect(doc.table).not.toHaveProperty('tags');
    expect(awaiting(doc)).toEqual([SAM]);
  });
  it('lets the loser of the last game start, or the other starter after a draw', () => {
    const win = { outcome: { kind: 'win', winner: 1, reason: '' }, firstSeat: 0 } as const;
    expect(pickFirstSeat(undefined, 's', win)).toBe(0);
    expect(pickFirstSeat('loser-starts', 's', { outcome: { kind: 'draw', reason: '' }, firstSeat: 0 })).toBe(1);
    expect(pickFirstSeat(1, 's', win)).toBe(1);
    const flips = Array.from({ length: 200 }, (_, i) => pickFirstSeat('random', `s${i}`, win));
    expect(flips.filter((f) => f === 1).length).toBeGreaterThan(70);
    expect(flips.filter((f) => f === 0).length).toBeGreaterThan(70);
  });
});

describe('a commit', () => {
  it('numbers its steps, counts the member and passes the turn', () => {
    const p = commit(newDoc(pebbles, { pile: 9 }), pebbles, SAM, take(2), { note: `  ${'x'.repeat(100)} ` });
    expect(p.doc.table).toMatchObject({ commitNo: 1, toMove: 1, liveBy: { [SAM]: 1 }, seen: { [SAM]: 1 }, scores: [2, 0] });
    expect(p.doc).toMatchObject({ turn: 1, moveCount: 1, updatedAt: T0 + 1000, state: { line: '2 – 0' } });
    expect(p.turns).toEqual([{ matchId: ID, n: 1, seat: 0, by: SAM, move: '2', at: T0 + 1000, note: 'x'.repeat(80) }]);
    expect(p.flippedTo).toEqual([ROBIN]);
    expect(p.finished).toBe(false);
  });
  it('flips once for several commits in a row', () => {
    let doc = newDoc(pebbles, { pile: 20, again: 1 });
    const flips: string[] = [];
    for (const n of [1, 1, 2]) {
      const p = commit(doc, pebbles, SAM, take(n));
      flips.push(...p.flippedTo);
      doc = p.doc;
    }
    expect(flips).toEqual([ROBIN]);
    expect(doc.table.lastRun).toMatchObject({ by: SAM, from: 1, to: 3 });
  });
  it('plays forced follow-ups in the same plan, for members who allow it', () => {
    const doc = newDoc(pebbles, { pile: 20, blocks: 3 });
    const on = commit(doc, pebbles, SAM, take(3));
    expect(on.turns.map((t) => [t.n, t.seat, t.by, t.move, t.auto])).toEqual([[1, 0, SAM, '3', undefined], [2, 1, ROBIN, '0', true]]);
    expect(on.doc.table).toMatchObject({ commitNo: 2, toMove: 0, liveBy: { [SAM]: 1 } });
    expect(on.flippedTo).toEqual([]);
    expect(on.doc.table.back).toMatchObject({ from: 1, to: 2 });
    const off = commit(doc, pebbles, SAM, take(3), { autoForced: (m) => m !== ROBIN });
    expect(off.turns).toHaveLength(1);
    expect(off.flippedTo).toEqual([ROBIN]);
  });
  it('says why a move is refused and writes nothing', () => {
    const doc = newDoc(pebbles, { pile: 9 });
    const ctx = { matchId: ID, now: T0, autoForced: () => true };
    expect(planCommit(doc, pebbles, SAM, take(7), ctx)).toEqual({ error: 'illegal', message: 'Take one, two or three pebbles.' });
    expect(planCommit(doc, pebbles, ROBIN, take(1), ctx, { partner: 'Sam' })).toEqual({ error: 'not-your-turn', message: "Hold on — it's Sam's go." });
    expect(planCommit(doc, pebbles, 'm-nobody', take(1), ctx)).toMatchObject({ error: 'not-your-turn' });
    expect(planCommit({ ...doc, status: 'finished' }, pebbles, SAM, take(1), ctx)).toMatchObject({ error: 'over' });
    expect(planCommit({ ...doc, table: { ...doc.table, shelvedBy: SAM } }, pebbles, SAM, take(1), ctx)).toMatchObject({ error: 'shelved' });
  });
  it('drops an open request and removes the undo snapshot when it reveals something', () => {
    const doc = newDoc(peekDraw, {});
    const asked = { ...doc, table: { ...doc.table, ask: { kind: 'draw' as const, by: ROBIN, at: 1, n: 0 } } };
    const p = commit(asked, peekDraw, SAM, { t: 'draw' });
    expect(p.doc.table).not.toHaveProperty('ask');
    expect(p.doc.table).not.toHaveProperty('back');
    const q = commit(p.doc, peekDraw, ROBIN, { t: 'stop' });
    expect(q.doc.table.back).toMatchObject({ from: 2, to: 2, by: ROBIN });
    expect(q.doc.table.back!.game).toEqual(p.doc.table.game);
  });
  it('finishes the match with the result in the envelope', () => {
    const p = commit(playAll(newDoc(pebbles, { pile: 5 }), pebbles, [[SAM, take(3)]]), pebbles, ROBIN, take(2));
    expect(p).toMatchObject({ finished: true, flippedTo: [], outcome: { kind: 'win', winner: 1, reason: 'last pebble' } });
    expect(p.doc).toMatchObject({ status: 'finished', turn: null, finishedAt: T0 + 1000, result: { winner: 1, reason: 'last pebble', scores: [3, 2] } });
    expect(p.doc.table).not.toHaveProperty('back');
  });
  it('records a draw when an engine leaves nobody to move', () => {
    const broken = { ...pebbles, outcome: () => null };
    const p = commit(newDoc(pebbles, { pile: 2 }), broken, SAM, take(2));
    expect(p.outcome).toEqual({ kind: 'draw', reason: 'no-moves' });
  });
  it('gives the same dice whatever happened in between', () => {
    const doc = newDoc(highRoll, { sides: 6 });
    const none = { autoForced: () => false };
    const again = JSON.parse(JSON.stringify(doc));
    expect(commit(doc, highRoll, SAM, { t: 'roll' }, none).events).toEqual(commit(again, highRoll, SAM, { t: 'roll' }, none).events);
  });
  it('refuses states that JSON cannot hold in development', () => {
    const doc = newDoc(pebbles, { pile: 9 });
    const leaky = { ...pebbles, apply: () => ({ state: { pile: NaN }, events: [] }) };
    expect(() => commit(doc, leaky as never, SAM, take(1))).toThrow('must be plain JSON');
    const huge = { ...pebbles, apply: () => ({ state: { pile: 1, x: 'x'.repeat(50_000) }, events: [] }) };
    expect(() => commit(doc, huge as never, SAM, take(1))).toThrow('limit');
  });
});

describe('hidden games', () => {
  it('store only sealed values, and read them back', () => {
    const doc = playAll(newDoc(peekDraw, {}), peekDraw, [[SAM, { t: 'draw' }], [ROBIN, { t: 'draw' }]]);
    expect(isSealed(doc.table.game)).toBe(true);
    expect(isSealed(doc.table.lastRun!.events)).toBe(true);
    const text = JSON.stringify(doc);
    expect(text).not.toContain('hands');
    expect(text).not.toContain('stock');
    expect((readState(peekDraw, doc, ID) as { hands: number[][] }).hands[1]![0]).toBeGreaterThanOrEqual(CARD_BASE);
    expect(readRunEvents(doc.table.lastRun!, ID)[0]).toMatchObject({ t: 'draw', seat: 1 });
  });
});

describe('lastRun', () => {
  const step = (n: number, count = 1) => ({ n, events: Array.from({ length: count }, (_, i): TableEvent => ({ t: 'e', n, i })) });
  const base = { seat: 0 as const, by: SAM, at: 1 };

  it('grows within a run and restarts on a flip', () => {
    const a = buildLastRun(null, { ...base, steps: [step(4)], note: 'hi' });
    const b = buildLastRun(a, { ...base, steps: [step(5), step(6, 2)], at: 2 });
    expect(b).toMatchObject({ from: 4, to: 6, at: 2, note: 'hi', steps: [[4, 1], [5, 1], [6, 2]] });
    expect(b.events).toHaveLength(4);
    expect(buildLastRun(b, { ...base, by: ROBIN, seat: 1, steps: [step(7)] })).toMatchObject({ by: ROBIN, from: 7, to: 7, steps: [[7, 1]] });
  });
  it('keeps the newest 60 events', () => {
    const a = buildLastRun(null, { ...base, steps: [step(1, 30), step(2, 30)] });
    expect(a.truncated).toBeUndefined();
    const b = buildLastRun(a, { ...base, steps: [step(3)] });
    expect(b.truncated).toBe(true);
    expect(b.events).toHaveLength(60);
    expect(b.events[0]).toMatchObject({ n: 1, i: 1 });
    expect(b.steps).toEqual([[1, 29], [2, 30], [3, 1]]);
    const c = buildLastRun(b, { ...base, steps: [step(4, 45)] });
    expect(c.steps).toEqual([[2, 14], [3, 1], [4, 45]]);
  });
  it('replays only what a phone has not watched', () => {
    const run = buildLastRun(null, { ...base, steps: [step(4), step(5, 2), step(6)] }) as LastRun;
    const events = run.events as TableEvent[];
    expect(unseenPart(run, events, 0)).toMatchObject({ from: 4, events });
    expect(unseenPart(run, events, 5).from).toBe(6);
    expect(unseenPart(run, events, 4).events.map((e) => e.n)).toEqual([5, 5, 6]);
  });
});

describe('conflicts', () => {
  const base = commit(newDoc(pebbles, { pile: 9 }), pebbles, SAM, take(1)).doc;
  const with_ = (t: object, d: object = {}) => ({ ...base, ...d, table: { ...base.table, ...t } });

  it('retries over seen markers and other harmless changes', () => {
    expect(classifyConflict(base, with_({ seen: { [ROBIN]: 1 } }, { rematchId: 'x' }))).toBe('benign');
  });
  it('gives up when the game moved on', () => {
    expect(classifyConflict(base, undefined)).toBe('stale');
    expect(classifyConflict(base, with_({ commitNo: 2 }))).toBe('stale');
    expect(classifyConflict(base, with_({ shelvedBy: SAM }))).toBe('stale');
    expect(classifyConflict(base, with_({}, { status: 'finished' }))).toBe('stale');
    expect(classifyConflict(base, with_({ ask: { kind: 'draw', by: SAM, at: 1, n: 1 } }))).toBe('stale');
    expect(classifyConflict(base, with_({ toMove: 0, lastRun: null }))).toBe('stale'); // taken back: same number, other position
  });
  it('retries when both may move at once', () => {
    const open = newDoc(both, {});
    expect(classifyConflict(open, commit(open, both, ROBIN, { v: 1 }).doc)).toBe('simultaneous');
  });
});

describe('ids and lists', () => {
  it('fits any id into the limit and keeps different ones apart', () => {
    expect(fitId('abc-r2')).toBe('abc-r2');
    const long = [fitId(`${'a'.repeat(90)}1`), fitId(`${'a'.repeat(90)}2`)];
    expect(long[0]).not.toBe(long[1]);
    for (const id of long) expect(turnId(id, 9999)).toMatch(/^[A-Za-z0-9._-]{1,80}$/);
    expect(turnId('m', 7)).toBe('m.0007');
  });
  it('builds a row, sorts it and flags a quiet match', () => {
    const day = 86_400_000;
    const mine = commit(newDoc(pebbles, { pile: 9 }), pebbles, SAM, take(1)).doc;
    const row = buildIndex(mine, null);
    expect(row).toMatchObject({ awaiting: [ROBIN], movedAt: T0 + 1000, commitNo: 1, scores: [1, 0] });
    expect(summarize('a', row, ROBIN, T0 + 13 * day)).toMatchObject({ myTurn: true, quiet: false, status: 'active' });
    expect(summarize('a', row, ROBIN, T0 + 15 * day)).toMatchObject({ quiet: true, status: 'active' });
    expect(summarize('a', { ...row, keptAt: T0 + 10 * day }, ROBIN, T0 + 15 * day).quiet).toBe(false);
    expect(summarize('a', { ...row, shelvedBy: SAM }, ROBIN, T0 + 90 * day).quiet).toBe(false);
    const list = [
      summarize('done', { ...row, status: 'finished', awaiting: [], finishedAt: T0 + 9 * day }, SAM, T0),
      summarize('shelf', { ...row, shelvedBy: SAM, awaiting: [] }, SAM, T0),
      summarize('theirs', { ...row, movedAt: T0 + 5 * day }, SAM, T0),
      summarize('mine', { ...row, awaiting: [SAM] }, SAM, T0),
      summarize('off', { ...row, status: 'abandoned', awaiting: [], finishedAt: T0 + 10 * day }, SAM, T0),
    ];
    expect(list.sort(compareSummaries).map((m) => m.matchId)).toEqual(['mine', 'theirs', 'shelf', 'off', 'done']);
  });
  it('tidies old finished matches, a few at a time', () => {
    const day = 86_400_000;
    const now = T0 + 100 * day;
    const row = (over: Partial<IndexDoc>): IndexDoc => ({
      game: 'table-chess', mode: 'partner', players: [SAM, ROBIN], awaiting: [], status: 'finished', startedAt: 0, movedAt: T0, finishedAt: T0, commitNo: 3, ...over,
    });
    const turnIds = Array.from({ length: 50 }, (_, i) => turnId('long', i + 1));
    expect(tidyPlan([{ matchId: 'a', data: row({}), turnIds: ['a.0001', 'a.0002'] }], now)).toEqual([
      { coll: 'table-chess.turns', id: 'a.0002' }, { coll: 'table-chess.turns', id: 'a.0001' },
      { coll: 'table-chess.matches', id: 'a' }, { coll: 'table-core-kit.index', id: 'a' },
    ]);
    const first = tidyPlan([{ matchId: 'long', data: row({}), turnIds }], now);
    expect(first).toHaveLength(40);
    expect(first.every((d) => d.coll === 'table-chess.turns')).toBe(true);
    expect(tidyPlan([{ matchId: 'long', data: row({}), turnIds: turnIds.slice(0, 10) }], now)).toHaveLength(12);
    expect(tidyPlan([
      { matchId: 'open', data: row({ status: 'active' }), turnIds: [] },
      { matchId: 'new', data: row({ finishedAt: now - 59 * day }), turnIds: [] },
    ], now)).toEqual([]);
    expect(tidyPlan([{ matchId: 'lost', data: row({ finishedAt: now }), turnIds: [], missing: true }], now)).toEqual([{ coll: 'table-core-kit.index', id: 'lost' }]);
    // a row whose match is gone goes too, even when it says the match is being played
    expect(tidyPlan([{ matchId: 'ghost', data: row({ status: 'active' }), turnIds: [], missing: true }], now)).toEqual([{ coll: 'table-core-kit.index', id: 'ghost' }]);
  });
});
