import { describe, expect, it, vi } from 'vitest';
import { newVoyage, playCoop, voyageStream } from './coop';
import { replayDriver, stillDriver, turnDriver } from './coopDriver';
import { emptyPicture } from './render/well';
import { IN } from './rules';
import type { SimEvent } from './sim';

const settle = (d: { tick(i: readonly number[]): readonly SimEvent[] }, steps = 30): SimEvent[] => {
  const all: SimEvent[] = [];
  for (let i = 0; i < steps; i++) all.push(...d.tick([]));
  return all;
};
const me = { mine: '#111', theirs: '#222' };

describe('my turn in the shared well', () => {
  it('places three pieces and then stops taking input', () => {
    const start = newVoyage(12345);
    const onChange = vi.fn();
    const d = turnDriver({ start, ...me, onChange });
    for (let i = 0; i < 3; i++) {
      d.tick(i === 1 ? [IN.LEFT, IN.LEFT, IN.CW, IN.DROP, IN.DROP] : [IN.DROP]);
      settle(d);
    }
    expect(d.done).toBe(true);
    expect(d.actions).toHaveLength(3);
    expect(onChange).toHaveBeenCalledTimes(3);
    expect(d.tick([IN.DROP, IN.LEFT])).toEqual([]);
    expect(d.status()).toMatchObject({ phase: 'done', score: 3 });
    expect([...playCoop(start, d.actions).state.cells]).toEqual([...d.state.cells]);
  });

  it('lets a double tap on Drop place one piece only', () => {
    const d = turnDriver({ start: newVoyage(12345), ...me });
    d.tick([IN.DROP]);
    for (let i = 0; i < 12; i++) d.tick([]); // the second tap of a double tap, 200 ms later
    d.tick([IN.DROP, IN.LEFT]);
    expect(d.actions).toHaveLength(1);
    settle(d, 15);
    d.tick([IN.DROP]);
    expect(d.actions).toHaveLength(2);
    // After an undo the piece in hand is the player's own choice: no waiting.
    d.undo();
    d.tick([IN.DROP]);
    expect(d.actions).toHaveLength(2);
  });

  it('undoes a placement and a pocket, and lifts a piece back up', () => {
    const start = newVoyage(12345);
    const d = turnDriver({ start, ...me });
    const pic = emptyPicture();
    d.fill(pic);
    const spawnedAt = pic.piece!.y;
    d.tick([IN.DOWN, IN.DOWN]);
    d.fill(pic);
    expect(pic.piece!.y).toBe(spawnedAt - 2);
    d.lift();
    d.fill(pic);
    expect(pic.piece!.y).toBe(spawnedAt);

    d.tick([IN.POCKET]);
    expect(d.state.pocket).toBe(start.current);
    expect(d.tick([IN.POCKET])).toEqual([]);
    d.tick([IN.DROP]);
    settle(d);
    expect(d.actions).toHaveLength(2);
    d.undo();
    d.undo();
    d.undo();
    expect(d.actions).toHaveLength(0);
    expect(d.state).toEqual(start);
  });

  it('shows my remaining pieces, then the partner’s three', () => {
    const d = turnDriver({ start: newVoyage(12345), ...me });
    const pic = emptyPicture();
    const stream = voyageStream(12345);
    d.fill(pic);
    expect(pic.next).toEqual([1, 2, 3, 4, 5].map((i) => stream.at(i)));
    expect(pic.nextOwners).toEqual(['#111', '#111', '#222', '#222', '#222']);
    for (let i = 0; i < 3; i++) {
      d.tick([IN.DROP]);
      settle(d);
    }
    d.fill(pic);
    expect(pic.piece).toBeNull();
    expect(pic.next).toEqual([3, 4, 5].map((i) => stream.at(i)));
    expect(new Set(pic.nextOwners)).toEqual(new Set(['#222']));
  });

  it('picks a draft up where it was left', () => {
    const start = newVoyage(7);
    const first = turnDriver({ start, ...me });
    first.tick([IN.RIGHT, IN.DROP]);
    settle(first);
    const again = turnDriver({ start, actions: JSON.parse(JSON.stringify(first.actions)), ...me });
    expect(again.state).toEqual(first.state);
    expect(again.done).toBe(false);
  });
});

describe('watching a turn', () => {
  it('ends exactly where the turn ended, and says so once', () => {
    const start = newVoyage(99);
    const d = turnDriver({ start, ...me });
    d.tick([IN.LEFT, IN.LEFT, IN.DROP]);
    settle(d);
    d.tick([IN.POCKET]);
    d.tick([IN.CW, IN.RIGHT, IN.DROP]);
    settle(d);
    d.tick([IN.DROP]);
    const done = vi.fn();
    const seen: number[] = [];
    const r = replayDriver(start, d.actions, { onDone: done, onChange: (now) => seen.push(now.placed) });
    const events = settle(r, 400);
    expect(r.finished).toBe(true);
    expect(done).toHaveBeenCalledTimes(1);
    expect(r.state).toEqual(d.state);
    // The strip over the well follows along: one step per action, the pocket included.
    expect(seen).toEqual([1, 1, 2, 3]);
    expect(events.filter((e) => e.t === 'lock')).toHaveLength(3);
  });

  it('stops politely when the actions do not fit', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const r = replayDriver(newVoyage(99), [{ t: 'place', kind: 'pearl', rot: 0, x: 0, y: 5 }]);
    settle(r, 200);
    expect(r.finished).toBe(true);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it('shows the partner’s pieces while the well waits', () => {
    const pic = emptyPicture();
    const s = newVoyage(5);
    const d = stillDriver(s, '#222');
    d.fill(pic);
    expect(pic.next).toEqual([0, 1, 2].map((i) => voyageStream(5).at(i)));
    expect(d.tick([IN.DROP])).toEqual([]);
  });
});
