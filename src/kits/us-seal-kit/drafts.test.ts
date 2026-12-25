import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DRAFT_DEBOUNCE_MS, cancelDraft, flushAllDrafts, flushDraft, scheduleDraft } from './drafts';

describe('draft debounce', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('writes only the last words, once typing pauses', () => {
    const wrote: string[] = [];
    scheduleDraft('k', () => wrote.push('h'));
    vi.advanceTimersByTime(DRAFT_DEBOUNCE_MS - 1);
    scheduleDraft('k', () => wrote.push('hello'));
    vi.advanceTimersByTime(DRAFT_DEBOUNCE_MS - 1);
    expect(wrote).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(wrote).toEqual(['hello']);
    vi.advanceTimersByTime(5000);
    expect(wrote).toEqual(['hello']);
  });
  it('flush writes at once and only once; cancel never writes', () => {
    const wrote: string[] = [];
    scheduleDraft('a', () => wrote.push('a'));
    scheduleDraft('b', () => wrote.push('b'));
    scheduleDraft('c', () => wrote.push('c'));
    flushDraft('a');
    cancelDraft('b');
    flushAllDrafts();
    vi.advanceTimersByTime(5000);
    expect(wrote).toEqual(['a', 'c']);
  });
});
