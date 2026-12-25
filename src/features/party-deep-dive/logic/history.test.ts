import { describe, expect, it } from 'vitest';
import { exchangesOf, lastAnsweredOf, purgeTargets } from './history';
import type { DocLike, PurgeInput } from './history';
import { KEEP_WINDOW_MS, newPlan, ORPHAN_TTL_MS } from './plan';
import type { Answer, Depth, Draft, Heat, Plan } from './plan';

const T0 = 1_000_000_000;
const doc = (sid: string, slot: number, by: string, over: Partial<Answer> = {}, at = T0): DocLike<Answer> => ({
  id: `${sid}.${slot}.${by}`, createdBy: by, createdAt: at, updatedAt: at,
  data: { sessionId: sid, slot, cardId: `c${slot}`, depth: 2, heat: 0, kind: 'typed', text: `${by}${slot}`, ...over },
});
const pair = (sid: string, slot: number, a: Partial<Answer> = {}, b: Partial<Answer> = a): DocLike<Answer>[] =>
  [doc(sid, slot, 'a', a), doc(sid, slot, 'b', b, T0 + 5)];
const deep = { depth: 4 as Depth };
const warm = { heat: 2 as Heat };
const plan = (sid: string, over: Partial<Plan> = {}): Plan => ({ ...newPlan(sid, 5, 'deck'), ...over });

describe('exchangesOf', () => {
  it('pairs two opened answers to the same card, newest first', () => {
    const out = exchangesOf([...pair('s', 0), doc('s', 1, 'a', {}, T0 + 50), doc('s', 1, 'b', { kind: 'aloud', text: undefined }, T0 + 60)]);
    expect(out.map((e) => e.slot)).toEqual([1, 0]);
    expect(out[1]).toMatchObject({ key: 's.0', cardId: 'c0', at: T0 + 5, kept: true, needsKeep: false });
    expect(out[1]!.answers.a).toMatchObject({ kind: 'typed', text: 'a0' });
    expect(out[0]!.answers.b).toEqual({ docId: 's.1.b', kind: 'aloud', keep: false });
  });
  it('leaves out what is alone, locked, about another card or drifted', () => {
    expect(exchangesOf([doc('s', 0, 'a')])).toEqual([]);
    expect(exchangesOf([doc('s', 0, 'a'), { ...doc('s', 0, 'b'), locked: true, data: undefined }])).toEqual([]);
    expect(exchangesOf(pair('s', 0, {}, { cardId: 'other' }))).toEqual([]);
    expect(exchangesOf(pair('s', 0), () => true)).toEqual([]);
  });
  it('handles session ids with dots', () => {
    expect(exchangesOf(pair('ho.night.2', 1))[0]).toMatchObject({ key: 'ho.night.2.1', sessionId: 'ho.night.2', slot: 1 });
  });
  it('keeps a Dive or Warm exchange only when both say so', () => {
    expect(exchangesOf(pair('s', 0, deep))[0]!.kept).toBe(false);
    expect(exchangesOf(pair('s', 0, { ...deep, keep: true }, deep))[0]!.kept).toBe(false);
    expect(exchangesOf(pair('s', 0, { ...warm, keep: true }))[0]!.kept).toBe(true);
  });
  it('knows when a card was last talked about', () => {
    const out = exchangesOf([...pair('s', 0), ...pair('t', 0).map((d) => ({ ...d, createdAt: d.createdAt + 100 }))]);
    expect(lastAnsweredOf(out).get('c0')).toBe(T0 + 105);
  });
});

describe('purgeTargets', () => {
  const run = (over: Partial<PurgeInput>) => purgeTargets({
    answers: [], drafts: [], plans: new Map([['s', plan('s')]]), me: 'a', members: ['a', 'b'], now: T0 + 1000, ...over,
  });
  it('clears an unkept Dive exchange once both have closed the Summary', () => {
    const answers = pair('s', 0, { ...deep, keep: true }, deep);
    expect(run({ answers }).answers).toEqual([]);
    expect(run({ answers, plans: new Map([['s', plan('s', { closed: { a: true } })]]) }).answers).toEqual([]);
    expect(run({ answers, plans: new Map([['s', plan('s', { closed: { a: true, b: true } })]]) }).answers).toEqual(['s.0.a', 's.0.b']);
  });
  it('counts the day only once both have seen the reveal', () => {
    const answers = pair('s', 0, deep);
    const late = T0 + 5 + KEEP_WINDOW_MS;
    const seen = (...who: string[]) => new Map([['s', plan('s', { seen: Object.fromEntries(who.map((m) => [m, { 0: true as const }])) })]]);
    expect(run({ answers, plans: seen('a', 'b'), now: late - 1 }).answers).toEqual([]);
    expect(run({ answers, plans: seen('a', 'b'), now: late }).answers).toHaveLength(2);
    expect(run({ answers, plans: seen('a'), now: T0 + 3 * KEEP_WINDOW_MS }).answers).toEqual([]);
    expect(run({ answers, plans: seen('a'), now: T0 + 5 + ORPHAN_TTL_MS }).answers).toHaveLength(2);
    expect(run({ answers, plans: new Map(), now: late }).answers).toHaveLength(2);
  });
  it('never touches a kept or an ordinary exchange', () => {
    const answers = [...pair('s', 0, { ...deep, keep: true }), ...pair('s', 1)];
    const plans = new Map([['s', plan('s', { closed: { a: true, b: true } })]]);
    expect(run({ answers, plans, now: T0 + 400 * KEEP_WINDOW_MS }).answers).toEqual([]);
  });
  it('clears my own answers that can never pair, and only mine', () => {
    const slots = { 0: { kind: 'prompt' as const, cardId: 'c0', depth: 2 as Depth, heat: 0 as Heat, src: 'pack' as const, drifted: true as const },
      1: { kind: 'prompt' as const, cardId: 'new', depth: 2 as Depth, heat: 0 as Heat, src: 'pack' as const },
      2: { kind: 'prompt' as const, cardId: 'c2', depth: 2 as Depth, heat: 0 as Heat, src: 'pack' as const } };
    const answers = [doc('s', 0, 'a'), doc('s', 1, 'a'), doc('s', 2, 'a'), doc('s', 0, 'b')];
    expect(run({ answers, plans: new Map([['s', plan('s', { slots })]]) }).answers).toEqual(['s.0.a', 's.1.a']);
    expect(run({ answers: [doc('s', 2, 'a')], plans: new Map([['s', plan('s', { slots, closed: { a: true } })]]) }).answers).toEqual(['s.2.a']);
    expect(run({ answers: [doc('s', 2, 'a')], now: T0 + ORPHAN_TTL_MS }).answers).toEqual(['s.2.a']);
  });
  it('gives a missing plan a day to arrive', () => {
    const answers = [doc('gone', 0, 'a')];
    expect(run({ answers }).answers).toEqual([]);
    expect(run({ answers, now: T0 + KEEP_WINDOW_MS }).answers).toEqual(['gone.0.a']);
  });
  it('clears drafts of finished dives', () => {
    const draft = (sid: string): DocLike<Draft> => ({ id: `${sid}.1.a`, createdBy: 'a', createdAt: T0, updatedAt: T0, data: { text: 'x' } });
    const plans = new Map([['s', plan('s')], ['t', plan('t', { closed: { a: true } })]]);
    expect(run({ drafts: [draft('s'), draft('t'), draft('gone')], plans }).drafts).toEqual(['t.1.a']);
    expect(run({ drafts: [draft('gone')], plans, now: T0 + KEEP_WINDOW_MS }).drafts).toEqual(['gone.1.a']);
  });
});
