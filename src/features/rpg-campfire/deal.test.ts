import { describe, expect, it } from 'vitest';
import { loadChapter } from '@/kits/rpg-content';
import { readCamp } from './adapt';
import { EMBERS } from './content/embers';
import { FALLBACK_CAMP, FRAY_BANTER } from './content/lines';
import { SPARKS } from './content/sparks';
import { DAY, dealNight, dealPrompt, effectiveKettle, fraySnores, holds, kinOf } from './deal';
import type { DealInput } from './deal';
import { sayNames } from './say';
import type { AnswerDoc, Camp, Depth, NightDoc, PromptDef } from './types';

const BANK: PromptDef[] = [...SPARKS, ...EMBERS];
const pack = await loadChapter('ch1');
const GREENHUSH = readCamp({ camp: (id) => pack.camps?.find((c) => c.id === id), banter: (id) => pack.banter?.find((b) => b.id === id) }, 'ch1-camp', 'a', FALLBACK_CAMP);
const LOCAL = (pack.prompts ?? []) as PromptDef[];
const T0 = Date.UTC(2026, 0, 1);

const input = (over: Partial<DealInput> = {}): DealInput => ({
  seed: 'c-1', runId: 'r1', kind: 'camp', now: T0, chapterId: 'ch1', regionId: 'greenhush', camp: GREENHUSH,
  heroes: { a: { name: 'Wren', temps: ['wry', 'gentle'] }, b: { name: 'Mo', temps: ['bold', 'dreamy'] } },
  fray: null, frayBanter: FRAY_BANTER, past: [], answers: [], depth: 'embers', flag: () => undefined, lodgers: [], prompts: BANK, say: sayNames, ...over,
});
const answered = (n: NightDoc, at = n.openedAt): AnswerDoc => ({ v: 1, runId: n.runId, memberId: 'm-a', promptId: n.prompt.id, text: 'x', extra: null, choice: null, sealedAt: at });

/** A long campaign: a camp a day, every question answered. */
function live(nights: number, over: Partial<DealInput> = {}, skip: (i: number) => boolean = () => false): { nights: NightDoc[]; answers: AnswerDoc[] } {
  const past: NightDoc[] = [];
  const answers: AnswerDoc[] = [];
  for (let i = 0; i < nights; i++) {
    const n = dealNight(input({ runId: `run-${i}`, now: T0 + i * DAY, past, answers, ...over }));
    past.push(n);
    if (!skip(i)) answers.push(answered(n));
  }
  return { nights: past, answers };
}

describe('a night', () => {
  it('is the same on both phones, in whatever order the documents arrived', () => {
    const { nights, answers } = live(12);
    const one = dealNight(input({ runId: 'next', past: nights, answers }));
    const two = dealNight(input({ runId: 'next', past: [...nights].reverse(), answers: [...answers].reverse(), prompts: [...BANK].reverse() }));
    expect(two).toEqual(one);
    expect(dealNight(input({ runId: 'other', past: nights, answers }))).not.toEqual({ ...one, runId: 'other' });
  });

  it('fits its document: at most six lines and 3 KB, names filled in', () => {
    for (const n of live(40, { prompts: [...BANK, ...LOCAL] }).nights) {
      expect(new TextEncoder().encode(JSON.stringify(n)).length).toBeLessThan(3000);
      expect(n.banter!.lines.length).toBeGreaterThan(1);
      expect(n.banter!.lines.length).toBeLessThanOrEqual(6);
      expect(JSON.stringify([n.vignette, n.banter])).not.toMatch(/[{}](?=[abpq]['}])/);
    }
  });

  it('shows every vignette that fits before one comes back, and never the same twice running', () => {
    const plain = GREENHUSH.vignettes.filter((v) => !v.if && !v.lodger).length;
    const ids = live(20).nights.map((n) => n.vignette!.id);
    expect(new Set(ids.slice(0, plain)).size).toBe(plain);
    ids.forEach((id, i) => { if (i) expect(id).not.toBe(ids[i - 1]); });
    expect(ids.some((id) => id.endsWith(':long-way'))).toBe(false);
    const flagged = live(plain + 1, { flag: (f) => (f === 'long-way' ? 1 : undefined) }).nights.map((n) => n.vignette!.id);
    expect(flagged).toContain('ch1-camp:long-way');
  });

  it('keeps a lodger\'s line for when they have moved in', () => {
    const camp: Camp = { ...GREENHUSH, vignettes: [{ id: 'all', text: 'All.' }, { id: 'crab', text: 'Crab.', lodger: 'crab' }] };
    expect(live(4, { camp }).nights.every((n) => n.vignette!.text === 'All.')).toBe(true);
    expect(live(2, { camp, lodgers: ['crab'] }).nights.map((n) => n.vignette!.text).sort()).toEqual(['All.', 'Crab.']);
  });

  it('banter suits both heroes and is not heard twice while anything is new', () => {
    const { nights } = live(30);
    const kin = kinOf(GREENHUSH.banter);
    const byId = new Map(GREENHUSH.banter.map((x) => [x.id, x]));
    const fitting = GREENHUSH.banter.filter((x) => (x.temps.a ?? ['wry'])[0]!.match(/wry|gentle/) && (x.temps.b ?? ['bold'])[0]!.match(/bold|dreamy/));
    const families = new Set(fitting.map((x) => kin.get(x.id))).size;
    for (const n of nights) {
      const { temps } = byId.get(n.banter!.id)!;
      if (temps.a) expect(['wry', 'gentle']).toContain(temps.a[0]);
      if (temps.b) expect(['bold', 'dreamy']).toContain(temps.b[0]);
    }
    const heard = nights.slice(0, families).map((n) => kin.get(n.banter!.id));
    expect(new Set(heard).size).toBe(families);
  });

  it('a variant follows the speaker: first Temperament, then the second, then the plain words', () => {
    const line = (by: Record<string, string>): Camp => ({ ...GREENHUSH, banter: [{ id: 'one', temps: {}, lines: [{ who: 'a', text: 'plain {b}', by }] }] });
    const said = (by: Record<string, string>): string => dealNight(input({ camp: line(by) })).banter!.lines[0]!.text;
    expect(said({ gentle: 'soft', wry: 'dry' })).toBe('dry');
    expect(said({ gentle: 'soft' })).toBe('soft');
    expect(said({ bold: 'loud' })).toBe('plain Mo');
  });

  it('a festival has the Kettle only', () => {
    expect(dealNight(input({ kind: 'festival', camp: null }))).toMatchObject({ kind: 'festival', vignette: null, banter: null, prompt: { depth: 'sparks' } });
  });

  it('Fray never speaks: the one Tender does, from their own seat', () => {
    const b = dealNight(input({ fray: 'b' })).banter!;
    expect(b.id).toMatch(/^fray:/);
    expect(b.lines.filter((l) => l.who === 'b').every((l) => l.text.startsWith('('))).toBe(true);
    expect(dealNight(input({ fray: 'a' })).banter!.lines.filter((l) => l.who === 'a').every((l) => l.text.startsWith('('))).toBe(true);
  });

  it('about one camp in twelve, somebody snores', () => {
    const n = Array.from({ length: 1200 }, (_, i) => fraySnores('c-1', `run-${i}`)).filter(Boolean).length;
    expect(n).toBeGreaterThan(60);
    expect(n).toBeLessThan(145);
  });
});

describe('the question', () => {
  it('goes as deep as both are up for', () => {
    const depths: (Depth | undefined)[] = [undefined, 'sparks', 'embers', 'deep-coals'];
    for (const a of depths) for (const b of depths) expect(effectiveKettle(a, b), `${a}, ${b}`).toBe(a === 'sparks' || b === 'sparks' ? 'sparks' : 'embers');
  });

  it('starts with three nights of Sparks, then takes turns by the nights that were answered', () => {
    const d = live(12).nights.map((n) => n.prompt.depth);
    expect(d.slice(0, 3)).toEqual(['sparks', 'sparks', 'sparks']);
    expect(d.slice(3)).toEqual(['embers', 'sparks', 'embers', 'sparks', 'embers', 'sparks', 'embers', 'sparks', 'embers']);
    // nights that were passed do not turn the page
    expect(live(8, {}, () => true).nights.every((n) => n.prompt.depth === 'sparks')).toBe(true);
  });

  it('stays with Sparks when that is as deep as one of them goes', () => {
    expect(live(60, { depth: 'sparks' }).nights.every((n) => n.prompt.depth === 'sparks')).toBe(true);
  });

  it('never repeats in 120 nights with one bank', () => {
    const { nights } = live(120);
    expect(BANK).toHaveLength(120);
    expect(new Set(nights.map((n) => n.prompt.id)).size).toBe(120);
    expect(nights.every((n) => n.prompt.round === 1)).toBe(true);
  });

  it('a question that was passed waits until the new ones are gone', () => {
    const { nights } = live(60, {}, () => true);
    expect(new Set(nights.map((n) => n.prompt.id)).size).toBe(60);
  });

  it('a form rests for two nights while there is another', () => {
    const forms = live(50).nights.map((n) => n.prompt.form);
    forms.forEach((f, i) => expect(forms.slice(Math.max(0, i - 2), i)).not.toContain(f));
  });

  it('every second night the chapter asks its own, while it has any', () => {
    const { nights } = live(12, { prompts: [...BANK, ...LOCAL] });
    const local = nights.map((n) => n.prompt.id.startsWith('ch1-'));
    expect(local.filter(Boolean)).toHaveLength(LOCAL.length);
    expect(local[1]).toBe(true);
    nights.forEach((_, i) => { if (i % 2 === 0) expect(local[i] && i < 6).toBe(false); });
  });

  it('comes back only when the bank is empty and 90 days have gone by', () => {
    const { nights, answers } = live(120);
    const next = (now: number): NightDoc => dealNight(input({ runId: 'late', now, past: nights, answers }));
    const soon = next(T0 + 60 * DAY + 1);
    expect(soon.prompt).toMatchObject({ id: nights[0]!.prompt.id, round: 1 });
    const back = next(T0 + 120 * DAY);
    expect(back.prompt).toMatchObject({ id: nights[0]!.prompt.id, round: 2 });
    const third = dealNight(input({ runId: 'later', now: T0 + 400 * DAY, past: [...nights, back], answers: [...answers.slice(0, 1), answered(back, T0 + 120 * DAY), ...answers.slice(1).map((x) => ({ ...x, sealedAt: T0 + 300 * DAY }))] }));
    expect(third.prompt).toMatchObject({ id: nights[0]!.prompt.id, round: 3 });
  });

  it('with Fray in the second place nothing needs a second pen', () => {
    for (const { prompt } of live(90, { fray: 'b' }).nights) expect(['guess', 'co-written', 'naming']).not.toContain(prompt.form);
  });

  it('another question is another question, and the one put aside is not used up', () => {
    const d = input();
    const first = dealNight(d).prompt;
    const second = dealPrompt(d, [first.id]);
    const third = dealPrompt(d, [first.id, second.id]);
    expect(new Set([first.id, second.id, third.id]).size).toBe(3);
    const only = dealNight(input({ runId: 'r9', prompts: [first], past: [{ ...dealNight(d), prompt: second, setAside: [first.id] }] }));
    expect(only.prompt).toEqual({ ...first, round: 1 });
  });

  it('there is always one, even from a tiny bank with everything put aside', () => {
    const one = [SPARKS[0]!];
    expect(dealPrompt(input({ prompts: one }), [one[0]!.id])).toMatchObject({ id: one[0]!.id, round: 1 });
  });
});

it('conditions read a flag that was never set as nothing', () => {
  const flag = (name: string): number | undefined => ({ two: 2 })[name];
  expect(holds({ flag: 'two', op: 'set' }, flag)).toBe(true);
  expect(holds({ flag: 'no', op: 'set' }, flag)).toBe(false);
  expect(holds({ flag: 'no', op: 'unset' }, flag)).toBe(true);
  expect(holds({ flag: 'two', op: 'eq', n: 2 }, flag)).toBe(true);
  expect(holds({ flag: 'two', op: 'gte', n: 3 }, flag)).toBe(false);
  expect(holds({ flag: 'no', op: 'lt', n: 1 }, flag)).toBe(true);
});
