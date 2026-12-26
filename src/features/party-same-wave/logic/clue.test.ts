import { describe, expect, it } from 'vitest';
import { cleanClue, clueIssue, countWords, lintClue } from './clue';

const L = 'Fine in pyjamas';
const R = 'Worth dressing up for';
const rules = (clue: string, left = L, right = R): string[] => lintClue(clue, left, right).map((i) => i.rule);

describe('countWords', () => {
  it('counts hyphenated words and emoji once', () => {
    expect(countWords('  a  well-worn   path ')).toBe(3);
    expect(countWords('🍕 on toast')).toBe(3);
    expect(countWords('   ')).toBe(0);
    expect(cleanClue('  a \n b ')).toBe('a b');
  });
});

describe('lintClue', () => {
  it('leaves an ordinary clue alone', () => {
    expect(rules('leftover pizza')).toEqual([]);
    expect(rules('collecting a parcel')).toEqual([]);
  });
  it('knows each rule', () => {
    expect(rules('')).toEqual(['empty']);
    expect(rules('one of those long quiet Sundays')).toContain('tooManyWords');
    expect(rules('a'.repeat(41))).toEqual(['tooLong']);
    expect(rules('a'.repeat(40))).toEqual([]);
    for (const c of ['route 66', '70% sure', 'seven swans', 'half asleep']) expect(rules(c), c).toEqual(['number']);
    for (const c of ['very posh soup', 'a bit posh', 'Kind of posh']) expect(rules(c), c).toEqual(['intensity']);
    for (const c of ['the middle', 'far away', 'Leftish']) expect(rules(c), c).toEqual(['position']);
    expect(rules('posh Pyjamas')).toEqual(['pole']);
  });
  it('ignores stop words and short words shared with an end', () => {
    expect(rules('worth a visit')).toEqual([]);
    expect(rules('up the hill', 'Up a big hill', 'Down in a dip')).toEqual(['pole']);
    expect(rules('up the road', 'Up a big hill', 'Down in a dip')).toEqual([]);
    expect(rules('a drill', 'Up a big hill', 'Down in a dip')).toEqual([]);
  });
  it('shows a hard issue before a soft one, and only the first soft one', () => {
    expect(clueIssue('very very very very very very posh', L, R)).toMatchObject({ rule: 'tooManyWords', hard: true });
    expect(clueIssue('very far, room 7', L, R)).toMatchObject({ rule: 'number', hard: false });
    expect(clueIssue('a picnic', L, R)).toBeUndefined();
  });
});
