import { describe, expect, it } from 'vitest';
import {
  arrangeSteps, beatsOf, clampLength, feedFor, holdView, nextView, pickLabel, pickSurprise, resolveRound, resolveStep, samePick, tierFor,
  totalsLine,
} from './rules';
import type { StepOutcome, View, ViewState } from './rules';
import { checkCopy } from '@/kits/party-play-kit';
import type { KyDraft, KyPick, OptId } from './types';

const p = (opt: OptId): KyPick => ({ opt });
const typed = (text: string): KyPick => ({ opt: 'other', text });
const guessOther: KyPick = { opt: 'other' };
const M = ['ann', 'bo'] as const;

describe('samePick', () => {
  it('compares options', () => {
    expect(samePick(p('a'), p('a'))).toBe(true);
    expect(samePick(p('a'), p('b'))).toBe(false);
    expect(samePick(p('a'), typed('soup'))).toBe(false);
  });
  it('lets "Something else" land on any typed answer', () => {
    expect(samePick(typed('cold leftover curry'), guessOther)).toBe(true);
  });
  it('matches two typed answers only when they are close', () => {
    expect(samePick(typed('Mashed potato'), typed('mashed potatoes'))).toBe(true);
    expect(samePick(typed('Mashed potato'), typed('a long walk'))).toBe(false);
  });
});

describe('labels', () => {
  it('names the two members in member order for a who question', () => {
    const q = { options: 'who' as const };
    expect((['a', 'b', 'c', 'd'] as const).map((o) => pickLabel(q, p(o), ['Ann', 'Bo']))).toEqual(['Ann', 'Bo', 'Both of us', 'Neither of us']);
    expect(pickLabel(q, guessOther, ['Ann', 'Bo'])).toBe('Something else');
    expect(pickLabel({ options: ['x', 'y'] }, typed(' soup '), ['Ann', 'Bo'])).toBe('soup');
  });
});

describe('arrangeSteps', () => {
  const c = (id: string, depth: number, bottle = false) => ({ id, depth, bottle });
  const ids = (l: { id: string }[]) => l.map((x) => x.id).join('');
  it('goes from light to deeper and keeps equal depths in the order dealt', () => {
    expect(ids(arrangeSteps([c('a', 2), c('b', 1), c('c', 2), c('d', 1)]))).toBe('bdac');
  });
  it('puts the Swim card second to last', () => {
    expect(ids(arrangeSteps([c('a', 1), c('b', 2), c('c', 1), c('d', 2), c('S', 3)]))).toBe('acbSd');
  });
  it('never opens with a bottle', () => {
    expect(ids(arrangeSteps([c('B', 1, true), c('a', 1), c('b', 2)]))).toBe('aBb');
    expect(ids(arrangeSteps([c('B', 1, true), c('C', 1, true), c('b', 2)]))).toBe('bBC');
    expect(ids(arrangeSteps([c('B', 1, true)]))).toBe('B');
  });
  it('leaves its input alone', () => {
    const input = [c('a', 2), c('b', 1)];
    arrangeSteps(input);
    expect(ids(input)).toBe('ab');
  });
});

const entry = (answer: KyPick | null, prediction?: KyPick, note?: string): KyDraft => ({ answer, ...(prediction ? { prediction } : {}), ...(note ? { note } : {}) });

describe('resolveStep, Both Ways', () => {
  const run = (e0?: KyDraft, e1?: KyDraft) => resolveStep('me', 0, M, e0, e1);
  const kinds = (o: StepOutcome) => o.results.map((r) => `${r.family === 'me' ? r.subject : 'us'}:${r.kind}`);
  it('lands and misses in both directions', () => {
    const o = run(entry(p('a'), p('b'), 'after work'), entry(p('b'), p('c')));
    expect(kinds(o)).toEqual(['ann:discovery', 'bo:insync']);
    expect(o.results[0]).toMatchObject({ guesser: 'bo', answer: p('a'), guess: p('c'), note: 'after work' });
    expect([o.twin, o.both]).toEqual([false, true]);
  });
  it('shares an answer nobody guessed at', () => {
    expect(kinds(run(entry(p('a'), p('b')), entry(null)))).toEqual(['ann:shared']);
    expect(kinds(run(entry(null), entry(p('a'), p('b'))))).toEqual(['bo:shared']);
    expect(kinds(run(entry(p('a'), p('b')), undefined))).toEqual(['ann:shared']);
  });
  it('is empty when nobody answered', () => {
    expect(run(entry(null), entry(null))).toEqual({ step: 0, results: [], twin: false, both: false });
  });
  it('spots a Twin Tide', () => {
    expect(run(entry(p('a'), p('b')), entry(p('a'), p('b'))).twin).toBe(true);
  });
  it('shows the beats in the same order on both phones, taking turns to go first', () => {
    const e = entry(p('a'), p('a'));
    const first = (step: number) => { const r = beatsOf(resolveStep('me', step, M, e, e), M)[0]!; return r.family === 'me' && r.subject; };
    expect([first(0), first(1), first(2)]).toEqual(['ann', 'bo', 'ann']);
  });
});

describe('resolveStep, About Us', () => {
  const run = (e0?: KyDraft, e1?: KyDraft) => resolveStep('us', 3, M, e0, e1);
  it('covers every row of the table', () => {
    expect(run(entry(p('a')), entry(p('a'))).results).toMatchObject([{ kind: 'twin' }]);
    expect(run(entry(p('a'), undefined, 'hm'), entry(p('b'))).results).toEqual([
      { family: 'us', step: 3, kind: 'tellings', views: { ann: { pick: p('a'), note: 'hm' }, bo: { pick: p('b') } } }]);
    expect(run(entry(p('a')), entry(null)).results).toEqual([{ family: 'us', step: 3, kind: 'shared', views: { ann: { pick: p('a') } } }]);
    expect(run(entry(null), entry(null)).results).toEqual([]);
  });
});

describe('resolveRound', () => {
  const sheet: Record<string, KyDraft[]> = {
    ann: [entry(p('a'), p('a')), entry(p('b'), p('c')), entry(null), entry(p('d'), p('d'))],
    bo: [entry(p('a'), p('a')), entry(p('b'), p('d')), entry(p('c'), p('a')), entry(p('d'), p('d'))],
  };
  const go = (live: number[], family: 'me' | 'us' = 'me') => resolveRound({
    family, members: M, live, entry: (m, s) => sheet[m]?.[s], area: (s) => (family === 'us' ? 'us' : s < 2 ? 'food' : 'play'),
  });
  it('adds up shared totals only', () => {
    const o = go([0, 1, 2, 3]);
    expect(o.totals).toEqual({ answers: 7, pieces: 7, inSync: 4, discoveries: 2, twins: 3 });
    expect(o.areas).toEqual({ food: 4, play: 3 });
    expect(o.questions).toBe(4);
    expect(o.participants).toEqual(['ann', 'bo']);
  });
  it('knows nothing of a question that was set aside', () => {
    const o = go([0, 2]);
    expect(o.totals).toEqual({ answers: 3, pieces: 3, inSync: 2, discoveries: 0, twins: 1 });
    expect(o.steps.map((s) => s.step)).toEqual([0, 2]);
  });
  it('counts one piece per question about the two', () => {
    expect(go([0, 1, 2], 'us').totals).toEqual({ answers: 5, pieces: 3, inSync: 2, discoveries: 0, twins: 2 });
  });
  it('is empty without live questions', () => {
    expect(go([])).toEqual({ steps: [], totals: { answers: 0, pieces: 0, inSync: 0, discoveries: 0, twins: 0 }, areas: {}, questions: 0, participants: [] });
  });
});

describe('tierFor and lines', () => {
  it('pays by questions resolved, and only when both took part', () => {
    const t = (questions: number, n = 2) => tierFor({ questions, participants: ['ann', 'bo'].slice(0, n) });
    expect([t(1), t(2), t(3), t(4), t(7), t(5, 1), t(0, 0)]).toEqual(['none', 'quick', 'quick', 'standard', 'standard', 'none', 'none']);
  });
  it('speaks in totals', () => {
    expect(totalsLine({ discoveries: 3, inSync: 7 })).toBe('3 new discoveries · 7 in sync');
    expect(totalsLine({ discoveries: 1, inSync: 0 }, ', ')).toBe('1 new discovery');
    expect(totalsLine({ discoveries: 0, inSync: 4 })).toBe('4 in sync');
    expect(totalsLine({ discoveries: 0, inSync: 0 })).toBe('New coral on the reef'); // answers without a guess
    expect(checkCopy(totalsLine({ discoveries: 3, inSync: 7 }))).toEqual([]);
  });
  it('clamps a launch', () => { expect([0, 3, 9].map(clampLength)).toEqual([2, 3, 7]); });
});

const state = (o: Partial<Record<'sealedMine' | 'drafted' | 'revealed' | 'watched', number[]>> & { live?: number[]; perStep?: boolean }): ViewState => ({
  live: o.live ?? [0, 1, 2], perStep: o.perStep ?? false, sealedMine: new Set(o.sealedMine), drafted: new Set(o.drafted),
  revealed: new Set(o.revealed), watched: new Set(o.watched),
});

describe('nextView', () => {
  it('walks an async round', () => {
    expect(nextView(state({}))).toEqual({ kind: 'answer', step: 0 });
    expect(nextView(state({ drafted: [0, 2] }))).toEqual({ kind: 'answer', step: 1 });
    expect(nextView(state({ drafted: [0, 1, 2] }))).toEqual({ kind: 'review' });
    expect(nextView(state({ sealedMine: [0, 1, 2] }))).toEqual({ kind: 'sealed' });
    expect(nextView(state({ sealedMine: [0, 1, 2], revealed: [0, 1, 2] }))).toEqual({ kind: 'reveal', step: 0 });
    expect(nextView(state({ sealedMine: [0, 1, 2], revealed: [0, 1, 2], watched: [0] }))).toEqual({ kind: 'reveal', step: 1 });
    expect(nextView(state({ sealedMine: [0, 1, 2], revealed: [0, 1, 2], watched: [0, 1, 2] }))).toEqual({ kind: 'summary' });
  });
  it('lets a live player answer ahead, and pops first', () => {
    expect(nextView(state({ perStep: true, sealedMine: [0] }))).toEqual({ kind: 'answer', step: 1 });
    expect(nextView(state({ perStep: true, sealedMine: [0, 1], revealed: [0] }))).toEqual({ kind: 'reveal', step: 0 });
    expect(nextView(state({ perStep: true, sealedMine: [0, 1, 2], revealed: [0], watched: [0] }))).toEqual({ kind: 'sealed' });
  });
  it('skips over questions set aside', () => {
    expect(nextView(state({ live: [1, 2] }))).toEqual({ kind: 'answer', step: 1 });
    expect(nextView(state({ live: [] }))).toEqual({ kind: 'summary' });
  });
});

describe('holdView', () => {
  const hold = (v: View | null, s: ViewState) => holdView(v, s);
  it('never pulls anyone out of an answer', () => {
    const s = state({ perStep: true, sealedMine: [0], revealed: [0] });
    expect(hold({ kind: 'answer', step: 1 }, s)).toEqual({ kind: 'answer', step: 1 });
    expect(hold(null, s)).toEqual({ kind: 'reveal', step: 0 });
  });
  it('lets a finished async bubble wait for a tap, and pops a live one', () => {
    const done = { sealedMine: [0, 1, 2], revealed: [0, 1, 2] };
    expect(hold({ kind: 'sealed' }, state(done))).toEqual({ kind: 'sealed' });
    expect(hold({ kind: 'sealed' }, state({ ...done, perStep: true }))).toEqual({ kind: 'reveal', step: 0 });
  });
  it('allows a row to be edited from the review', () => {
    expect(hold({ kind: 'answer', step: 0 }, state({ drafted: [0, 1, 2] }))).toEqual({ kind: 'answer', step: 0 });
  });
  it('leaves a question that has just been set aside or sealed elsewhere', () => {
    expect(hold({ kind: 'answer', step: 0 }, state({ live: [1, 2] }))).toEqual({ kind: 'answer', step: 1 });
    expect(hold({ kind: 'review' }, state({ sealedMine: [0, 1, 2] }))).toEqual({ kind: 'sealed' });
  });
});

describe('pickSurprise', () => {
  const steps = (list: [KyDraft, KyDraft][], family: 'me' | 'us' = 'me') => list.map(([a, b], i) => resolveStep(family, i, M, a, b));
  const pick = (outcomes: StepOutcome[], mine: (KyPick | null)[] = [], depth = [1, 1, 1, 1]) =>
    pickSurprise({ outcomes, me: 'ann', depth: (s) => depth[s]!, mine: (s) => mine[s] ?? null });
  it('prefers a typed answer, then a note, then depth', () => {
    const list: [KyDraft, KyDraft][] = [
      [entry(p('a'), p('a')), entry(p('b'), p('a'))],
      [entry(p('a'), p('a')), entry(p('b'), p('a'), 'why not')],
      [entry(p('a'), p('a')), entry(typed('soup'), p('a'))],
    ];
    expect(pick(steps(list))).toEqual({ step: 2, kind: 'discovery' });
    expect(pick(steps(list.slice(0, 2)))).toEqual({ step: 1, kind: 'discovery' });
    expect(pick(steps(list.slice(0, 2)), [], [3, 1])).toEqual({ step: 0, kind: 'discovery' }); // 3 against 2 + 1: the tie goes to the first
  });
  it('gives a point when I assumed they were like me', () => {
    const list: [KyDraft, KyDraft][] = [[entry(p('a'), p('c')), entry(p('b'), p('a'))], [entry(p('a'), p('a')), entry(p('b'), p('a'))]];
    expect(pick(steps(list), [p('a'), p('a')])).toEqual({ step: 1, kind: 'discovery' });
  });
  it('ignores what they discovered about me', () => {
    expect(pick(steps([[entry(p('a'), p('b')), entry(p('b'), p('c'))]]))).toBeNull();
  });
  it('falls back to a typed or noted answer I called', () => {
    expect(pick(steps([[entry(p('a'), p('b')), entry(p('b'), p('a'), 'always')]]))).toEqual({ step: 0, kind: 'called' });
  });
  it('works for two tellings', () => {
    expect(pick(steps([[entry(p('a')), entry(p('a'))], [entry(p('a')), entry(p('b'))]], 'us'))).toEqual({ step: 1, kind: 'discovery' });
  });
});

describe('feedFor', () => {
  it('has one line for the first coral, milestones and stages, in that order', () => {
    expect(feedFor({ first: true, before: {}, after: { food: 4 } })).toBe('planted the first coral on the Discovery Reef');
    expect(feedFor({ first: false, before: { food: 8 }, after: { food: 12 } })).toBe('grew the Discovery Reef to 10 pieces');
    expect(feedFor({ first: false, before: { comforts: 8, food: 3 }, after: { comforts: 9, food: 3 } })).toBe('got the Comforts corner of the reef branching out');
    expect(feedFor({ first: false, before: { comforts: 24, food: 8 }, after: { comforts: 25, food: 9 } })).toBe('got the Comforts corner of the reef into full bloom');
    expect(feedFor({ first: false, before: { food: 5 }, after: { food: 6 } })).toBeNull();
    expect(feedFor({ first: true, before: {}, after: {} })).toBeNull();
  });
  it('names the highest milestone crossed', () => {
    expect(feedFor({ first: false, before: { us: 9 }, after: { us: 26 } })).toBe('grew the Discovery Reef to 25 pieces');
  });
});
