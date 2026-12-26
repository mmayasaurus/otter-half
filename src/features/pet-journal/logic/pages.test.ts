import { describe, expect, it } from 'vitest';
import type { PageRow, Prompt } from '../types';
import { answeredIn, buildPage, cleanTag, cleanTags, draftOf, editPage, emptyDraft, hasText, headlineOf, recentTags } from './pages';

const prompt: Prompt = { id: 'big-old-you', shelf: 'big', text: 'What?', lines: 2, leads: ['a', 'b'] };
const when = { day: '2026-12-25', at: 5 };

describe('a page', () => {
  it('needs one character that is not a space', () => {
    expect(buildPage({ kind: 'free', draft: { ...emptyDraft(), more: ' \n ' }, ...when })).toBeNull();
    expect(hasText({ ...emptyDraft(3), lines: ['', ' x', ''] })).toBe(true);
  });
  it('keeps the question as it was worded, and the place of an empty line', () => {
    expect(buildPage({ kind: 'prompt', prompt, draft: { ...emptyDraft(), lines: ['', ' second\nline '] }, ...when })).toEqual({
      v: 1, kind: 'prompt', ...when, promptId: 'big-old-you', shelf: 'big', ask: 'What?', lines: ['', 'second line'], tags: [],
    });
  });
  it('cuts to length', () => {
    const p = buildPage({ kind: 'one', draft: { ...emptyDraft(), lines: ['x'.repeat(500), 'y'] }, ...when });
    expect(p?.lines?.map((l) => l.length)).toEqual([140, 1]);
  });
  it('edits words only', () => {
    const p = { ...buildPage({ kind: 'prompt', prompt, draft: { ...emptyDraft(), lines: ['a', 'b'], more: 'c' }, ...when })!, shownAt: 9, careId: 'c' };
    expect(draftOf(p, 2)).toEqual({ title: '', lines: ['a', 'b'], more: 'c', tags: [] });
    expect(editPage(p, { ...emptyDraft(), lines: ['z', ''], tags: ['Rest '] }, 77)).toEqual({
      v: 1, kind: 'prompt', ...when, promptId: 'big-old-you', shelf: 'big', ask: 'What?', lines: ['z'], tags: ['rest'], shownAt: 9, careId: 'c', editedAt: 77,
    });
    expect(editPage(p, emptyDraft(2), 1)).toBeNull();
  });
});
it('tags are short, lower case, unique, five at most', () => {
  expect(cleanTag('  Making   THINGS and a lot more ')).toBe('making things and a');
  expect(cleanTags(['A', 'a ', '', 'b', 'c', 'd', 'e', 'f'])).toEqual(['a', 'b', 'c', 'd', 'e']);
});
it('reads lists back', () => {
  const row = (id: string, over: Partial<PageRow>): PageRow => ({ id, pending: false, v: 1, kind: 'prompt', ...when, tags: [], ...over });
  const pages = [row('2', { promptId: 'x', day: '2026-12-20', tags: ['b', 'a'] }), row('1', { promptId: 'x', day: '2026-11-01', tags: ['a', 'c'] })];
  expect(answeredIn(pages)).toEqual({ x: '2026-12-20' });
  expect(recentTags(pages)).toEqual(['b', 'a', 'c']);
  expect(headlineOf({ lines: ['', 'second'] })).toBe('second');
  expect(headlineOf({ body: 'one\ntwo' })).toBe('one two');
});
