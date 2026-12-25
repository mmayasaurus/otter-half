import { describe, expect, it } from 'vitest';
import { KEYS, RAFT, fakeBank } from '../testing/fixtures';
import type { TriviaItem } from '../content/types';
import { lintBank, lintFile, lintItem, lintNumber } from './lint';

const rules = (over: Partial<TriviaItem>): string[] => lintItem({ ...RAFT, ...over }, 'tna').map((i) => i.rule);

describe('one item', () => {
  it('passes a good one', () => expect(rules({})).toEqual([]));
  it.each<[string, Partial<TriviaItem>]>([
    ['id', { id: 'tsc-0001' }], ['id', { id: 'tna-1' }],
    ['length', { q: `${'x'.repeat(140)}?` }], ['length', { answer: 'x'.repeat(37) }], ['length', { explain: `${'x'.repeat(160)}.` }],
    ['question-mark', { q: 'Name it.' }],
    ['option-space', { answer: 'A raft ' }],
    ['distinct', { distractors: ['A pod', 'a pod', 'A school'] }], ['distinct', { distractors: ['a raft!', 'A pod', 'A school'] }],
    ['number-kind', { answer: '12', distractors: ['A pod', '9', '10'] }],
    ['one-sentence', { explain: 'It floats. It drifts.' }], ['one-sentence', { explain: 'It floats' }],
    ['payoff', { explain: 'Correct, a raft.' }],
    ['time-word', { q: 'What is the latest word?' }], ['catch-all', { distractors: ['All of the above', 'b', 'c'] }],
    ['banned', { explain: 'You should know it.' }], ['percent', { explain: 'It is 40% kelp.' }],
    ['negative', { q: 'Which of these is NOT a raft?' }],
    ['cut-list', { q: 'Why do bulls chase red cloth?' }],
    ['topics', { topics: [] }],
    ['source', { sourceNote: 'A: one | B: two' }], ['source', { sourceNote: 'A: one | B: One', verifiedOn: '2026-01-01' }],
    ['source', { sourceNote: 'A: one | B: two', verifiedOn: '2026-02-31' }],
  ])('%s', (rule, over) => expect(rules(over)).toContain(rule));
  it('accepts a complete source note', () => {
    expect(rules({ sourceNote: 'A: one | B: two', verifiedOn: '2026-02-28' })).toEqual([]);
  });
});

describe('numbers', () => {
  it('passes a good one', () => expect(lintNumber(KEYS)).toEqual([]));
  it.each<Partial<TriviaItem>>([
    { numeric: { value: 12, unit: 'keys' }, answer: '12' }, { answer: '89' }, { numeric: { value: 88 } },
    { numeric: { value: 88, unit: 'very long unit' } }, { topics: ['health'] }, { q: 'Roughly how many keys?' },
  ])('refuses %j', (over) => expect(lintNumber({ ...KEYS, ...over })).not.toEqual([]));
});

describe('files and the bank', () => {
  const file = fakeBank().filter((i) => i.category === 'nature');
  const spec = { category: 'nature' as const, prefix: 'fax', counts: [14, 22, 9] as const, minimum: 45 };
  const kinds = (items: TriviaItem[], over = {}): string[] =>
    lintFile(items, { ...spec, ...over }).map((i) => i.rule).filter((r) => r !== 'longest');
  it('passes a balanced file', () => expect(kinds(file)).toEqual([]));
  it('notices count, mix, category and answer length', () => {
    expect(kinds(file.slice(1))).toContain('count');
    expect(kinds(file.map((i) => ({ ...i, difficulty: 2 as const })))).toContain('mix');
    expect(kinds([{ ...file[0]!, category: 'art' }, ...file.slice(1)])).toContain('category');
    expect(lintFile(file, spec).map((i) => i.rule)).toContain('longest');
  });
  it('notices repeated ids and too many topics or slow items', () => {
    expect(lintBank([RAFT, RAFT]).map((i) => i.rule)).toEqual(['dup-id']);
    expect(lintBank([{ ...RAFT, stability: 'slow', topics: ['health'] }]).map((i) => i.rule)).toEqual(['slow', 'topics']);
  });
});
