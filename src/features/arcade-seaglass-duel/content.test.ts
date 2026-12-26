import { describe, expect, it } from 'vitest';
import {
  GIFTS_MINE, GIFTS_THEIRS, HOW_TO, TIDE_HOWTO, describeComfort, giftLine, headStartWords, milestoneLine, resultLine, startSheet, strip, tide,
} from './content';
import * as content from './content';
import { HEAD_START } from './rules/constants';

const who = { names: ['Mara', 'Jo'] as [string, string], mySeat: 0 as const, practice: false };

describe('the copy deck', () => {
  it('follows the numbers of the rules', () => {
    expect(headStartWords()).toBe(HEAD_START === 1 ? '1 piece' : `${HEAD_START} pieces`);
    expect(startSheet.iOpen('Jo')).toBe('You open this one. Jo begins 1 piece up.');
    expect(startSheet.theyOpen('Jo')).toBe('Jo opens this one. You begin 1 piece up.');
    expect(HOW_TO[5].body).toContain('starts 1 piece up');
    expect(strip.round(5)).toBe('Round 5 of 12');
    expect(strip.round(12)).toBe('Last round');
  });

  it('has the how-to steps, and leaves out blockers that never wash up here', () => {
    expect(HOW_TO).toHaveLength(11);
    expect(TIDE_HOWTO).toHaveLength(8);
    expect(JSON.stringify([HOW_TO, TIDE_HOWTO])).not.toMatch(/barnacle|anchor|kelp/i);
  });

  it('tells every ending', () => {
    expect(resultLine({ winner: 0, reason: 'target' }, [61, 54], who)).toBe('Mara takes the knot, 61 to 54.');
    expect(resultLine({ winner: 1, reason: 'rounds' }, [47, 52], who)).toBe("Twelve rounds done. Jo's tide is higher, 52 to 47.");
    expect(resultLine({ winner: 'draw', reason: 'target' }, [58, 58], who)).toBe('Dead heat at 58. The rope stays put.');
    const practice = { names: ['the otter', 'Mara'] as [string, string], mySeat: 1 as const, practice: true };
    expect(resultLine({ winner: 1, reason: 'target' }, [41, 60], practice)).toBe('Your tide wins, 60 to 41.');
    expect(resultLine({ winner: 0, reason: 'target' }, [62, 55], practice)).toBe("The otter's tide wins, 62 to 55. Good practice.");
    expect(resultLine({ winner: 'draw', reason: 'target' }, [57, 57], practice)).toBe('Level with the otter at 57.');
  });

  it('marks the climb once per mark', () => {
    expect(milestoneLine(18, 23, true, 'Jo')).toBe('Your tide passes 20.');
    expect(milestoneLine(23, 27, true, 'Jo')).toBeNull();
    expect(milestoneLine(45, 51, true, 'Jo')).toBe('9 to go.');
    expect(milestoneLine(45, 55, false, 'Jo')).toBe('Jo is 5 from the top.');
    expect(milestoneLine(58, 63, false, 'the otter')).toBe("The otter's tide is over the rocks!");
    expect(milestoneLine(61, 63, true, 'Jo')).toBeNull();
  });

  it('names the giver and the number in every gift line', () => {
    for (const lines of [GIFTS_MINE, GIFTS_THEIRS]) {
      expect(lines).toHaveLength(5);
      for (let i = 0; i < 5; i++) expect(giftLine(lines, 6, 'the otter', i / 5)).toMatch(/^[A-Z6].*6|^6/);
    }
    expect(giftLine(GIFTS_MINE, 5, 'Jo', 1)).toBe('Jo thanks you for the 5.');
  });

  it('describes a splash and the comfort levels', () => {
    expect(tide.mySplash(13, { chains: 4, cleared: Array.from({ length: 23 }, (_, i) => i), points: 680 }))
      .toBe('Your biggest splash: swap 14 · chain ×4 · 23 pieces · 680 points');
    expect(describeComfort('choppy')[0]).toBe('No hints');
    expect(describeComfort('calm')[0]).toBe('A hint ripples after 5 quiet seconds');
  });

  it('never says lose, fail, game over or streak', () => {
    const texts: string[] = [];
    const walk = (value: unknown): void => {
      if (typeof value === 'string') texts.push(value);
      else if (typeof value === 'function') { try { walk((value as (...a: unknown[]) => unknown)(3, 'Jo', 4, 5)); } catch { /* takes other arguments */ } }
      else if (value && typeof value === 'object') Object.values(value).forEach(walk);
    };
    walk(content);
    expect(texts.length).toBeGreaterThan(60);
    expect(texts.filter((text) => /\b(lose|lost|losing|fail|failed|game over|streak)\b/i.test(text))).toEqual([]);
  });
});
