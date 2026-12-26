import { describe, expect, it } from 'vitest';
import type { Length, RoomState } from '../types';
import { HOUR, ME, NOW, YOU, own, room } from './fixtures';
import { beatsFor, holderOf, isCalmBeat, limitOf, newRoom, nextFirstUp, ringFill, roomPatch, roomReduce, sameTimeTomorrow, seats, stepOf, stepsOf } from './room';
import type { RoomAction } from './room';

const M = [ME, YOU] as const;
const turn = (i: number) => [`topic.${i}.speak`, `topic.${i}.echo`, `topic.${i}.after`];
const start = (length: Length = 'standard', more: Partial<RoomState> = {}): RoomState => ({ ...newRoom(ME, ME, length, NOW), ...more });
const run = (r: RoomState, ...actions: (RoomAction | RoomAction['type'])[]): RoomState =>
  actions.reduce((s, a, i) => roomReduce(s, (typeof a === 'string' ? { type: a } : a) as RoomAction, NOW + (i + 1) * 1000, M), r);

describe('beatsFor', () => {
  const quick = ['thanks.0', 'thanks.1', 'week', 'ask.0', 'ask.1', 'close'];
  const std = (topics: string[]) => ['thanks.0', 'thanks.1', 'well.0', 'well.1', 'week', 'gate', ...topics, 'ask.0', 'ask.1', 'plan', 'close'];
  it.each([
    [{}, []], [{ [ME]: true }, turn(0)], [{ [YOU]: true }, turn(1)], [{ [ME]: true, [YOU]: true }, [...turn(0), ...turn(1)]],
  ])('lists every beat with topics %j', (topics, turns) => {
    expect(beatsFor('standard', topics, M)).toEqual(std(turns));
    expect(beatsFor('quick', topics, M)).toEqual(quick);
  });
  it('keeps the step order of the spec', () => {
    expect(stepsOf('quick')).toEqual(['thanks', 'week', 'ask']);
    expect(stepsOf('standard')).toEqual(['thanks', 'well', 'week', 'topic', 'ask', 'plan']);
    expect(stepOf('gate')).toBe('topic');
    expect(['gate', 'topic.0.speak', 'topic.1.after'].every(isCalmBeat)).toBe(true);
    expect(['thanks.0', 'week', 'ask.1', 'close'].some(isCalmBeat)).toBe(false);
  });
});

describe('the paddle passes', () => {
  it('to alternate first speakers', () => {
    const who = (b: string) => holderOf(b, seats(YOU, M));
    expect(['thanks.0', 'thanks.1', 'well.0', 'well.1', 'topic.0.speak', 'topic.0.echo', 'topic.1.speak', 'ask.0', 'ask.1'].map(who))
      .toEqual([YOU, ME, ME, YOU, YOU, YOU, ME, ME, YOU]);
    expect(['week', 'gate', 'plan', 'close'].map(who)).toEqual([null, null, null, null]);
  });
  it('for the same time, whoever holds it', () => {
    for (const length of ['quick', 'standard', 'long'] as const) {
      for (const beat of ['thanks', 'well', 'ask']) expect(limitOf(`${beat}.0`, length)).toBe(limitOf(`${beat}.1`, length));
      for (const phase of ['speak', 'echo']) expect(limitOf(`topic.0.${phase}`, length)).toBe(limitOf(`topic.1.${phase}`, length));
    }
  });
  it('and adds up to the promised lengths', () => {
    const total = (length: Length, topics: Record<string, boolean>) => beatsFor(length, topics, M).reduce((s, b) => s + (limitOf(b, length) ?? 0), 0);
    expect(total('quick', {})).toBe(300);
    expect(total('standard', {})).toBe(750);
    expect(total('standard', { [ME]: true })).toBe(960);
    expect(total('standard', { [ME]: true, [YOU]: true })).toBe(1170);
  });
  it('takes turns between sessions', () => {
    const last = room('2026-W51-r1', { firstUp: YOU, endedAt: NOW - HOUR, endedHow: 'set-aside' });
    const before = room('2026-W50-r1', { firstUp: ME, endedAt: NOW - 200 * HOUR, endedHow: 'finished' });
    expect(nextFirstUp([before, last, own('2026-W52-1', NOW, NOW)], M, '2026-W52-r1', NOW)).toBe(ME);
    expect(nextFirstUp([before], M, '2026-W52-r1', NOW)).toBe(YOU);
    const first = nextFirstUp([], M, '2026-W52-r1', NOW);
    expect(nextFirstUp([], [YOU, ME], '2026-W52-r1', NOW)).toBe(first);
    expect(M).toContain(first);
  });
});

describe('roomReduce', () => {
  it('walks to the end one tap at a time and stops there', () => {
    const seen = [];
    let r = start('quick');
    for (let i = 0; i < 9; i++) { seen.push(r.beat); r = run(r, 'next'); }
    expect(seen).toEqual(['thanks.0', 'thanks.1', 'week', 'ask.0', 'ask.1', 'close', 'close', 'close', 'close']);
  });
  it('stamps every beat change, and does nothing on back from the first', () => {
    const r = start();
    expect(run(r, 'back')).toBe(r);
    expect(run(r, 'next')).toMatchObject({ beat: 'thanks.1', beatAt: NOW + 1000, lastAt: NOW + 1000 });
    expect(run(r, 'next', 'back').beat).toBe('thanks.0');
  });
  it('skips to the next step, past every topic turn', () => {
    const topics = { [ME]: true, [YOU]: true };
    expect(run(start(), 'skipStep').beat).toBe('well.0');
    expect(run(start('standard', { beat: 'gate', topics }), 'skipStep').beat).toBe('ask.0');
    expect(run(start('standard', { beat: 'topic.0.echo', topics }), 'skipStep').beat).toBe('ask.0');
    expect(run(start('standard', { beat: 'ask.0' }), 'skipStep').beat).toBe('plan');
  });
  it('drops to the wishes when the current topic turn is switched off', () => {
    const at = start('standard', { beat: 'topic.1.speak', topics: { [ME]: true, [YOU]: true } });
    expect(run(at, { type: 'setTopic', member: YOU, on: false }).beat).toBe('ask.0');
    expect(run(at, { type: 'setTopic', member: ME, on: false }).beat).toBe('topic.1.speak');
  });
  it('goes back to the speaker as often as needed, and forgets the count at the next turn', () => {
    const topics = { [ME]: true, [YOU]: true };
    const once = run(start('standard', { beat: 'topic.0.echo', topics }), 'again');
    expect(once).toMatchObject({ beat: 'topic.0.speak', tries: 1, beatAt: NOW + 1000 });
    const twice = run(once, 'next', 'again', 'next');
    expect(twice).toMatchObject({ beat: 'topic.0.echo', tries: 2 });
    expect(run(twice, 'next', 'next')).not.toHaveProperty('tries');
    const elsewhere = start();
    expect(run(elsewhere, 'again')).toBe(elsewhere);
  });
  it('accepts only the kind ways out during a breather', () => {
    const resting = run(start('standard', { beat: 'well.0' }), { type: 'breather', backAt: NOW + HOUR });
    expect(resting.breather).toEqual({ backAt: NOW + HOUR });
    expect(Object.keys(resting.breather ?? {})).toEqual(['backAt']);
    for (const a of ['next', 'back', 'skipStep', 'again'] as const) expect(run(resting, a)).toBe(resting);
    expect(run(resting, { type: 'finish', together: true })).toBe(resting);
    expect(run(resting, 'resume')).toMatchObject({ beat: 'well.0', beatAt: NOW + 1000 });
    expect(run(resting, 'resume')).not.toHaveProperty('breather');
    expect(run(resting, 'toAsk')).toMatchObject({ beat: 'ask.0' });
    expect(run(resting, 'toAsk')).not.toHaveProperty('breather');
    expect(run(resting, 'setAside')).toMatchObject({ endedHow: 'set-aside' });
    expect(run(resting, { type: 'breather', backAt: NOW + 2 * HOUR }).breather?.backAt).toBe(NOW + 2 * HOUR);
  });
  it.each([['finish', true], ['finish', false], ['setAside', undefined]] as const)('%s(%s) leaves no trace of a topic', (type, together) => {
    const r = start('standard', { beat: 'topic.0.after', topics: { [ME]: true }, tries: 2 });
    const done = run(r, (type === 'finish' ? { type, together } : { type }) as RoomAction);
    expect(JSON.stringify(done)).not.toMatch(/topic|tries/);
    expect(done).toMatchObject({ beat: 'close', endedAt: NOW + 1000 });
    expect(done.together).toBe(together);
    expect(roomPatch(r, done)).toMatchObject({ topics: null, tries: null, beat: 'close' });
    expect(run(done, 'next')).toBe(done);
  });
});

describe('time', () => {
  it('fills the ring and stays full', () => {
    const r = start('quick');
    expect(ringFill(r, NOW)).toBe(0);
    expect(ringFill(r, NOW + 22_500)).toBe(0.5);
    expect(ringFill(r, NOW + HOUR)).toBe(1);
    expect(ringFill({ ...r, beat: 'close' }, NOW)).toBeNull();
  });
  it('keeps the clock reading across a daylight-saving change', () => {
    const clock = (t: number) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', dateStyle: 'short', timeStyle: 'short' }).format(t);
    const spring = Date.UTC(2027, 2, 27, 20, 40); // the clocks go forward that night
    expect(clock(spring)).toBe('27/03/2027, 20:40');
    expect(clock(sameTimeTomorrow(spring, 'Europe/Lisbon'))).toBe('28/03/2027, 20:40');
    const autumn = Date.UTC(2026, 9, 24, 19, 40); // and back
    expect(clock(autumn)).toBe('24/10/2026, 20:40');
    expect(clock(sameTimeTomorrow(autumn, 'Europe/Lisbon'))).toBe('25/10/2026, 20:40');
    expect(sameTimeTomorrow(NOW, 'UTC')).toBe(NOW + 24 * HOUR);
  });
});
