import { describe, expect, it } from 'vitest';
import {
  CEREMONY, FEED, HOW_TO, LINES_FEED, PROMPTS, PROPOSAL_LINE, REASON, SOLO, SORT_LABEL, STONE_QUESTIONS, copy, factLine, promptFor, questionFor,
  shelfLine, sr,
} from './content';
import type { Fact } from './logic/facts';
import { FIND_MILESTONES } from '@/kits/word-kit';
import { LINE_MARKS } from './moments';

const names = { person: () => 'Sam', game: () => 'a word game', date: () => 'Dec 3' };
const FACTS: Fact[] = [
  { id: 'first-letter', letter: 'q', n: 4 }, { id: 'best-beach', moduleId: 'x', n: 5 }, { id: 'first-find', word: 'quop', by: 'x' },
  { id: 'big-day', at: 1, n: 3 }, { id: 'no-vowels', word: 'crwth' },
  ...(['spiky', 'both-days', 'doubles', 'both-lines', 'twin-stars', 'noises', 'house-words'] as const).map((id) => ({ id, n: 3 })),
];

/** Every string the module can show, with stand-ins for its arguments. */
function everyLine(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value === 'object' && value !== null) return Object.values(value).flatMap(everyLine);
  return [];
}
const spoken = [
  copy.verdicts('Robin', 2), copy.shares(1, 2, 'Robin'), copy.toGo(126, 250), copy.queued(2), copy.foundBy('Sam', 'Tidepool', 'Dec 3'),
  copy.vouchedBy('Sam', 'Tidepool', 'Robin', 'Dec 3'), copy.before('Sam'), copy.partnerWrote('Robin', 'x'), copy.forPartner('Robin'),
  copy.houseRow('Sam', 'Tidepool', 'Robin', 'Dec 3'), copy.noHouseBody('Robin'), copy.versus(4, 6, 1, 'Robin'), copy.removeAsk.title('yeet'),
  copy.removed('yeet'), copy.widgetVerdicts(2), copy.nothingUnder('x'), copy.nowAWord('yeet'), FEED.firstLine('sposh'),
  ...FACTS.map((fact) => factLine(fact, names)),
];
const all = [...[HOW_TO, PROMPTS, STONE_QUESTIONS, CEREMONY, LINES_FEED, FEED, REASON, SORT_LABEL, copy, SOLO, PROPOSAL_LINE].flatMap(everyLine), ...spoken];

describe('content', () => {
  it('has the counts of the spec', () => {
    expect(HOW_TO).toHaveLength(4);
    expect(new Set(PROMPTS).size).toBe(24);
    expect(new Set(STONE_QUESTIONS).size).toBe(6);
    expect(Object.keys(CEREMONY).map(Number)).toEqual([...FIND_MILESTONES]);
    expect(Object.keys(LINES_FEED).map(Number)).toEqual(LINE_MARKS.map(({ n }) => n));
    expect(Object.keys(SOLO)).toHaveLength(5);
    expect(FACTS).toHaveLength(12);
    expect(new Set(FACTS.map((fact) => factLine(fact, names))).size).toBe(12);
  });
  it('prompts are short openings', () => {
    for (const prompt of PROMPTS) {
      expect(prompt.length, prompt).toBeLessThanOrEqual(60);
      expect(prompt.endsWith('…'), prompt).toBe(true);
    }
  });
  it('feed lines fit the feed', () => {
    for (const line of [...Object.values(LINES_FEED), FEED.alphabet, FEED.firstLine('abcdefghijklmno')]) expect(line.length, line).toBeLessThanOrEqual(90);
  });
  it('never blames, hurries or assumes who anyone is', () => {
    const banned = /\b(streaks?|missed|late|finally|still waiting|he|she|his|her|him|wife|husband|boyfriend|girlfriend|overdue|forgot|you should|(?<!one of )you must|better than|worse|loser|winner)\b/i;
    for (const line of all) expect(line).not.toMatch(banned);
    for (const line of all) expect(line).not.toMatch(/!!|\bTODO\b/);
  });
  it('gives both phones the same prompt and question', () => {
    expect(PROMPTS).toContain(promptFor('sposh'));
    expect(promptFor('sposh')).toBe(promptFor('sposh'));
    expect(STONE_QUESTIONS).toContain(questionFor('2026-12-25'));
  });
  it('names up to five empty niches', () => {
    expect(shelfLine({ lit: 26, missing: [] })).toBe('26 of 26. Every letter has a word.');
    expect(shelfLine({ lit: 23, missing: ['q', 'x', 'z'] })).toBe('23 of 26. Nothing under Q, X or Z yet.');
    expect(shelfLine({ lit: 21, missing: ['j', 'q', 'v', 'x', 'z'] })).toBe('21 of 26. Nothing under J, Q, V, X or Z yet.');
    expect(shelfLine({ lit: 20, missing: ['j', 'k', 'q', 'v', 'x', 'z'] })).toBe('20 of 26.');
  });
  it('reads well aloud', () => {
    expect(sr.star('sposh', { mine: false, theirs: true }, 'Robin')).toBe('Star sposh. Robin starred it');
    expect(sr.star('sposh', { mine: true, theirs: true }, 'Robin')).toBe('Unstar sposh. You both starred it');
    expect(sr.card({ word: 'sposh', kind: 'noise', meaning: 'A sigh.', origin: 'Found by Sam in Tidepool, Dec 3', isNew: true, pending: false }))
      .toBe('sposh, a noise. A sigh. Found by Sam in Tidepool, Dec 3. New since your last visit.');
    expect(sr.niche('q', 0)).toBe('Q, no words yet');
    expect(sr.niche('s', 14)).toBe('S, 14 words');
    expect(sr.versus('Tidepool', 4, 6, 1, 'Robin')).toBe('Tidepool. You 4, Robin 6, 1 level.');
  });
});
