import { describe, expect, it, vi } from 'vitest';

vi.mock('@/core/nav', () => ({ link: (f: string) => `/f/${f}` }));
vi.mock('@/core/sdk', () => ({}));
vi.mock('@/core/services', () => ({}));
const { todayState } = await import('./today');

const mark = (p: string, at: number) => ({ p, at, on: '2026-12-20' });

describe('todayState', () => {
  it('is open until I have answered, whatever my partner did', () => {
    expect(todayState(undefined, 'a', 'b')).toBe('open');
    expect(todayState({}, 'a', 'b')).toBe('open');
    expect(todayState({ answered: { b: mark('x', 1) } }, 'a', 'b')).toBe('open');
    expect(todayState({ answered: { a: null, b: mark('x', 1) } }, 'a', 'b')).toBe('open');
  });
  it('is saved for my partner while only mine is in, also before anyone has joined', () => {
    expect(todayState({ answered: { a: mark('x', 1) } }, 'a', 'b')).toBe('saved-for-partner');
    expect(todayState({ answered: { a: mark('x', 1) } }, 'a', null)).toBe('saved-for-partner');
  });
  it('is done once both are in, and stays done after an answer is taken back', () => {
    expect(todayState({ answered: { a: mark('x', 1), b: mark('x', 2) } }, 'a', 'b')).toBe('done');
    expect(todayState({ pairedAt: 5, answered: { b: mark('x', 2) } }, 'a', 'b')).toBe('done');
  });
  it('two answers to different questions: the earlier one counts, the other is asked again', () => {
    const answered = { a: mark('x', 1), b: mark('y', 2) };
    expect(todayState({ answered }, 'a', 'b')).toBe('saved-for-partner');
    expect(todayState({ answered }, 'b', 'a')).toBe('open');
    const tie = { a: mark('x', 1), b: mark('y', 1) };
    expect([todayState({ answered: tie }, 'a', 'b'), todayState({ answered: tie }, 'b', 'a')]).toEqual(['saved-for-partner', 'open']);
  });
});
