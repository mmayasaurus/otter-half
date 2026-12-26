import { beforeAll, describe, expect, it } from 'vitest';
import { loadIndex, manifest } from '@/kits/rpg-content';
import type { ContentIndex, QuestDef, SceneDef } from '@/kits/rpg-engine';
import type { QuestDoc } from '@/kits/rpg-save';
import { bringKey, questKey, stepKey } from './actions';
import { available, currentIndex, handedBy, pickEncounter, stepAction, stepDone, stepProgress } from './errands';
import type { ActionCtx } from './errands';
import type { Errand, Step, StepGoal } from './model';
import { errandsOf, holds, jobsOf, openScenesOf, rewardOf, toErrand, visitsOf } from './normalize';
import { T0, yarn } from './testkit';
import { visitId } from './tending';

let index: ContentIndex;
beforeAll(async () => { index = await loadIndex(manifest.chapters.map((c) => c.id)); });

const run = (who: 'either' | 'each' | 'other', defId = 's1'): StepGoal => ({ k: 'run', kind: 'scene', defId, who });
const errand = (...goals: StepGoal[]): Errand => ({
  id: 'ch0-q-x', chapterId: 'ch0', chapterIndex: 0, regionId: 'pebble-harbor', order: 0, title: 'X', blurb: '', requires: [], give: { xp: 15 },
  steps: goals.map((goal, i): Step => ({ id: `s${i}`, text: '', goal })),
});
const quest = (steps: Record<string, string> = {}, o: Partial<QuestDoc> = {}): QuestDoc => ({
  v: 1, questId: 'ch0-q-x', state: 'active', startedAt: T0,
  steps: Object.fromEntries([['start', 'm-a'], ...Object.entries(steps)].map(([id, by], i) => [id!, { doneAt: T0 + i * 1000, by: by! }])), ...o,
});
const ctx = (o: Partial<ActionCtx> = {}): ActionCtx => ({
  yarn: [], index: null, flagsOf: () => ({}), me: 'm-a', partner: 'm-b', waitsForPartner: true, seed: 's', materials: {}, plays: () => true, ...o,
});
const scene = (by: string, at = T0 + 500, defId = 's1') => yarn('run.scene', by, { defId, result: 'cleared' }, at);

describe('conditions', () => {
  it('reads each comparison, and holds nothing it does not know', () => {
    const at = (cond: object, n?: number): boolean => holds(cond as never, (): Record<string, number> => (n === undefined ? {} : { f: n }), 'ch0');
    expect([at({ flag: 'f', op: 'set' }, 2), at({ flag: 'f', op: 'set' }, 0), at({ flag: 'f', op: 'set' })]).toEqual([true, false, false]);
    expect([at({ flag: 'f', op: 'unset' }), at({ flag: 'f', op: 'unset' }, 0), at({ flag: 'f', op: 'unset' }, 1)]).toEqual([true, true, false]);
    expect([at({ flag: 'f', op: 'gte', n: 2 }, 2), at({ flag: 'f', op: 'lt', n: 1 }), at({ flag: 'f', op: 'eq', n: 3 }, 2)]).toEqual([true, true, false]);
    expect(at({ flag: 'f', op: 'between', n: 2 }, 2)).toBe(false);
  });
  it('looks at the chapter that owns the errand, or the one that is named', () => {
    const flags = (id: string): Record<string, number> => (id === 'ch1' ? { f: 1 } : {});
    expect(holds({ flag: 'f', op: 'set' }, flags, 'ch0')).toBe(false);
    expect(holds({ flag: 'f', op: 'set', chapterId: 'ch1' }, flags, 'ch0')).toBe(true);
  });
  it('asks only for what is open and has not been begun', () => {
    const list = [errand(), { ...errand(), id: 'q2', requires: [{ flag: 'f', op: 'set' as const }] }];
    expect(available(list, new Map(), () => ({})).map((e) => e.id)).toEqual(['ch0-q-x']);
    expect(available(list, new Map([['ch0-q-x', quest()]]), () => ({ f: 1 })).map((e) => e.id)).toEqual(['q2']);
  });
});

describe('authored shapes', () => {
  const def = (steps: unknown[], more = {}): QuestDef => ({ id: 'q', chapterId: 'ch0', title: 'Q', requires: [], give: {}, steps, ...more }) as QuestDef;
  const goals = (steps: unknown[]): StepGoal[] => toErrand(def(steps), undefined, 0, index).steps.map((s) => s.goal);
  const theRun = { k: 'run', kind: 'scene', defId: 's1' };
  it('letters mean: whoever goes first, then the other one', () => {
    expect(goals([{ id: '1', goal: theRun, by: 'b' }, { id: '2', goal: theRun, by: 'a' }, { id: '3', goal: theRun, by: 'b' }, { id: '4', goal: theRun }])
      .map((g) => g.k === 'run' && g.who)).toEqual(['either', 'other', 'either', 'either']);
    expect(goals([{ id: '1', goal: theRun, by: 'each' }])).toEqual([run('each')]);
  });
  it('halves are a scene for each, and nothing at all when there is no scene', () => {
    expect(goals([{ id: '1', goal: { k: 'both', act: 'ch0-q-sole-mates' } }])).toEqual([run('each', 'ch0-q-sole-mates')]);
    expect(goals([{ id: '1', goal: { k: 'both', act: 'nowhere' } }])).toEqual([{ k: 'done' }]);
  });
  it('maps the rest, and an unknown goal does no harm', () => {
    expect(goals([
      { id: '1', goal: { k: 'collect', materialId: 'spare-line', n: 3 } }, { id: '2', goal: { k: 'settle', looseEndId: 'le-limpet', n: 2 } },
      { id: '3', goal: { k: 'flag', cond: { flag: 'f', op: 'set' } } }, { id: '4', goal: { k: 'juggle' } }, { id: '5' },
    ])).toEqual([{ k: 'bring', materialId: 'spare-line', n: 3 }, { k: 'settle', looseEndId: 'le-limpet', n: 2 }, { k: 'flag', cond: { flag: 'f', op: 'set' } }, { k: 'done' }, { k: 'done' }]);
  });
  it('keeps XP between 15 and 30, and guesses by length', () => {
    const step = (goal: StepGoal): Step => ({ id: 'x', text: '', goal });
    expect(rewardOf({ xp: 200 }, []).xp).toBe(30);
    expect(rewardOf({ xp: 1 }, []).xp).toBe(15);
    expect([1, 2, 3].map((n) => rewardOf({}, Array.from({ length: n }, () => step(run('either')))).xp)).toEqual([15, 20, 30]);
    expect(rewardOf(undefined, [step(run('each'))]).xp).toBe(30);
  });
});

describe('the shipped packs', () => {
  it('every errand can be begun and finished', () => {
    const errands = errandsOf(index);
    expect(errands.length).toBeGreaterThanOrEqual(35);
    expect(errands[0]!.chapterIndex).toBe(9);
    const onTrail: string[] = [];
    for (const e of errands) {
      expect(e.steps.length, e.id).toBeGreaterThan(0);
      expect(e.regionId, e.id).not.toBe('');
      for (const { goal } of e.steps) {
        expect(goal.k, e.id).not.toBe('done');
        if (goal.k === 'run' && goal.kind === 'scene') expect(index.has('scene', goal.defId), goal.defId).toBe(true);
        if (goal.k === 'run' && goal.kind === 'untangle') expect(index.has('encounter', goal.defId), goal.defId).toBe(true);
        if (goal.k === 'settle' && !pickEncounter(e, goal.looseEndId, 0, 's', index)) onTrail.push(`${e.id} ${goal.looseEndId}`);
      }
    }
    // a step without a small untangling of its own would have to wait for the trail
    expect(onTrail).toEqual([]);
  });
  it('every key and id fits the save', () => {
    const member = 'm'.repeat(36);
    const key = (k: string): void => { expect(k).toMatch(/^[A-Za-z0-9._-]{1,64}$/); };
    for (const e of errandsOf(index)) {
      key(`grant.${questKey(e.id)}`);
      expect(e.title.length, e.title).toBeLessThanOrEqual(60);
      for (const s of e.steps) { expect(s.id).toMatch(/^[A-Za-z0-9_-]{1,16}$/); key(`grant.${stepKey(e.id, s.id)}`); key(`spend.${bringKey(e.id, s.id)}`); }
    }
    for (const v of visitsOf(index)) { key(`grant.${visitId(v, 99)}`); expect(visitId(v, 99).length).toBeLessThanOrEqual(60); }
    key(`grant.job.${member}.9999999999`);
  });
  it('keeps the two scenes that are always open out of the flags', () => {
    expect(openScenesOf(index).map((s) => [s.kind, s.chapterId])).toEqual([['later', 'ch8'], ['late-paw', 'ch9']]);
    const ids = visitsOf(index).map((v) => v.sceneId);
    expect(ids.length).toBeGreaterThanOrEqual(28);
    for (const s of openScenesOf(index)) expect(ids).not.toContain(s.sceneId);
    for (const id of ids) expect((index.scene(id) as SceneDef).title.length).toBeGreaterThan(0);
  });
  it('reads every job', () => {
    expect(jobsOf(index).filter((j) => j.goal.k === 'unknown')).toEqual([]);
  });
});

describe('where an errand is', () => {
  it('takes one step at a time, also when two steps ask for the same scene', () => {
    const e = errand(run('either'), run('either'));
    const q = quest();
    const first = scene('m-a', T0 + 500);
    expect(currentIndex(e, q)).toBe(0);
    expect(stepDone(e, q, 0, ctx({ yarn: [first] }))).toEqual({ by: 'm-a' });
    const then = quest({ s0: 'm-a' });
    expect(stepDone(e, then, 1, ctx({ yarn: [first] }))).toBeNull();
    expect(stepDone(e, then, 1, ctx({ yarn: [scene('m-b', T0 + 2000), first] }))).toEqual({ by: 'm-b' });
    expect(currentIndex(e, quest({ s0: 'm-a', s1: 'm-b' }))).toBe(-1);
  });
  it('does not count a run that was put off', () => {
    const e = errand(run('either'));
    const off = [yarn('run.regroup', 'm-a', { defId: 's1' }), yarn('run.scene', 'm-a', { defId: 's1', result: 'withdrew' })];
    expect(stepDone(e, quest(), 0, ctx({ yarn: off }))).toBeNull();
  });
  it('two halves want one from each, or one together', () => {
    const e = errand(run('each'));
    expect(stepDone(e, quest(), 0, ctx({ yarn: [scene('m-a')] }))).toBeNull();
    expect(stepDone(e, quest(), 0, ctx({ yarn: [scene('m-a'), scene('m-a')] }))).toBeNull();
    expect(stepDone(e, quest(), 0, ctx({ yarn: [scene('m-b'), scene('m-a')] }))).toEqual({ by: 'both' });
    expect(stepDone(e, quest(), 0, ctx({ yarn: [scene('both')] }))).toEqual({ by: 'both' });
  });
  it('alone, two of mine will do', () => {
    const e = errand(run('each'));
    const alone = { waitsForPartner: false, partner: null };
    expect(stepDone(e, quest(), 0, ctx({ ...alone, yarn: [scene('m-a')] }))).toBeNull();
    expect(stepDone(e, quest(), 0, ctx({ ...alone, yarn: [scene('m-a'), scene('m-a')] }))).toEqual({ by: 'm-a' });
  });
  it('adds up small fights by either of you', () => {
    const e = errand({ k: 'settle', looseEndId: 'le-limpet', n: 3 });
    const def = (index.all('encounter') as { id: string; foes: string[] }[]).find((x) => x.foes.filter((f) => f === 'le-limpet').length >= 1)!;
    const per = def.foes.filter((f) => f === 'le-limpet').length;
    const fight = (by: string) => yarn('run.untangle', by, { defId: def.id });
    expect(stepProgress(e, quest(), 0, ctx({ index, yarn: [fight('m-a')] }))).toEqual({ have: Math.min(3, per), n: 3 });
    expect(stepDone(e, quest(), 0, ctx({ index, yarn: [] }))).toBeNull();
    expect(stepDone(e, quest(), 0, ctx({ index, yarn: [fight('m-a'), fight('m-b'), fight('m-a')] }))).toEqual({ by: 'both' });
  });
  it('a flag holds or it does not, a payment never ticks itself', () => {
    const e = errand({ k: 'flag', cond: { flag: 'f', op: 'set' } });
    expect(stepDone(e, quest(), 0, ctx())).toBeNull();
    expect(stepDone(e, quest(), 0, ctx({ flagsOf: () => ({ f: 1 }) }))).toEqual({ by: 'm-a' });
    expect(stepDone(errand({ k: 'done' }), quest(), 0, ctx())).toEqual({ by: 'm-a' });
    expect(stepDone(errand({ k: 'bring', materialId: 'x', n: 1 }), quest(), 0, ctx({ materials: { x: 5 } }))).toBeNull();
  });
  it('knows whose names are on it', () => {
    expect(handedBy(quest({ s0: 'm-b' }), 'm-a')).toBe('m-b');
    expect(handedBy(quest({ s0: 'm-b', s1: 'm-a' }), 'm-a')).toBe('both');
    expect(handedBy(quest({ s0: 'both' }), 'm-a')).toBe('both');
    expect(handedBy(quest(), 'm-a')).toBe('m-a');
  });
});

describe('the one button', () => {
  const act = (e: Errand, q: QuestDoc | undefined, o: Partial<ActionCtx> = {}) => stepAction(e, q, ctx(o));
  it('begin, hand in, done', () => {
    expect(act(errand(run('either')), undefined)).toEqual({ t: 'begin' });
    expect(act(errand(run('either')), quest({ s0: 'm-a' }))).toEqual({ t: 'hand-in' });
    expect(act(errand(run('either')), quest({}, { state: 'done' }))).toEqual({ t: 'done' });
  });
  it('a scene, an untangling, and one that is open', () => {
    expect(act(errand(run('either')), quest())).toMatchObject({ t: 'go', as: 'scene', defId: 's1' });
    expect(act(errand({ k: 'run', kind: 'untangle', defId: 'e1', who: 'either' }), quest())).toMatchObject({ t: 'go', as: 'untangle' });
    expect(act(errand(run('either')), quest(), { openRunId: 'r1' })).toEqual({ t: 'back', runId: 'r1' });
    expect(act(errand(run('either')), quest(), { plays: () => false })).toEqual({ t: 'closed' });
  });
  it('halves', () => {
    const e = errand(run('each'));
    expect(act(e, quest())).toMatchObject({ t: 'go', as: 'half' });
    expect(act(e, quest(), { yarn: [scene('m-a')] })).toEqual({ t: 'half-in' });
    expect(act(e, quest(), { yarn: [scene('m-a')], openRunId: 'r1' })).toEqual({ t: 'half-in' });
    expect(act(e, quest(), { yarn: [scene('m-b')] })).toMatchObject({ t: 'go', as: 'half' });
    expect(act(e, quest(), { yarn: [scene('m-b')], openRunId: 'r1' })).toEqual({ t: 'back', runId: 'r1' });
    expect(act(e, quest(), { yarn: [scene('m-a')], waitsForPartner: false })).toMatchObject({ t: 'go', as: 'fray-half' });
  });
  it('one finds, the other returns', () => {
    const e = errand(run('either'), run('other', 's2'));
    expect(act(e, quest({ s0: 'm-a' }))).toEqual({ t: 'theirs', kind: 'scene', defId: 's2' });
    expect(act(e, quest({ s0: 'm-b' }))).toMatchObject({ t: 'go', as: 'mine' });
    expect(act(e, quest({ s0: 'both' }))).toMatchObject({ t: 'go', as: 'scene' });
    expect(act(e, quest({ s0: 'm-a' }), { waitsForPartner: false })).toMatchObject({ t: 'go', as: 'scene' });
  });
  it('bring, settle and flag', () => {
    const e = errand({ k: 'bring', materialId: 'spare-line', n: 3 });
    expect(act(e, quest(), { materials: { 'spare-line': 2 } })).toEqual({ t: 'bring', materialId: 'spare-line', n: 3, have: 2 });
    expect(act(errand({ k: 'settle', looseEndId: 'le-nobody', n: 1 }), quest(), { index })).toEqual({ t: 'trail' });
    expect(act({ ...errand({ k: 'settle', looseEndId: 'le-limpet', n: 3 }), chapterId: 'ch1' }, quest(), { index })).toMatchObject({ t: 'go', as: 'untangle', kind: 'untangle' });
    expect(act(errand({ k: 'flag', cond: { flag: 'f', op: 'set' } }), quest())).toEqual({ t: 'flag' });
  });
  it('picks the same small fight on both phones', () => {
    const e = { id: 'ch1-q-night-shears', chapterId: 'ch1' };
    const id = pickEncounter(e, 'le-limpet', 0, 's', index)!;
    expect(id).toMatch(/^ch1-/);
    expect(pickEncounter(e, 'le-limpet', 0, 's', index)).toBe(id);
    expect(index.encounter(id).snarl).toBeUndefined();
    expect(pickEncounter({ ...e, chapterId: 'ch9' }, 'le-limpet', 0, 's', index)).toBeNull();
  });
});
