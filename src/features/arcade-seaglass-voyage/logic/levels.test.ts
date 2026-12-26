import { describe, expect, it } from 'vitest';
import { VOYAGE_LEVELS } from '@/kits/arcade-seaglass-kit';
import {
  adjustMoves, bandOf, campaignChapters, campaignElementIntro, campaignLen, chapterOf, chartLevel, elementIntro, firstLevelOf, isOpenSea,
  lastLevelOf, leagueOf, isLevel, levelElements, levelNow, movesLeftText, movesText, slotOf, tipsFor, withComfort,
} from './levels';
import { drawOpenSea } from './openSea';

/** Charting plays dozens of boards, and test machines are busy. */
const SLOW = 60_000;

describe('numbering', () => {
  it('maps levels to islands and slots', () => {
    expect([1, 12, 13, 37].map(chapterOf)).toEqual([0, 0, 1, 3]);
    expect([1, 12, 13, 37].map(slotOf)).toEqual([0, 11, 0, 0]);
    expect(firstLevelOf(3)).toBe(37);
  });
  it('lets a short last island end early', () => {
    expect(campaignChapters(120)).toBe(10);
    expect(campaignChapters(121)).toBe(11);
    expect(lastLevelOf(0, 120)).toBe(12);
    expect(lastLevelOf(1, 20)).toBe(20);
    expect(lastLevelOf(2, 20)).toBe(36);          // Open Sea leagues are always twelve
  });
  it('knows where the Open Sea begins', () => {
    expect(isOpenSea(120, 120)).toBe(false);
    expect(isOpenSea(121, 120)).toBe(true);
    expect(leagueOf(121, 120)).toBe(1);
    expect(leagueOf(133, 120)).toBe(2);
  });
});

describe('comfort', () => {
  it('adds five, nothing, or takes three, never below six', () => {
    expect(adjustMoves(24, 'calm')).toBe(29);
    expect(adjustMoves(24, 'rolling')).toBe(24);
    expect(adjustMoves(24, 'choppy')).toBe(21);
    expect(adjustMoves(8, 'choppy')).toBe(6);
    expect(adjustMoves(7, 'choppy')).toBe(6);
  });
  it('leaves objectives and star scores alone', () => {
    const level = VOYAGE_LEVELS[0];
    for (const c of ['calm', 'rolling', 'choppy'] as const) {
      const l = withComfort(level, c);
      expect(l.stars).toEqual(level.stars);
      expect(l.objectives).toEqual(level.objectives);
    }
  });
  it('spells the adjustment out', () => {
    const level = { ...VOYAGE_LEVELS[0], moves: 24 };
    expect(movesText(level, 'rolling')).toBe('24 moves');
    expect(movesText(level, 'calm')).toBe('29 moves (24 + 5, calm)');
    expect(movesText(level, 'choppy')).toBe('21 moves (24 − 3, choppy)');
  });
});

describe('the moves pill', () => {
  it('counts down in words', () => {
    expect([12, 3, 1, 0].map(movesLeftText)).toEqual(['12 moves', '3 moves left', '1 move left', 'last move made']);
  });
});

describe('finding a level', () => {
  it('serves the bundled campaign at once', async () => {
    expect(levelNow(1)).toBe(VOYAGE_LEVELS[0]);
    expect(levelNow(campaignLen())).toBe(VOYAGE_LEVELS[campaignLen() - 1]);
    expect(await chartLevel(2)).toBe(VOYAGE_LEVELS[1]);
    expect(bandOf(1)).toBe(VOYAGE_LEVELS[0].band);
  });
  it('refuses what is not a level', async () => {
    for (const n of [0, -1, 1.5, Number.NaN]) {
      expect(isLevel(n)).toBe(false);
      expect(levelNow(n)).toBeNull();
      expect(bandOf(n)).toBeNull();
    }
    await expect(chartLevel(0)).rejects.toThrow(RangeError);
  });
  it('charts an Open Sea level once, whoever asks', async () => {
    const n = campaignLen() + 3;
    expect(isLevel(n)).toBe(true);
    expect(levelNow(n)).toBeNull();
    const [one, two] = await Promise.all([chartLevel(n), chartLevel(n)]);
    expect(two).toBe(one);
    expect(levelNow(n)).toBe(one);
    expect(bandOf(n)).toBe(one.band);
    expect(drawOpenSea(n + 1).id).not.toBe(one.id);
  }, SLOW);
});

describe('new elements', () => {
  it('picks the first level that contains each element', () => {
    const plain = { ...VOYAGE_LEVELS[0] };
    const six = { ...plain, glasses: 6 };
    const drift = { ...plain, current: { row: 2, dir: 1 as const, every: 4 } };
    const intro = elementIntro([plain, drift, six, { ...drift, glasses: 6 }]);
    expect(intro.current).toBe(2);
    expect(intro['six-glass']).toBe(3);
    expect(intro.sand).toBeUndefined();
  });
  it('agrees with the bundled campaign', () => {
    const intro = campaignElementIntro();
    for (const [el, n] of Object.entries(intro)) {
      expect(levelElements(VOYAGE_LEVELS[n - 1]).has(el as never)).toBe(true);
      for (let i = 0; i < n - 1; i++) expect(levelElements(VOYAGE_LEVELS[i]).has(el as never)).toBe(false);
    }
    expect(Object.keys(intro)).toHaveLength(8);
  });
  it('shows special tips on fixed levels', () => {
    expect(tipsFor(2, {})).toEqual(['wave']);
    expect(tipsFor(4, {})).toEqual(['whirlpool']);
    expect(tipsFor(7, { sand: 7 })).toEqual(['moonstone', 'sand']);
    expect(tipsFor(3, { sand: 7 })).toEqual([]);
  });
});
