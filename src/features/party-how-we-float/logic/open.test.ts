import { describe, expect, it } from 'vitest';
import { SHELF } from '../content/shelf';
import { pack, slide, toss } from './fixtures';
import { SEASON_MS, copiedAnswers, openingFor, pickLaunchQuiz, shelfOrder } from './open';
import type { Listed, Lists } from './open';
import type { SavedReading } from './reading';

const Q = 'float-0002';
const s = (id: string, o: Partial<Listed> & { quizId?: string } = {}): Listed =>
  ({ id, createdBy: 'me', createdAt: 1, config: { v: 1, quizId: o.quizId ?? Q, quizRev: 1 }, ...o });
const none: Lists = { toReveal: [], forMe: [], resumable: [], mineWaiting: [], canBank: true };

describe('opening a quiz', () => {
  it('takes the first list that has it', () => {
    const full: Lists = { toReveal: [s('r')], forMe: [s('f')], resumable: [s('c')], mineWaiting: [s('w')], canBank: false };
    expect(openingFor(Q, full, 'me')).toEqual({ go: 'reveal', id: 'r' });
    expect(openingFor(Q, { ...full, toReveal: [] }, 'me')).toEqual({ go: 'answer', id: 'f' });
    expect(openingFor(Q, { ...full, toReveal: [], forMe: [] }, 'me')).toEqual({ go: 'continue', id: 'c' });
    expect(openingFor(Q, { ...full, toReveal: [], forMe: [], resumable: [] }, 'me')).toEqual({ go: 'preview', id: 'w' });
    expect(openingFor(Q, none, 'me')).toEqual({ go: 'create' });
    expect(openingFor(Q, { ...none, canBank: false }, 'me')).toEqual({ go: 'full' });
  });
  it('looks at this quiz only, oldest first', () => {
    expect(openingFor(Q, { ...none, forMe: [s('x', { quizId: 'float-0003' })] }, 'me')).toEqual({ go: 'create' });
    expect(openingFor(Q, { ...none, toReveal: [s('late', { createdAt: 9 }), s('early')] }, 'me')).toEqual({ go: 'reveal', id: 'early' });
  });
  it("joins a session the partner opened, but not to get past a full raft", () => {
    const theirs = { ...none, resumable: [s('t', { createdBy: 'you' })] };
    expect(openingFor(Q, theirs, 'me')).toEqual({ go: 'continue', id: 't' });
    expect(openingFor(Q, { ...theirs, canBank: false }, 'me')).toEqual({ go: 'full' });
    expect(openingFor(Q, { ...theirs, canBank: false }, 'me', new Set(['t']))).toEqual({ go: 'continue', id: 't' });
    expect(openingFor(Q, { ...none, resumable: [s('t', { createdBy: 'you', createdAt: 0 }), s('m')] }, 'me')).toEqual({ go: 'continue', id: 'm' });
  });
});

describe('the order of the shelf', () => {
  const card = (quizId: string, at: number): SavedReading => ({ id: `${quizId}${at}`, data: { v: 1, quizId, quizRev: 1, at, answers: {}, places: {} } });
  it('puts new ones first, then a season old, then the rest by age', () => {
    const now = SEASON_MS * 3;
    const order = shelfOrder(SHELF, [card(Q, now - SEASON_MS), card('float-0001', now - 5), card('float-0003', now - 50), card('float-0003', 1)], now).map((c) => c.id);
    expect(order.slice(0, 2)).toEqual(['float-0004', 'float-0005']);
    expect(order.slice(-3)).toEqual([Q, 'float-0003', 'float-0001']);
    expect(order).toHaveLength(12);
  });
});

describe('a launch', () => {
  const pickId = (...a: Parameters<typeof pickLaunchQuiz>) => pickLaunchQuiz(...a)?.id;
  it('takes the first free quiz, or an open one when all are', () => {
    expect(pickId(SHELF, new Set())).toBe(Q);
    expect(pickId(SHELF, new Set([Q]))).toBe('float-0001');
    expect(pickId(SHELF.slice(0, 1), new Set([Q]))).toBe(Q);
    expect(pickId([], new Set())).toBeUndefined();
  });
  it('filters by depth, mood and minutes, and lets go of all but depth', () => {
    expect(pickId(SHELF, new Set(), { moods: ['silly'] })).toBe('float-0005');
    expect(pickId(SHELF, new Set(), { depth: [2, 2] })).toBe('float-0010');
    expect(pickId(SHELF, new Set(), { depth: [2, 2], moods: ['silly'] })).toBe('float-0010');
    expect(pickId(SHELF, new Set(), { minutesMax: 1 })).toBe(Q);
    expect(pickId(SHELF, new Set(), { depth: [3, 4] })).toBeUndefined();
  });
});

describe('copying my answers', () => {
  it('follows question ids, not positions', () => {
    const entries = pack(['q1', 'q2', 'q3'], 'me', { q1: toss('a'), q2: [slide(5), 'note'], q3: null });
    expect(copiedAnswers({ steps: ['q1', 'q2', 'q3'], entries }, ['q3', 'q2', 'q4'])).toEqual([
      { step: 0, answer: null }, { step: 1, answer: slide(5), note: 'note' }]);
  });
});
