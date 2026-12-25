import { describe, expect, it } from 'vitest';
import type { LaneId } from '../types';
import { CYCLES, hintIndex, initSweep, nextLane, resolveLanes, sweepReduce, sweepSummary, trayPrompt, type SweepAction, type SweepState } from './sweep';

const play = (s: SweepState, ...types: SweepAction['type'][]) => types.reduce((st, type) => sweepReduce(st, { type }), s);
const fill = (s: SweepState): SweepState => {
  let next = s;
  for (let i = s.trays[s.active].got; i < s.trays[s.active].need; i++) next = play(next, 'found');
  return next;
};
const start = () => initSweep({ intro: false });

describe('trays', () => {
  it('need 5, 4, 3, 2, 1 with the usual senses', () => {
    expect(start().trays.map((t) => t.need)).toEqual([5, 4, 3, 2, 1]);
    expect(start().trays.map((t) => t.lane)).toEqual(['see', 'touch', 'hear', 'smell', 'taste']);
  });
  it('wait behind the intro', () => {
    const s = initSweep({ intro: true });
    expect([s.phase, s.trays[0].status]).toEqual(['intro', 'waiting']);
    expect(play(s, 'found', 'skip', 'advance', 'swap')).toEqual(s);
    expect(play(s, 'begin')).toMatchObject({ phase: 'trays', active: 0 });
    expect(play(s, 'begin').trays[0].status).toBe('open');
  });
  it('fill exactly, and ignore more', () => {
    const s = fill(start());
    expect(s.trays[0]).toMatchObject({ got: 5, status: 'filled' });
    expect(play(s, 'found')).toEqual(s);
  });
  it('advance only when full', () => {
    expect(play(start(), 'found', 'advance').active).toBe(0);
    const s = play(fill(start()), 'advance');
    expect([s.active, s.trays[1].status]).toEqual([1, 'open']);
  });
  it('keep what was found when skipped, and reopen on the way back', () => {
    const s = play(start(), 'found', 'found', 'skip');
    expect(s.trays[0]).toMatchObject({ got: 2, status: 'skipped' });
    const b = play(s, 'back');
    expect([b.active, b.trays[0].status, b.trays[0].got, b.trays[1].status]).toEqual([0, 'open', 2, 'waiting']);
  });
  it('stay full on the way back, and go on again', () => {
    const s = play(fill(start()), 'advance', 'back');
    expect([s.active, s.trays[0].status]).toEqual([0, 'filled']);
    expect(play(s, 'advance').active).toBe(1);
  });
  it('lead to the outro and back to tray 5', () => {
    const s = play(start(), 'skip', 'skip', 'skip', 'skip', 'skip');
    expect(s.phase).toBe('outro');
    expect(play(s, 'back')).toMatchObject({ phase: 'trays', active: 4 });
    expect(play(start(), 'back')).toEqual(start());
  });
});

describe('swapping', () => {
  it('walks each cycle, skips lanes in use and wraps round', () => {
    // Alone, a tray visits its whole cycle.
    CYCLES.forEach((cycle, i) => {
      const trays = CYCLES.map((c, j) => ({ lane: j === i ? cycle[0] : (`other-${j}` as LaneId) }));
      const seen = cycle.map(() => {
        const lane = trays[i].lane;
        trays[i] = { lane: nextLane(trays, i) };
        return lane;
      });
      expect(seen).toEqual(cycle);
      expect(trays[i].lane).toBe(cycle[0]);
    });
  });
  it('never repeats another tray and keeps the pebbles', () => {
    let s = play(start(), 'found', 'skip', 'found', 'swap');
    expect(s.trays[1]).toMatchObject({ lane: 'inside', got: 1 });
    s = play(s, 'skip', 'swap'); // 'inside' is taken now
    expect(s.trays[2].lane).toBe('still');
    s = play(s, 'swap'); // 'touch' is free again
    expect(s.trays[2].lane).toBe('touch');
    expect(new Set(s.trays.map((t) => t.lane)).size).toBe(5);
  });
  it('does nothing when every other lane is taken', () => {
    const trays = [{ lane: 'near' }, { lane: 'inside' }, { lane: 'still' }, { lane: 'smell' }, { lane: 'taste' }] as { lane: LaneId }[];
    trays[0] = { lane: 'see' };
    const crowded = [{ lane: 'see' }, { lane: 'near' }, { lane: 'still' }, { lane: 'move' }, { lane: 'kind' }] as { lane: LaneId }[];
    expect(nextLane(crowded, 0)).toBe('see');
    expect(nextLane(trays, 0)).toBe('near');
  });
  it('leaves a full tray alone', () => {
    const s = fill(start());
    expect(play(s, 'swap')).toEqual(s);
  });
  it('remembers lanes, first tray first when two want the same', () => {
    expect(resolveLanes([null, 'inside', 'inside', null, null])).toEqual(['see', 'inside', 'still', 'smell', 'taste']);
    expect(resolveLanes(['near', 'near', null, null, null])).toEqual(['near', 'touch', 'hear', 'smell', 'taste']);
    expect(resolveLanes([])).toEqual(['see', 'touch', 'hear', 'smell', 'taste']);
    expect(resolveLanes(['kind' as LaneId])).toEqual(['see', 'touch', 'hear', 'smell', 'taste']);
  });
});

describe('the summary', () => {
  it('is complete at three filled trays, not at two', () => {
    const upTo = (n: number) => {
      let s = start();
      for (let i = 0; i < 5; i++) s = i < n ? play(fill(s), 'advance') : play(s, 'skip');
      return sweepSummary(s);
    };
    expect(upTo(3)).toEqual({ traysFilled: 3, traysSkipped: 2, found: 12, completed: true });
    expect(upTo(2).completed).toBe(false);
    expect(sweepSummary(fill(start())).completed).toBe(false);
  });
});

it('asks in plain words, singular for one', () => {
  expect(trayPrompt(4, 'touch')).toBe('Four things you can feel against you');
  expect(trayPrompt(1, 'taste')).toBe('One thing you can taste');
});

it('keeps a hint for the day', () => {
  const days = Array.from({ length: 20 }, (_, i) => hintIndex(`2026-03-${String(i + 1).padStart(2, '0')}`, 'see'));
  expect(new Set(days).size).toBe(3);
  expect(hintIndex('2026-03-01', 'see')).toBe(days[0]);
});
