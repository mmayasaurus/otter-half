import { describe, expect, it } from 'vitest';
import * as copy from './copy';

const texts = (value: unknown): string[] =>
  typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(texts) : [];
const all = texts(copy);

describe('copy', () => {
  it('has the quantities the spec asks for, without repeats', () => {
    expect(new Set(copy.STAKE_IDEAS).size).toBe(24);
    expect(new Set(copy.POSTCARD_IDEAS).size).toBe(16);
    expect(new Set(copy.NOT_YOUR_TURN).size).toBe(6);
    expect(texts(copy.COACH).length).toBe(8);
    expect(copy.TIDE_THINKING.length).toBe(3);
    for (const [name, set] of Object.entries(copy.RESULT_COPY)) {
      const want = name === 'partnerWin' || name === 'teamWin' || name === 'soloWin' ? 6 : name === 'agreed' || name === 'off' ? 1 : 4;
      expect(new Set(set.headlines).size, name).toBeGreaterThanOrEqual(want);
      expect(set.subs.length, name).toBeGreaterThanOrEqual(name === 'off' ? 1 : 4);
    }
  });
  it('fits', () => {
    const within = (list: readonly string[], max: number) => expect(list.filter((s) => [...s].length > max)).toEqual([]);
    within(copy.STAKE_IDEAS, 60);
    within(copy.POSTCARD_IDEAS, 60);
    within(texts(copy.COACH), 70);
    within(copy.TIDE_THINKING, 60);
    for (const set of Object.values(copy.RESULT_COPY)) {
      within(set.headlines, 40);
      within(set.subs, 70);
    }
  });
  it('never says the unkind words', () => {
    const banned = /\b(lose|loses|losing|lost|loser|beat|beats|beaten|forfeit|abandon|abandoned|quit|resign|finally|still waiting|streak|days since)\b/i;
    expect(all.length).toBeGreaterThan(150);
    expect(all.filter((s) => banned.test(s) && !/beat the tide/i.test(s))).toEqual([]);
  });
  it('has no emoji and only known slots', () => {
    expect(all.filter((s) => /\p{Extended_Pictographic}/u.test(s))).toEqual([]);
    const slots = new Set(all.flatMap((s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1])));
    expect([...slots].sort()).toEqual(['a', 'b', 'level', 'lines', 'n', 'name', 'score', 'stake']);
  });
  it('spots the currencies in a stake', () => {
    expect(['ten Shells', 'a pearl'].every(copy.stakeMentionsCurrency)).toBe(true);
    expect(copy.stakeMentionsCurrency('nutshells')).toBe(false);
  });
  it('ends a stake like a sentence, once', () => {
    expect(copy.stakeLine('The good blanket')).toBe('On the table: The good blanket.');
    expect(['Cook tonight!', 'Really?', 'One tea.', 'Dinner…', 'Say "please."'].map(copy.stakeLine)).toEqual([
      'On the table: Cook tonight!', 'On the table: Really?', 'On the table: One tea.', 'On the table: Dinner…', 'On the table: Say "please."',
    ]);
  });
  it('says who saved the house rules', () => {
    expect(copy.savedBy('Robin', 'yesterday')).toBe('Robin saved these yesterday.');
    expect(copy.savedBy('You', 'Mar 4')).toBe('You saved these on Mar 4.');
  });
  it('answers an off-turn tap with a fresh line, and every second time offers the replay', () => {
    const line = (taps: number, canReplay: boolean, tide = false) => copy.notYourTurn({ taps, name: 'Sam', tide, canReplay });
    expect(line(0, false)).toBe("It's Sam's go at the moment.");
    expect(line(1, true)).toBe(copy.FANCY_REPLAY);
    expect(line(2, true, true)).toBe(copy.NOT_YOUR_TURN_TIDE);
  });
});
