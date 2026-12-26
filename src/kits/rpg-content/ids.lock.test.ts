import { describe, expect, it } from 'vitest';
import core from './core';
import fixture from './fixture';
import { checkLock, collectIds, mergeLocks, validateAll, type IdLock } from './testing';
import { WRITE, readRecord, writeRecord } from './testing/files';

const current = collectIds(core, [fixture]);

describe('ids.lock.json', () => {
  it('holds every id ever shipped', () => {
    const lock = readRecord<IdLock>('ids.lock.json') ?? { v: 1, ids: {} };
    if (WRITE) writeRecord('ids.lock.json', mergeLocks(lock, { v: 1, ids: current }));     // appends, never removes
    const issues = checkLock(current, WRITE ? mergeLocks(lock, { v: 1, ids: current }) : lock);
    expect(issues.map((i) => `${i.rule}: ${i.message}`)).toEqual([]);
  });
  it('leaves out the practice chapter, so a pack that does not load it can use this lock', () => {
    expect(JSON.stringify(current)).not.toContain('fx0');
    expect(validateAll({ core, chapters: [], lock: readRecord<IdLock>('ids.lock.json')! }).filter((i) => i.rule !== 'flag.unread')).toEqual([]);
  });
  it('is sorted and has no repeats', () => {
    const lock = readRecord<IdLock>('ids.lock.json')!;
    for (const list of Object.values(lock.ids)) expect(list).toEqual([...new Set(list)].sort());
  });
  it('notices an id that is gone, and one that is new', () => {
    const lock = mergeLocks({ v: 1, ids: current }, { v: 1, ids: { skill: ['zz-gone'] } });
    expect(checkLock(current, lock)).toMatchObject([{ rule: 'id.removed', path: 'skill.zz-gone' }]);
    expect(checkLock({ ...current, skill: [...current.skill!, 'zz-new'] }, { v: 1, ids: current })).toMatchObject([{ rule: 'id.unlocked', path: 'skill.zz-new' }]);
  });
  it('merges locks without losing or repeating anything', () => {
    expect(mergeLocks({ v: 1, ids: { a: ['x', 'y'] } }, { v: 1, ids: { a: ['y', 'b'], c: ['z'] } })).toEqual({ v: 1, ids: { a: ['b', 'x', 'y'], c: ['z'] } });
  });
});
