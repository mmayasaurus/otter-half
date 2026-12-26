import { describe, expect, it } from 'vitest';
import type { CustomCard } from '@/kits/party-deck-kit';
import { checkCopy } from '@/kits/party-play-kit';
import { bottleEnds, bottleToPair } from './bottle';
import { scoreEcho } from './score';
import { NO_TALLIES, feedText, handoffLine, historyTitle, isBest, summaryLines, summaryTitle, tallyOps, totalLines } from './tallies';
import { echoText, positionText, revealText } from './text';
import { unbox } from './types';
import type { BuoySummary, EchoSummary } from './types';

describe('positionText', () => {
  it('names the nearer end', () => {
    expect(positionText(44, 'dull', 'fun')).toBe('44 of 100, nearer dull');
    expect(positionText(45, 'dull', 'fun')).toBe('45 of 100, around the middle');
    expect(positionText(55, 'dull', 'fun')).toBe('55 of 100, around the middle');
    expect(positionText(56, 'dull', 'fun')).toBe('56 of 100, nearer fun');
  });
});

describe('reveal sentences', () => {
  it('tell the whole story of a line', () => {
    expect(revealText({ clue: 'a picnic', target: 40, mark: 47 }, 'Wren', 'You'))
      .toBe('Wren said “a picnic”. The buoy was at 40. You put the marker at 47. 7 apart: In the wake, 3 points.');
    expect(revealText({ clue: 'a picnic', target: 40, mark: 40 }, 'Wren', 'You')).toContain('Dead on: Right on the buoy, 4 points.');
  });
  it('list the echoes', () => {
    const words = ['salt', 'wave'];
    expect(echoText(words, ['waves'], [[1, 0, false]], 'Wren', (p) => words[p[0]]!)).toBe('You wrote salt, wave. Wren wrote waves. 1 echo: wave.');
    expect(echoText(words, ['gull'], [], 'Wren', () => '')).toBe('You wrote salt, wave. Wren wrote gull. 0 echoes.');
  });
});

describe('bottles', () => {
  const c = (text: string, extra?: Record<string, string>): CustomCard =>
    ({ id: 'x1', deckId: 'party-same-wave.pairs', authorId: 'a', text, extra, sealed: true, createdAt: 0 });
  it('reads both ends however they were written', () => {
    expect(bottleEnds(c('Up / Down', { left: ' Up here ', right: 'Down there' }))).toEqual({ left: 'Up here', right: 'Down there' });
    expect(bottleEnds(c('Up here', { right: 'Down there' }))).toEqual({ left: 'Up here', right: 'Down there' });
    for (const s of [' ↔ ', ' <-> ', ' / ', ' | ', ' VS ']) expect(bottleEnds(c(`Up here${s}Down there`)), s).toEqual({ left: 'Up here', right: 'Down there' });
    expect(bottleEnds(c('Up here'))).toEqual({ left: 'Up here', right: 'The opposite of that' });
  });
  it('cuts long ends and makes a plain card', () => {
    expect(Array.from(bottleEnds(c('x', { left: 'y'.repeat(50), right: 'z' })).left)).toHaveLength(32);
    expect(bottleToPair(c('Up / Down'))).toMatchObject({ id: 'x1', depth: 1, heat: 0, category: 'us', left: 'Up', right: 'Down' });
  });
});

const run: BuoySummary = {
  v: 1, kind: 'buoy', seats: ['a', 'b'], pace: 'async', rows: [], scored: 6, points: 17, of: 24, stars: 2, onBuoy: 2, openWater: 1, full: true,
};
const round: EchoSummary = { v: 1, kind: 'echo', seats: ['a', 'b'], rows: [], answered: 5, echoes: 9, of: 15, stars: 2, triples: 1, full: true };

describe('totals and lines', () => {
  it('counts a run once behind a guard', () => {
    const ops = tallyOps(run, 's1', 'a', 9, true);
    expect(ops[0]).toMatchObject({ op: 'set', id: 's1', data: { at: 9, by: 'a', best: true }, opts: { ifRev: 0 } });
    expect(ops.filter((o) => o.op === 'inc').map((o) => (o.op === 'inc' ? [o.field, o.by] : []))).toEqual([['runs', 1], ['lines', 6], ['points', 17], ['onBuoy', 2]]);
    expect(ops.at(-1)).toMatchObject({ op: 'merge', patch: { bestBuoy: 17 } });
    expect(tallyOps(run, 's1', 'a', 9, false)).toHaveLength(5);
    expect(tallyOps(round, 's1', 'a', 9, true).at(-1)).toMatchObject({ patch: { bestEcho: 9 } });
  });
  it('only a full run can be a best', () => {
    expect(isBest(run, NO_TALLIES)).toBe(true);
    expect(isBest(run, { ...NO_TALLIES, bestBuoy: 17 })).toBe(false);
    expect(isBest({ ...run, full: false }, NO_TALLIES)).toBe(false);
  });
  it('speaks in "x of y"', () => {
    expect(totalLines(NO_TALLIES)).toEqual([]);
    expect(totalLines({ ...NO_TALLIES, runs: 1, points: 17, lines: 6, onBuoy: 2, bestBuoy: 17, rounds: 2, echoes: 9, seeds: 10, triples: 1 })).toEqual([
      '1 run · 17 points over 6 lines · 2 right on the buoy · best 17 of 24', '2 Echo rounds · 9 echoes over 10 seeds · 1 triple']);
    expect(historyTitle(run)).toBe('Buoy · 17 of 24 · two stars');
    expect(historyTitle({ ...run, scored: 2, points: 5, of: 8 })).toBe('Buoy · 5 of 8');
    expect(handoffLine(run)).toBe('17 of 24 on the same wave in Buoy');
    expect(handoffLine(round)).toBe('9 echoes out of 15 in Echo');
    expect(summaryTitle(run)).toBe('17 of 24 on the same wave.');
    expect(summaryTitle(round)).toBe('9 echoes out of 15.');
  });
  it('says what happened, and nothing about who', () => {
    expect(summaryLines(run)).toEqual(['2 right on the buoy.', '1 in open water.']);
    expect(summaryLines({ ...run, openWater: 0, best: true })).toEqual(['2 right on the buoy.', 'Not one in open water.', 'A new best for the two of you.']);
    expect(summaryLines(round, 'storm')).toEqual(['1 triple echo.', 'Loudest: storm.']);
    const none = scoreEcho(['a'], [null], [null], { seats: ['a', 'b'] });
    expect(summaryLines(none)).toHaveLength(1);
    expect(summaryTitle(none)).toBe('Every seed drifted by.');
  });
  it('posts only three stars and beaten bests', () => {
    expect(feedText(run, true, 0)).toBeNull();
    expect(feedText(run, true, 12)).toBe('set a new best in Same Wave: 17 of 24');
    expect(feedText({ ...run, stars: 3, points: 21 }, false, 22)).toBe('landed three stars in Same Wave: 21 of 24');
    expect(feedText(round, true, 4)).toBe('set a new best in Echo: 9 of 15');
    expect(feedText({ ...round, stars: 3, echoes: 11 }, false, 0)).toBe('heard 11 echoes out of 15 in Echo');
    expect(feedText({ ...run, full: false, stars: 3 }, true, 1)).toBeNull();
    for (const t of [feedText(run, true, 12)!, feedText({ ...round, stars: 3 }, false, 0)!]) expect(checkCopy(t)).toEqual([]);
  });
});

describe('unbox', () => {
  it('keeps a pass, which a bare merge patch would drop', () => {
    expect(unbox({ 0: [null], 2: ['x'] })).toEqual({ 0: null, 2: 'x' });
    expect(unbox(undefined)).toEqual({});
  });
});
