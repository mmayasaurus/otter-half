import { describe, expect, it } from 'vitest';
import * as content from './content';

const { FLOURISH, PAGES, TABLE_TALK } = content;

describe('the words', () => {
  it('has 24 short, different lines to say', () => {
    expect(new Set(TABLE_TALK).size).toBe(24);
    for (const line of TABLE_TALK) expect(line.length, line).toBeLessThanOrEqual(40);
  });
  it('has four flourishes of each kind', () => {
    for (const list of Object.values(FLOURISH)) expect(new Set(list).size).toBe(4);
  });
  it('fits the rules sheet', () => {
    expect(PAGES).toHaveLength(4);
    for (const { title, body } of PAGES) {
      expect(title.length).toBeLessThanOrEqual(32);
      expect(body.length, title).toBeLessThanOrEqual(320);
    }
  });
  it('never calls anybody a liar or a loser', () => {
    expect(JSON.stringify([FLOURISH, TABLE_TALK, PAGES, content.TEXT, content.REPORT])).not.toMatch(/\bliar\b|\blose[rs]?\b|\blost\b/i);
  });
  it('says numbers in words and faces in numerals', () => {
    expect([content.some(3, 5), content.some(1, 5), content.some(0, 2)]).toEqual(['three 5s', 'one 5', 'no 2s']);
    expect(content.listed([1, 1, 2])).toBe('1, 1 and 2');
    expect(content.listed([4])).toBe('4');
  });
});
