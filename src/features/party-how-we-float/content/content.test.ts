import { describe, expect, it } from 'vitest';
import { lintDeck } from '@/kits/party-deck-kit';
import { checkCopy, seeded } from '@/kits/party-play-kit';
import { ALL_QUIZ_IDS, CONTENT_ORDER, loadQuiz, quizDeck } from '../deck';
import { bandOf, contribution, lineText, spotOf } from '../logic/score';
import { BANDS } from '../types';
import type { FloatAnswer, LineQuiz, Question, Quiz, Three } from '../types';
import { SHELF } from './shelf';

const quizzes: Quiz[] = await Promise.all(ALL_QUIZ_IDS.map(loadQuiz));
const lineQuizzes = quizzes.filter((q): q is LineQuiz => q.kind === 'lines');
const len = (s: string): number => Array.from(s).length;

/** Question counts and line ids as designed (spec 6.1). */
const PLAN: Record<string, [questions: number, lines: string[]]> = {
  recharge: [10, ['folk', 'motion', 'rest']], trips: [12, ['plan', 'tempo', 'nest']], clock: [9, ['peak', 'dawn', 'dusk']],
  cheers: [10, ['crowd', 'secret', 'fuss']], nest: [10, ['tidy', 'rhythm', 'keep']], battery: [10, ['warmup', 'exit', 'after']],
  dares: [10, ['new', 'leap', 'spice']], forks: [10, ['speed', 'compass', 'aloud']], gifts: [9, ['use', 'when', 'hint']],
  soothe: [9, ['near', 'help', 'tone']], coins: [8, ['pace', 'zoom', 'chat']],
};

/** Every answer worth telling apart: enough to find the lowest and highest thing a question can say. */
function everyAnswer(q: Question): FloatAnswer[] {
  if (q.form === 'pick') return q.options.map((o) => ({ k: 'pick', opt: o.id }));
  if (q.form === 'slide') return [0, 100].map((v) => ({ k: 'slide', v }));
  if (q.form === 'toss') return [{ k: 'toss', opt: 'a' }, { k: 'toss', opt: 'b' }];
  const ids = q.items.map((o) => o.id);
  return ids.flatMap((x) => ids.flatMap((y) => ids.filter((z) => x !== y && y !== z && x !== z).map((z): FloatAnswer => ({ k: 'rank', top: [x, y, z] }))));
}
const range = (q: Question, line: string): number[] => everyAnswer(q).map((a) => contribution(q, a, line)).filter((v): v is number => v !== null);

function randomAnswer(q: Question, int: (min: number, max: number) => number): FloatAnswer {
  if (q.form === 'slide') return { k: 'slide', v: int(0, 20) * 5 };
  if (q.form === 'toss') return { k: 'toss', opt: int(0, 1) ? 'a' : 'b' };
  if (q.form === 'pick') return { k: 'pick', opt: q.options[int(0, 3)]!.id };
  const left = q.items.map((o) => o.id);
  return { k: 'rank', top: [0, 1, 2].map(() => left.splice(int(0, left.length - 1), 1)[0]!) as Three };
}

function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  return value && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];
}

describe('the shelf', () => {
  it('is clean under the shared lint', () => {
    expect(lintDeck(SHELF, { maxHeat: 1, require: ['category', 'mood', 'minutes'] })).toEqual([]);
  });
  it('lists all twelve quizzes with the right body behind each', () => {
    expect(SHELF.map((c) => c.id)).toEqual(CONTENT_ORDER);
    expect(quizDeck.def.packs[0]!.count).toBe(SHELF.length);
    for (const c of SHELF) {
      const quiz = quizzes.find((q) => q.id === c.id)!;
      expect(quiz.slug).toBe(c.slug);
      expect(quiz.rev).toBe(c.rev);
      expect(c.count).toBe(quiz.kind === 'lines' ? quiz.questions.filter((q) => !q.retired).length : 2);
      if (quiz.kind === 'lines') expect(c.lines.map((l) => l.toLowerCase())).toEqual(quiz.lines.map((l) => `${l.low} to ${l.high}`.toLowerCase()));
      expect(len(c.pitch)).toBeLessThanOrEqual(32);
      expect(len(c.glyph)).toBeLessThanOrEqual(16);
    }
  });
  it('tags the two sensitive quizzes and only those', () => {
    expect(SHELF.filter((c) => c.topics?.length).map((c) => [c.slug, c.topics])).toEqual([['soothe', ['health']], ['coins', ['money']]]);
    expect(SHELF.every((c) => c.heat === 0)).toBe(true);
  });
});

describe.each(lineQuizzes.map((q) => [q.slug, q] as const))('%s', (slug, quiz) => {
  it('has the planned lines and questions, with unique ids', () => {
    const [count, lines] = PLAN[slug]!;
    expect(quiz.lines.map((l) => l.id)).toEqual(lines);
    expect(quiz.questions).toHaveLength(count);
    expect(new Set(quiz.questions.map((q) => q.id)).size).toBe(count);
    for (const q of quiz.questions) expect(q.id).toMatch(new RegExp(`^${slug}\\.q\\d\\d$`));
    expect(new Set(quiz.tries.map((t) => t.id)).size).toBe(quiz.tries.length);
  });

  it('mixes the four forms', () => {
    const forms = quiz.questions.map((q) => q.form);
    expect(new Set(forms).size).toBe(4);
    expect(forms.filter((f) => f === 'pick').length).toBeLessThanOrEqual(forms.length / 2);
    expect(forms.filter((f, i) => f === forms[i - 1])).toEqual([]);
    for (const q of quiz.questions) {
      if (q.form === 'pick') expect(q.options).toHaveLength(4);
      if (q.form === 'rank') expect([5, 6]).toContain(q.items.length);
    }
  });

  it('gives every line enough to go on, and both ends within reach', () => {
    for (const line of quiz.lines) {
      const ranges = quiz.questions.map((q) => range(q, line.id)).filter((r) => r.length);
      expect(ranges.length, line.id).toBeGreaterThanOrEqual(4);
      const mean = (list: number[]): number => list.reduce((a, b) => a + b, 0) / list.length;
      expect(mean(ranges.map((r) => Math.min(...r))), `${line.id} low`).toBeLessThanOrEqual(25);
      expect(mean(ranges.map((r) => Math.max(...r))), `${line.id} high`).toBeGreaterThanOrEqual(75);
    }
  });

  it('spreads people out: random pairs rarely sit in the middle on every line at once', () => {
    const { int } = seeded(slug);
    const person = (): Record<string, FloatAnswer> => Object.fromEntries(quiz.questions.map((q) => [q.id, randomAnswer(q, int)]));
    const pairs = Array.from({ length: 300 }, () => {
      const [a, b] = [person(), person()];
      return quiz.lines.map((line) => {
        const [x, y] = [a, b].map((p) => spotOf(quiz.questions, line.id, (id) => p![id]));
        return x === null || y === null ? null : bandOf(x!, y!);
      });
    });
    expect(pairs.filter((bands) => bands.every((b) => b === 'nearMid')).length / pairs.length).toBeLessThan(0.2);
    // And no line is dead: whoever answers, every line shows several of its texts.
    quiz.lines.forEach((line, i) => expect(new Set(pairs.map((bands) => bands[i]).filter(Boolean)).size, line.id).toBeGreaterThanOrEqual(4));
  });

  it('only points at its own lines, between 0 and 100', () => {
    const ids = quiz.lines.map((l) => l.id);
    for (const q of quiz.questions) {
      const ats = q.form === 'pick' ? q.options.map((o) => o.at) : q.form === 'rank' ? q.items.map((o) => o.at) : q.form === 'toss' ? [q.a.at, q.b.at] : [{ [q.line]: 0 }];
      for (const [line, v] of ats.flatMap((at) => Object.entries(at ?? {}))) {
        expect(ids, q.id).toContain(line);
        expect(v >= 0 && v <= 100, q.id).toBe(true);
      }
    }
  });

  it('keeps to the length limits', () => {
    const long: string[] = [];
    const max = (s: string, n: number): void => { if (len(s) > n || !s || s !== s.trim()) long.push(`${len(s)}/${n}: ${s}`); };
    for (const q of quiz.questions) {
      max(q.text, 90); max(q.label, 40); max(q.nudge, 70);
      if (q.form === 'pick') q.options.forEach((o) => max(o.text, 40));
      if (q.form === 'rank') q.items.forEach((o) => max(o.text, 40));
      if (q.form === 'toss') [q.a, q.b].forEach((o) => max(o.text, 40));
      if (q.form === 'slide') { max(q.low, 24); max(q.high, 24); }
    }
    for (const l of quiz.lines) { max(l.low, 24); max(l.high, 24); BANDS.forEach((b) => max(l.texts[b], 200)); }
    for (const o of Object.values(quiz.openers)) { max(o.title, 40); max(o.text, 160); }
    for (const t of quiz.tries) max(t.text, 140);
    expect(long).toEqual([]);
  });

  it('labels questions with things, not with people', () => {
    expect(quiz.questions.filter((q) => /\b(you|your|yours|my|mine|our)\b/i.test(q.label) || /[.?!…]$/.test(q.label)).map((q) => q.label)).toEqual([]);
  });

  it('names people only where two spots differ', () => {
    for (const l of quiz.lines) {
      for (const band of BANDS) {
        const differs = band === 'apart' || band === 'opposite';
        for (const slot of ['{low}', '{high}']) expect(l.texts[band].includes(slot), `${l.id} ${band} ${slot}`).toBe(differs);
      }
    }
    const rest = strings([quiz.blurb, quiz.questions, quiz.openers, quiz.tries]);
    expect(rest.filter((s) => /[{}]/.test(s))).toEqual([]);
  });

  it('has an idea for every line and at least two for anyone', () => {
    expect(quiz.tries).toHaveLength(6);
    expect(quiz.tries.filter((t) => t.when === 'any').length).toBeGreaterThanOrEqual(2);
    for (const l of quiz.lines) {
      for (const band of ['apart', 'opposite'] as const) {
        expect(quiz.tries.some((t) => t.when !== 'any' && t.when.line === l.id && t.when.bands.includes(band))).toBe(true);
      }
    }
  });
});

describe('Warm Fuzzies', () => {
  const quiz = quizzes.find((q) => q.kind === 'fuzzies')!;
  it('has ten complete gestures', () => {
    if (quiz.kind !== 'fuzzies') throw new Error('unreachable');
    expect(new Set(quiz.gestures.map((g) => g.id)).size).toBe(10);
    for (const g of quiz.gestures) {
      expect(len(g.text)).toBeLessThanOrEqual(60);
      expect(len(g.tryText)).toBeLessThanOrEqual(140);
      expect(len(g.nudge)).toBeLessThanOrEqual(70);
    }
  });
});

describe('the copy rules, over every string of every quiz', () => {
  const BANNED = /\b(types?|scores?|scored|match|matches|matched|matching|result says|you are an?|he|she|him|her|his|hers|husband|wife|boyfriend|girlfriend|soulmates?)\b|%/i;
  const NAMES = ['Al', 'Maximiliane-Theodora'];
  const all = [...strings(SHELF), ...quizzes.flatMap((q) => strings(q))];
  const filled = lineQuizzes.flatMap((q) => q.lines.flatMap((line) => BANDS.flatMap((band) => NAMES.map((name, i) => lineText(
    { line, band, spots: { a: 10, b: 90 } }, { id: 'a', name }, { id: 'b', name: NAMES[1 - i]! })))));

  it('has names of 2 and 20 characters to try', () => { expect(NAMES.map(len)).toEqual([2, 20]); });
  it('uses no banned word', () => { expect([...all, ...filled].filter((s) => BANNED.test(s))).toEqual([]); });
  it('passes the copy law', () => { expect([...all, ...filled].filter((s) => checkCopy(s).length)).toEqual([]); });
  it('leaves no slot unfilled', () => { expect(filled.filter((s) => /[{}]/.test(s))).toEqual([]); });
  it('never asks the same thing twice', () => {
    const texts = lineQuizzes.flatMap((q) => q.questions.map((x) => x.text.toLowerCase()));
    expect(texts).toHaveLength(107);
    expect(texts.filter((t, i) => texts.indexOf(t) !== i)).toEqual([]);
  });
});
