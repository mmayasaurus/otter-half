import { describe, expect, it } from 'vitest';
import { newDuelRoom } from './duel';
import { MAX_CHORES, roomActive, roomChores, type RoomDoc } from './rooms';
import type { DuelRoom } from './types';

const DAY = 86_400_000;
const at = 100 * DAY;
const room = (id: string, age: number, phase: DuelRoom['phase'] = 'question'): RoomDoc =>
  ({ id, state: { ...newDuelRoom({ seats: ['a', 'b'], createdBy: 'a', at: at - age, pace: 'brisk', seed: id }), phase } });

describe('rooms', () => {
  it('is active until it is done, closed or idle for half an hour', () => {
    expect(roomActive(room('x', 60_000).state, at)).toBe(true);
    expect(roomActive(room('x', 31 * 60_000).state, at)).toBe(false);
    expect(roomActive(room('x', 60_000, 'closed').state, at)).toBe(false);
    expect(roomActive(room('x', 60_000, 'done').state, at)).toBe(false);
  });
  it('clears idle rooms after a day and finished ones after 45', () => {
    const rooms = [room('idle', 2 * DAY), room('nap', DAY / 2), room('shut', 2 * DAY, 'closed'), room('done', 40 * DAY, 'done'), room('old', 46 * DAY, 'done')];
    expect(roomChores(rooms, [], 'a', at).rooms).toEqual(['idle', 'shut', 'old']);
  });
  it('clears only my own answers, of rooms that are gone or long finished', () => {
    const rooms = [room('live', 1000), room('done', 2 * DAY, 'done')];
    const answers = [
      { id: 'live.g1.r2.a', createdBy: 'a' }, { id: 'done.g1.r2.a', createdBy: 'a' }, { id: 'done.g1.r2.b', createdBy: 'b' },
      { id: 'lost.g1.r3.a', createdBy: 'a' },
    ];
    expect(roomChores(rooms, answers, 'a', at).answers).toEqual(['done.g1.r2.a', 'lost.g1.r3.a']);
  });
  it('never does more than twenty deletes at once', () => {
    const rooms = Array.from({ length: 15 }, (_, i) => room(`r${i}`, 3 * DAY));
    const answers = Array.from({ length: 30 }, (_, i) => ({ id: `z${i}.g1.r1.a`, createdBy: 'a' }));
    const out = roomChores(rooms, answers, 'a', at);
    expect(out.rooms.length + out.answers.length).toBe(MAX_CHORES);
  });
});
