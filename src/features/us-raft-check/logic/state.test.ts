import { describe, expect, it } from 'vitest';
import type { PairLike } from '../types';
import { DAY, HOUR, ME, NOW, WEEK, YOU, check, half, own, pair, room } from './fixtures';
import { WEEK_MS } from './ids';
import {
  ROOM_IDLE_MS, carve, completedAt, countsForPearls, homeState, isActiveRoom, isComplete, logEntries, notchPattern, notchesOf, sectionsOf, wishes,
} from './state';

const pairs = (o: Record<string, PairLike> = {}): Map<string, PairLike> => new Map(Object.entries(o));
const home = (checks: ReturnType<typeof own>[], p: Record<string, PairLike> = {}, hasDraft = false) =>
  homeState({ checks, pairs: pairs(p), me: ME, partner: YOU, now: NOW, week: WEEK, hasDraft });

describe('homeState', () => {
  const done = own('2026-W52-1', NOW - DAY, NOW - DAY);
  const doneP = { '2026-W52-1': pair.revealed() };
  const waiting = own('2026-W52-2', NOW - HOUR);
  const waitingP = { '2026-W52-2': pair.mineOnly() };
  const answer = own('2026-W52-3', undefined, NOW - HOUR);
  const answerP = { '2026-W52-3': pair.theirsOnly() };
  const ready = own('2026-W52-4', NOW, NOW);
  const readyP = { '2026-W52-4': pair.both() };

  it('walks down the table one row at a time', () => {
    const here = room('2026-W52-r1');
    const breather = room('2026-W52-r1', { breather: { backAt: NOW + HOUR } });
    const all = [done, waiting, answer, ready];
    const p = { ...doneP, ...waitingP, ...answerP, ...readyP };
    expect(home([...all, breather], p, true)).toMatchObject({ kind: 'breather' });
    expect(home([...all, here], p, true)).toMatchObject({ kind: 'room-here' });
    expect(home([...all, room('2026-W52-r1', { host: YOU })], p, true)).toMatchObject({ kind: 'room-there' });
    expect(home(all, p, true)).toMatchObject({ kind: 'ready', check: { id: ready.id } });
    expect(home([done, waiting, answer], p, true)).toMatchObject({ kind: 'answer', check: { id: answer.id } });
    expect(home([done, waiting], p, true)).toEqual({ kind: 'resume' });
    expect(home([done, waiting], p)).toMatchObject({ kind: 'waiting' });
    expect(home([done], p)).toMatchObject({ kind: 'done' });
    expect(home([])).toEqual({ kind: 'fresh' });
  });
  it('does not call a pair ready before it is in sync', () => {
    expect(home([ready], { [ready.id]: { ...pair.both(), waiting: 'sync' } })).toEqual({ kind: 'fresh' });
  });
  it('trusts the halves over a lagging `at`', () => {
    expect(home([answer], { [answer.id]: pair.both() })).toMatchObject({ kind: 'ready' });
    expect(home([own('2026-W52-1')], { '2026-W52-1': pair.mineOnly() })).toMatchObject({ kind: 'waiting' });
  });
  it('stops waiting after a week, forgets last week, and ignores removed checks', () => {
    expect(home([own('2026-W51-1', NOW - WEEK_MS - 1)], { '2026-W51-1': pair.mineOnly() })).toEqual({ kind: 'fresh' });
    expect(home([own('2026-W51-1', NOW - 5 * DAY, NOW - 5 * DAY)], { '2026-W51-1': pair.revealed() })).toEqual({ kind: 'fresh' });
    expect(home([{ ...ready, data: { ...ready.data, deletedAt: NOW } }], readyP)).toEqual({ kind: 'fresh' });
  });
  it('leaves documents from a newer app alone', () => {
    expect(home([check('2026-W52-l1', { mode: 'live', room: room('x').data.room })])).toEqual({ kind: 'fresh' });
  });
});

describe('sessions', () => {
  it('are active for twelve hours after the last tap, or after the breather ends', () => {
    expect(isActiveRoom(room('2026-W52-r1', { lastAt: NOW - ROOM_IDLE_MS + 1 }), NOW)).toBe(true);
    expect(isActiveRoom(room('2026-W52-r1', { lastAt: NOW - ROOM_IDLE_MS }), NOW)).toBe(false);
    expect(isActiveRoom(room('2026-W52-r1', { lastAt: NOW - 20 * HOUR, breather: { backAt: NOW - HOUR } }), NOW)).toBe(true);
    expect(isActiveRoom(room('2026-W52-r1', { endedAt: NOW, endedHow: 'finished' }), NOW)).toBe(false);
  });
  it('count as finished only when both held', () => {
    expect(isComplete(room('2026-W52-r1', { endedAt: NOW, endedHow: 'finished', together: true }))).toBe(true);
    expect(isComplete(room('2026-W52-r1', { endedAt: NOW, endedHow: 'finished', together: false }))).toBe(false);
    expect(isComplete(room('2026-W52-r1', { endedAt: NOW, endedHow: 'set-aside' }))).toBe(false);
  });
});

describe('countsForPearls', () => {
  const done = (ms: number) => room('2026-W52-r1', { startedAt: NOW - ms, endedAt: NOW, endedHow: 'finished', together: true });
  it('needs two minutes side by side', () => {
    expect(countsForPearls(done(119_000))).toBe(false);
    expect(countsForPearls(done(120_000))).toBe(true);
  });
  it('needs both halves within a week of each other', () => {
    const apart = (ms: number) => countsForPearls(own('2026-W51-1', NOW, NOW - ms), pair.revealed());
    expect(apart(WEEK_MS)).toBe(true);
    expect(apart(WEEK_MS + 1)).toBe(false);
    expect(countsForPearls(own('2026-W51-1', NOW), pair.mineOnly())).toBe(false);
  });
});

describe('wishes', () => {
  const mine = half({ ask: { currents: ['held'], line: 'Tea' } });
  const theirs = half({ ask: { currents: ['carried', 'given-room'] } });
  const c = own('2026-W52-1', NOW - DAY, NOW - HOUR);
  it("hides an unopened partner's ask", () => {
    expect(wishes([c], pairs({ [c.id]: pair.both(mine, theirs) }), ME, YOU, NOW).map((w) => w.by)).toEqual([ME]);
    expect(wishes([c], pairs({ [c.id]: pair.revealed(mine, theirs) }), ME, YOU, NOW).map((w) => w.by)).toEqual([YOU, ME]);
  });
  it('shows a letter I have read', () => {
    const letter: PairLike = { ...pair.theirsOnly(theirs), seenAt: NOW };
    expect(wishes([own('2026-W52-1', undefined, NOW - 4 * DAY)], pairs({ '2026-W52-1': letter }), ME, YOU, NOW)).toMatchObject([{ by: YOU }]);
  });
  it('comes from the newest check only and goes after seven days', () => {
    const later = room('2026-W52-r1', { endedAt: NOW, endedHow: 'finished', together: true }, { sides: { [YOU]: { ask: { currents: [], line: 'A walk' } } } });
    const p = pairs({ [c.id]: pair.revealed(mine, theirs, NOW - HOUR) });
    expect(wishes([c, later], p, ME, YOU, NOW)).toEqual([{ by: YOU, ask: { currents: [], line: 'A walk' }, checkId: later.id }]);
    expect(wishes([c], p, ME, YOU, NOW - HOUR + WEEK_MS)).toHaveLength(2);
    expect(wishes([c], p, ME, YOU, NOW - HOUR + WEEK_MS + 1)).toEqual([]);
  });
  it('has nothing to show for an empty ask', () => {
    expect(wishes([c], pairs({ [c.id]: pair.revealed(half({ ask: { currents: [], line: ' ' } })) }), ME, YOU, NOW)).toEqual([]);
  });
});

describe('the paddle', () => {
  it('never loses a notch when a check is removed', () => {
    const a = own('2026-W51-1', NOW - 8 * DAY, NOW - 8 * DAY);
    const b = room('2026-W52-r1', { endedAt: NOW, endedHow: 'finished', together: true });
    const p = pairs({ [a.id]: pair.revealed() });
    expect(notchesOf([b, a], p)).toEqual([a.id, b.id]);
    const gone = [a, b].map((c) => ({ ...c, data: { ...c.data, deletedAt: NOW } }));
    expect(notchesOf(gone, pairs())).toEqual([a.id, b.id]);
  });
  it('carves the same notch on both phones, and folds old ones into rings', () => {
    expect(notchPattern('2026-W52-1')).toEqual(notchPattern('2026-W52-1'));
    const ids = Array.from({ length: 49 }, (_, i) => `2026-W01-${i + 1}`);
    expect(carve(ids.slice(0, 24))).toMatchObject({ rings: 0 });
    expect(carve(ids.slice(0, 35)).rings).toBe(0);
    expect(carve(ids.slice(0, 36)).rings).toBe(1);
    expect(carve(ids)).toMatchObject({ rings: 2, drawn: ids.slice(-24) });
  });
});

describe('sections', () => {
  it('assembles a Quick and a Standard half without empty slots', () => {
    const c = own('2026-W52-1', NOW, NOW);
    const p = pair.revealed(
      half({ thanks: { id: 't', text: 'Soup' }, week: { q: 'Which day?', text: 'Busy' } }),
      half({ length: 'standard', well: { text: 'Laughed' }, week: { q: 'Which day?', text: 'Free' }, hasTopic: true, plan: 'Pancakes' }),
    );
    const s = sectionsOf(c, p, ME, YOU);
    expect(s.map((x) => [x.kind, x.voices.map((v) => v.by)])).toEqual([['thanks', [ME]], ['well', [YOU]], ['week', [YOU, ME]], ['topic', [YOU]], ['plan', [YOU]]]);
    expect(s[2]).toMatchObject({ nudge: 'Which day?', voices: [{ text: 'Free' }, { text: 'Busy' }] });
    expect(s[2].voices[0]).not.toHaveProperty('q');
  });
  it('keeps each nudge with its own words when they differ', () => {
    const p = pair.revealed(half({ well: { q: 'A', text: 'x' } }), half({ well: { q: 'B', text: 'y' } }));
    expect(sectionsOf(own('2026-W52-1', NOW, NOW), p, ME, YOU)[0]).toEqual({ kind: 'well', voices: [{ by: YOU, text: 'y', q: 'B' }, { by: ME, text: 'x', q: 'A' }] });
  });
});

describe('logEntries', () => {
  const secret = half({ length: 'standard', hasTopic: true, thanks: { id: 't1', text: 'thanks-text' }, plan: 'Pancakes' });
  it('contains no topic data and no sign of one', () => {
    const r = room('2026-W52-r1', { length: 'standard', endedAt: NOW, endedHow: 'finished', together: true, beat: 'close' }, { shared: { plan: 'Walk' } });
    const log = logEntries([own('2026-W52-1', NOW, NOW), r], pairs({ '2026-W52-1': pair.revealed(secret, secret) }), ME, YOU, NOW);
    expect(log).toHaveLength(2);
    expect(JSON.stringify(log)).not.toMatch(/topic/i);
    expect(JSON.stringify(log)).not.toContain('thanks-text');
  });
  it('lists single letters by whose they are, and nothing that is still closed', () => {
    const log = logEntries(
      [own('2026-W52-1', undefined, NOW), own('2026-W52-2', NOW), own('2026-W51-1', NOW - 5 * DAY), own('2026-W50-1', undefined, NOW - 9 * DAY)],
      pairs({
        '2026-W52-1': pair.theirsOnly(), '2026-W52-2': pair.mineOnly(),
        '2026-W51-1': { ...pair.mineOnly(), mine: { body: half(), sealedAt: NOW, openToPartner: 'lapsed' } }, '2026-W50-1': pair.theirsOnly(secret),
      }), ME, YOU, NOW);
    expect(log.map((e) => [e.id, 'half' in e && e.half])).toEqual([['2026-W51-1', ME], ['2026-W50-1', YOU]]);
  });
  it('leaves out sessions set aside with no notes, running ones and removed ones', () => {
    const aside = { endedAt: NOW, endedHow: 'set-aside' as const };
    const log = logEntries([
      room('2026-W52-r1', aside), room('2026-W52-r2', aside, { shared: { week: 'Bins' } }), room('2026-W52-r3'),
      room('2026-W52-r4', { lastAt: NOW - 2 * DAY }, { sides: { [ME]: { well: { text: 'Sun' } } } }), room('2026-W52-r5', { endedAt: NOW, endedHow: 'finished' }, { deletedAt: NOW }),
    ], pairs(), ME, YOU, NOW);
    expect(log.map((e) => e.id)).toEqual(['2026-W52-r2', '2026-W52-r4']);
  });
  it('previews the plan, then what went well, then a wish', () => {
    const row = (b: ReturnType<typeof half>) => logEntries([own('2026-W52-1', NOW, NOW)], pairs({ '2026-W52-1': pair.revealed(b) }), ME, YOU, NOW)[0];
    expect(row(half({ plan: 'P', well: { text: 'W' } }))).toMatchObject({ preview: { text: 'P' } });
    expect(row(half({ well: { text: 'W' }, ask: { currents: ['held'] } }))).toMatchObject({ preview: { text: 'W' } });
    expect(row(half({ ask: { currents: ['held'] } }))).toMatchObject({ preview: { ask: { currents: ['held'] } } });
    expect(row(half())).toMatchObject({ preview: null });
  });
  it('says so when a newer app wrote the check', () => {
    expect(logEntries([check('2026-W52-l1', { mode: 'live' })], pairs(), ME, YOU, NOW)).toEqual([{ id: '2026-W52-l1', at: 0, unreadable: true }]);
    expect(completedAt(own('2026-W52-1', 5, 9))).toBe(9);
  });
});
