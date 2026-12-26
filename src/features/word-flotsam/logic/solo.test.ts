import { describe, expect, it } from 'vitest';
import { FIXTURE_A } from './fixtures';
import { endRun, finishRack, isBetterRun, isOverdue, nextRack, readSolo, soloAccept, soloSeconds, startSolo, toRunDoc, type SoloRun } from './solo';
import type { RackPayload } from './types';

const rack: RackPayload = { letters: [...FIXTURE_A.letters], seconds: 90, byLength: { 4: 5, 7: 1 }, commonCount: 6, maxCommonScore: 19, catchCount: 1, name: 'Mossy Plank' };
const start = (): SoloRun => startSolo('run', false, rack, 1000);
const lose = (run: SoloRun): SoloRun => finishRack(run, run.startedAt + 90_000, 'lantern', false);

describe('Solo run', () => {
  it('shortens the clock as it goes', () => {
    expect([1, 3, 4, 6, 7, 9, 10, 25].map(soloSeconds)).toEqual([90, 90, 80, 80, 70, 70, 60, 60]);
  });
  it('keeps the floats when a whole word was found', () => {
    const { run, got } = soloAccept(start(), 'lantern', 24_000);
    expect(got?.caught).toBe('first');
    const over = finishRack(run, 30_000, 'lantern', false);
    expect(over).toMatchObject({ phase: 'breather', floats: 3, cleared: 1, score: 9 });
    expect(over.done[0]).toMatchObject({ got: null, endedAt: 30_000, early: true });
    expect(nextRack(over, rack, 50_000)).toMatchObject({ index: 2, phase: 'play', startedAt: 50_000, endsAt: 140_000, score: 9, haul: { words: [] } });
  });
  it('sinks a float for each catch that gets away, and ends on the third', () => {
    let run = lose(soloAccept(start(), 'rent', 2000).run);
    expect(run).toMatchObject({ phase: 'breather', floats: 2, cleared: 0, score: 2 });
    expect(run.done[0]).toMatchObject({ got: 'lantern', early: false });
    run = lose(nextRack(run, rack, 200_000));
    run = lose(nextRack(run, rack, 400_000));
    expect(run).toMatchObject({ phase: 'over', floats: 0 });
    expect(nextRack(run, rack, 1)).toBe(run);
  });
  it('costs nothing to stop on a breather, and cannot be stopped twice', () => {
    const run = lose(start());
    expect(endRun(run)).toMatchObject({ phase: 'over', floats: 2 });
    expect(endRun(start()).phase).toBe('play');
    expect(finishRack(run, 1, null, false)).toBe(run);
  });
  it('settles a rack whose time ran out while the app was closed from the saved words', () => {
    const saved = soloAccept(start(), 'lantern', 24_000).run;
    expect(isOverdue(saved, 91_000)).toBe(false);
    expect(isOverdue(saved, 91_300)).toBe(true);
    expect(finishRack(saved, 999_999, 'lantern', false)).toMatchObject({ cleared: 1, floats: 3, done: [{ endedAt: 91_000 }] });
    expect(finishRack(start(), 999_999, 'lantern', false)).toMatchObject({ cleared: 0, floats: 2 });
  });
  it('takes no word after the bell', () => {
    expect(soloAccept(start(), 'rent', 91_251).got).toBeNull();
    expect(soloAccept(startSolo('r', true, rack, 0), 'rent', 9e8).got?.points).toBe(2);
  });
  it('ranks runs by racks, then by points', () => {
    expect(isBetterRun({ cleared: 1, score: 5 }, undefined)).toBe(true);
    expect(isBetterRun({ cleared: 2, score: 1 }, { cleared: 1, score: 99 })).toBe(true);
    expect(isBetterRun({ cleared: 2, score: 5 }, { cleared: 2, score: 5 })).toBe(false);
    expect(isBetterRun({ cleared: 2, score: 6 }, { cleared: 2, score: 5 })).toBe(true);
    expect(isBetterRun({ cleared: 1, score: 99 }, { cleared: 2, score: 5 })).toBe(false);
  });
  it('writes at most forty rows, and counts the rest', () => {
    let run = start();
    for (let i = 0; i < 45; i++) {
      run = finishRack(soloAccept(run, 'lantern', run.startedAt + 1000).run, run.startedAt + 2000, 'lantern', i === 1);
      run = nextRack(run, rack, run.startedAt + 5000);
    }
    const doc = toRunDoc(run, 'me', 7, (w) => w === 'lantern');
    expect(doc.racks).toHaveLength(40);
    expect(doc).toMatchObject({ by: 'me', cleared: 45, played: 45, score: 405, longest: 'lantern', words: 45, swept: [2], deep: ['lantern'] });
    expect(doc.racks[0]).toEqual({ name: 'Mossy Plank', letters: 'lantern', caught: 'lantern', got: null, points: 9, best: 'lantern' });
  });
  it('comes back from the phone as it was', () => {
    const run = nextRack(lose(soloAccept(start(), 'rent', 2000).run), rack, 200_000);
    expect(readSolo(JSON.parse(JSON.stringify(run)))).toEqual(run);
    expect(readSolo({ ...run, rack: null })).toBeNull();
    expect(readSolo(undefined)).toBeNull();
  });
});
