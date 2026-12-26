import { describe, expect, it } from 'vitest';
import type { QuestDoc } from '@/kits/rpg-save';
import type { Visit } from './model';
import { REST_MS, flagsUp, parseVisitId, planRaise, visitId, visitedBy } from './tending';
import type { RaiseCtx } from './tending';
import { DAY, T0, yarn } from './testkit';

const visit = (sceneId: string, regionId: string, o: Partial<Visit> = {}): Visit =>
  ({ sceneId, regionId, chapterId: sceneId.slice(0, 3), title: sceneId, weight: 10, once: false, requires: [], ...o });
const VISITS = [visit('ch0-t-a', 'harbor'), visit('ch0-t-b', 'harbor'), visit('ch1-t-a', 'green'), visit('ch1-t-b', 'green'), visit('ch2-t-a', 'marsh')];
const flag = (id: string, startedAt = T0, doneAt?: number): QuestDoc =>
  ({ v: 1, questId: id, state: doneAt === undefined ? 'active' : 'done', startedAt, ...(doneAt === undefined ? {} : { doneAt }), steps: {} });
const weekOf = (at: number): string => `w${Math.floor((at - T0) / (7 * DAY))}`;
const ctx = (o: Partial<RaiseCtx> = {}): RaiseCtx => {
  const now = o.now ?? T0;
  return { visits: VISITS, quests: [], tied: ['ch0', 'ch1', 'ch2'], flagsOf: () => ({}), seed: 's', now, week: weekOf(now), weekOf, ...o };
};

describe('raising flags', () => {
  it('puts up two, in two places, the same on both phones', () => {
    const ids = planRaise(ctx());
    expect(ids).toHaveLength(2);
    expect(new Set(ids.map((id) => parseVisitId(id)!.regionId)).size).toBe(2);
    expect(planRaise(ctx({ visits: [...VISITS].reverse() }))).toEqual(ids);
    expect(ids[0]).toMatch(/\.1$/);
  });
  it('never has more than two up, nor two more in a week', () => {
    const [x, y] = planRaise(ctx()) as [string, string];
    expect(planRaise(ctx({ quests: [flag(x), flag(y)] }))).toEqual([]);
    expect(planRaise(ctx({ quests: [flag(x)] }))).toHaveLength(1);
    // both were seen on the day they went up: that is this week's two
    expect(planRaise(ctx({ quests: [flag(x, T0, T0), flag(y, T0, T0)] }))).toEqual([]);
    expect(planRaise(ctx({ now: T0 + 7 * DAY, quests: [flag(x, T0, T0), flag(y, T0, T0)] }))).toHaveLength(2);
  });
  it('one that is up holds its place for as long as it likes', () => {
    const now = T0 + 8 * 7 * DAY;
    const up = flag('tend.harbor.ch0-t-a.1');
    const ids = planRaise(ctx({ now, quests: [up] }));
    expect(ids).toHaveLength(1);
    expect(ids[0]).not.toContain('harbor');
    expect(flagsUp([up])).toEqual([up]);
  });
  it('drops the rule about places before it leaves a gap', () => {
    const ids = planRaise(ctx({ visits: VISITS.slice(0, 2) }));
    expect(ids.toSorted()).toEqual(['tend.harbor.ch0-t-a.1', 'tend.harbor.ch0-t-b.1']);
  });
  it('comes round again after 56 days, under a new number, unless it was only once', () => {
    const one = [visit('ch0-t-a', 'harbor')];
    const seen = [flag('tend.harbor.ch0-t-a.1', T0, T0)];
    expect(planRaise(ctx({ visits: one, quests: seen, now: T0 + REST_MS - 1 }))).toEqual([]);
    expect(planRaise(ctx({ visits: one, quests: seen, now: T0 + REST_MS }))).toEqual(['tend.harbor.ch0-t-a.2']);
    expect(planRaise(ctx({ visits: [visit('ch0-t-a', 'harbor', { once: true })], quests: seen, now: T0 + 2 * REST_MS }))).toEqual([]);
  });
  it('knows only tied chapters and conditions that hold; an empty pool is a quiet week', () => {
    expect(planRaise(ctx({ tied: [] }))).toEqual([]);
    const picky = [visit('ch0-t-a', 'harbor', { requires: [{ flag: 'f', op: 'set' }] })];
    expect(planRaise(ctx({ visits: picky }))).toEqual([]);
    expect(planRaise(ctx({ visits: picky, flagsOf: () => ({ f: 1 }) }))).toHaveLength(1);
  });
});

describe('flags that are up', () => {
  it('shows the two that went up first', () => {
    const three = [flag('tend.a.x.1', 3), flag('tend.b.y.1', 1), flag('tend.c.z.1', 2), flag('tend.d.w.1', 0, 1), flag('ch0-q-x', 0)];
    expect(flagsUp(three).map((q) => q.startedAt)).toEqual([1, 2]);
  });
  it('is visited by a scene that was played since', () => {
    const q = flag(visitId({ regionId: 'harbor', sceneId: 'ch0-t-a' }, 1));
    const at = (t: number, kind = 'run.scene') => yarn(kind, 'm-b', { defId: 'ch0-t-a', runId: 'r' }, t);
    expect(visitedBy(q, [at(T0 - 1), at(T0 + 1, 'run.regroup')])).toBeUndefined();
    expect(visitedBy(q, [at(T0 + 1)])).toMatchObject({ by: 'm-b' });
    expect(parseVisitId('ch0-q-x')).toBeNull();
  });
});
