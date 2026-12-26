import { describe, expect, it } from 'vitest';
import type { TimerDoc } from '@/kits/rpg-save';
import { DAY_MS } from './model';
import { firstSeen, levelNews, lodgerNews, tidySeen, withPatch } from './seen';
import type { LodgeSeen } from './seen';

const timer = (id: string, status: TimerDoc['status']): TimerDoc =>
  ({ v: 1, id, ownerId: 'a', kind: 'errand', startedAt: 0, durationMs: 1, seedKey: id, payload: {}, status });
const seen: LodgeSeen = { v: 1, levels: { workbench: 2 }, dockets: {}, lodgers: { ch0: 1 } };

describe('what I have been shown', () => {
  it('starts from what is there, so nothing old is celebrated', () => {
    const now = { levels: { workbench: 3, hearth: 1 }, timers: [timer('x', 'claimed'), timer('y', 'running')], lodgers: [{ chapterId: 'ch0' }] };
    const first = firstSeen(now, 7);
    expect(first).toEqual({ v: 1, levels: { workbench: 3, hearth: 1 }, dockets: { x: 7 }, lodgers: { ch0: 1 } });
    expect(levelNews(first, now.levels)).toEqual([]);
    expect(lodgerNews(first, now.lodgers)).toEqual([]);
  });
  it('knows a new level and a new lodger', () => {
    expect(levelNews(seen, { workbench: 4, hearth: 2, galley: 1 })).toEqual([{ stationId: 'workbench', from: 2, to: 4 }, { stationId: 'hearth', from: 1, to: 2 }]);
    expect(lodgerNews(seen, [{ chapterId: 'ch1' }, { chapterId: 'ch0' }])).toEqual([{ chapterId: 'ch1' }]);
  });
  it('is silent before the document exists and when a newer app wrote it', () => {
    expect(levelNews(undefined, { workbench: 4 })).toEqual([]);
    expect(levelNews({ ...seen, v: 2 }, { workbench: 4 })).toEqual([]);
    expect(lodgerNews({ ...seen, v: 2 }, [{ chapterId: 'ch1' }])).toEqual([]);
  });
  it('adds to what is there', () => {
    expect(withPatch(seen, { levels: { hearth: 3 }, dockets: { x: 4 }, sentOne: true }))
      .toEqual({ v: 1, levels: { workbench: 2, hearth: 3 }, dockets: { x: 4 }, lodgers: { ch0: 1 }, sentOne: true });
  });
  it('drops old docket entries, but only once there are many', () => {
    const at = 100 * DAY_MS;
    const rows = (n: number, when: number): Record<string, number> => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${when}-${i}`, when]));
    expect(tidySeen({ ...seen, dockets: rows(60, 0) }, at)).toBeNull();
    expect(Object.keys(tidySeen({ ...seen, dockets: { ...rows(50, 0), ...rows(20, at - DAY_MS) } }, at)!.dockets)).toHaveLength(20);
    expect(tidySeen({ ...seen, dockets: rows(70, at) }, at)).toBeNull();
    expect(tidySeen({ ...seen, v: 2, dockets: rows(70, 0) }, at)).toBeNull();
  });
});
