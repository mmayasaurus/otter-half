import { describe, expect, it } from 'vitest';
import { loadIndex, manifest } from '@/kits/rpg-content';
import type { SceneDef } from '@/kits/rpg-engine';
import { FRAY } from '../types';
import type { CheckMark, Mark, PageDoc } from '../types';
import { A, B, CAST, QUIET, SOLO, answers, contextOf, page, script, scriptOf } from '../testkit';
import { chapterOf, factOf, handsOn, ledger, makeFacts, outcome } from './outcome';
import { walk } from './walk';

const check = (over: Partial<CheckMark> = {}, beat = 'ck'): Mark => ({
  beat, visit: 0, at: 1, k: 'check', hero: A, by: A, trait: 1, difficulty: 1, grit: 0, bonus: 0, dice: [3, 4], kept: [4, 3], total: 7, band: 'mixed', gritGain: 0, ...over,
});
const cross = (how: 'in-sync' | 'coin', beat = 'v'): Mark => ({ beat, visit: 0, at: 1, k: 'cross', picks: { [A]: 'x', [B]: 'y' }, labels: { x: 'The high way', y: 'The low way' }, plays: 'x', how });
const sources = { flags: (id: string) => (id === 'ch0' ? { paid: 2 } : id === 'ch3' ? { old: 1 } : {}) as Record<string, number>, knacks: ['steady-paws'], linesTied: ['ch0'], bothHere: true };

describe('facts', () => {
  it('reads content flags, those of other chapters, and the system ones', () => {
    const of = (key: string, cast = CAST): number => factOf(key, 'ch0', cast, sources);
    expect(['paid', 'nobody', 'ch3:old', 'sys-both-here', 'sys-fray-holding', 'sys-tied-ch0', 'sys-tied-ch1', 'sys-unsaid'].map((k) => of(k))).toEqual([2, 0, 1, 1, 0, 1, 0, 0]);
    expect(['sys-calling-lightkeeper', 'sys-calling-minder', 'sys-origin-saltmarsh', 'sys-temper-hopeful', 'sys-knack-steady-paws', 'sys-trait-wits-3', 'sys-trait-brawn-2'].map((k) => of(k)))
      .toEqual([1, 0, 1, 1, 1, 1, 0]);
    expect(of('sys-fray-holding', SOLO)).toBe(1);
  });
  it('freezes only what the script asks about', () => {
    const s = script({ start: [{ k: 'line', who: 'narrator', text: 'x', if: [{ flag: 'paid', op: 'gte', n: 2 }, { flag: 'none', op: 'unset' }, { flag: 'old', op: 'set', chapterId: 'ch3' }] }] });
    expect(makeFacts(s, 'ch0', CAST, sources)).toEqual({ paid: 2, 'ch3:old': 1 });
  });
});

describe('ledger', () => {
  it('clamps after every step, in order', () => {
    const start = { paws: 1, grit: 3, tether: 5 };
    expect(ledger([check({ band: 'setback' }), check({ grit: 1 })], start).grit).toBe(2); // 3 -> 3 -> 2, not 3
    expect(ledger([check({ grit: 1 }), check({ band: 'setback' })], start).grit).toBe(3);
    expect(ledger([check({ paw: B }), check({ paw: B })], start).paws).toBe(0);
    expect(ledger([cross('in-sync')], start).tether).toBe(5);
    expect(ledger([cross('in-sync'), cross('coin')], { ...start, tether: 2 }).tether).toBe(3);
  });
});

describe('outcome', () => {
  const s = script({
    start: [{ k: 'give', bundle: { mats: { rope: 1 }, flags: { seen: 1 } } }, { k: 'crossroads', id: 'v', together: true, options: [{ id: 'x', label: 'The high way', set: [{ flag: 'high', n: 2 }], give: { mats: { rope: 2 } } }, { id: 'y', label: 'The low way' }] },
      { k: 'check', id: 'ck', trait: 'wits', difficulty: 1, setback: 'bad', mixed: 'so', clean: 'so' }],
    bad: [{ k: 'line', who: 'narrator', text: 'It goes badly, at some length, and with a goose that would like everybody to know about it.' }], so: [],
  });
  const run = (p: PageDoc, more: object = {}) => outcome({ page: p, steps: walk(s, p, QUIET).steps, present: [A], tieup: false, ...more });

  it('adds up parcels, picks and flags once', () => {
    const p = page({ marks: [cross('in-sync'), check()] });
    const o = run(p, { start: { paws: 3, grit: 0, tether: 1 } });
    expect(o).toEqual({
      bundle: { mats: { rope: 3 } }, flags: { seen: 1, high: 2 }, result: 'done', took: [A, B], yarn: { band: 'mixed', trait: 'wits', total: 7, pick: 'The high way' },
      expedition: { paws: 3, grit: 0, tether: 2 },
    });
    expect(run(p, { start: { paws: 3, grit: 0, tether: 1 } })).toEqual(o);
  });
  it('tells a setback with its first line, cut to 60 characters', () => {
    const { yarn } = run(page({ marks: [cross('coin'), check({ band: 'setback', total: 3 })] }));
    expect(yarn).toMatchObject({ band: 'setback', trait: 'wits', total: 3 });
    expect(Array.from(String(yarn.line))).toHaveLength(60);
  });
  it('tells a scene without a check by its last decision', () => {
    expect(run(page({ marks: [cross('coin')] })).yarn).toEqual({ pick: 'The high way', how: 'coin', other: 'The low way' });
  });
  it('counts everybody who touched the page, and nobody else', () => {
    expect(handsOn(page({ marks: [check({ paw: B })] })).sort()).toEqual([A, B]);
    expect(handsOn(page({ marks: [check({ hero: FRAY })], votes: { 'v#0': { round: 0, nods: [B] } } })).sort()).toEqual([A, B]);
    expect(run(page({ marks: [] })).took).toEqual([A]);
    expect(run(page({ marks: [] }), { present: [A, B] }).took).toEqual([A, B]);
  });
});

describe('a tie-up', () => {
  it('pays up to the knot, and leaves the rest to the page', () => {
    const s = script({ start: [{ k: 'give', bundle: { mats: { rope: 1 } } }, { k: 'pull', id: 'p', pullId: 'x' }, { k: 'give', bundle: { mats: { rope: 9 } } }] });
    const p = page({ pull: { beat: 'p', ends: [{ by: A, step: 1, picks: [], doneAt: 1 }, { by: FRAY, step: 1, picks: [], doneAt: 1 }], swayTo: B } });
    const o = outcome({ page: p, steps: walk(s, p, QUIET).steps, present: [A, B], tieup: true });
    expect(o).toMatchObject({ bundle: { mats: { rope: 1 } }, result: 'tied', took: [A] });
  });
});

describe('with the installed content', () => {
  it('files a scene under the right chapter, and every way through it fits in one receipt', async () => {
    const index = await loadIndex([...manifest.chapters.map((c) => c.id), 'fx0']);
    const lookup = { all: index.all, get: <T,>(k: string, id: string) => index.get<T>(k as 'scene', id) };
    expect(chapterOf({ sceneId: 'ch4-b4', index: lookup, expeditionChapter: 'ch7', campaignChapter: 'ch5' })).toBe('ch4');
    expect(chapterOf({ sceneId: 'fx0-fork', index: lookup, expeditionChapter: 'ch7', campaignChapter: 'ch5' })).toBe('ch7');
    expect(chapterOf({ sceneId: 'fx0-fork', index: lookup, campaignChapter: 'ch5' })).toBe('fx0');
    for (const def of index.all('scene') as SceneDef[]) {
      const s = scriptOf(index, def.id);
      const open: PageDoc[] = [page({ sceneId: def.id })];
      for (let n = 0; open.length > 0 && n < 400; n++) {
        const p = open.pop()!;
        const w = walk(s, p, contextOf(index, p));
        if (w.gate) { open.push(...answers(w.gate, index, p).map((x) => ({ ...p, ...x }))); continue; }
        const o = outcome({ page: p, steps: w.steps, present: [A, B], tieup: false });
        expect(Object.keys(o.flags).length, def.id).toBeLessThanOrEqual(16);
        expect(Object.keys(o.bundle.mats ?? {}).length, def.id).toBeLessThanOrEqual(8);
        expect((o.bundle.items ?? []).length, def.id).toBeLessThanOrEqual(12);
        for (const v of Object.values(o.yarn)) expect(Array.from(String(v)).length, def.id).toBeLessThanOrEqual(60);
      }
    }
  }, 60_000);
});
