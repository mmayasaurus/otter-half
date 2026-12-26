import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import { FIXTURE_A, FIXTURE_B } from './fixtures';
import { catchRows, compareLists, echoTier, longestOf, missedWords, rawScore, roundOutcome, sortWords, summariseRack } from './score';

const { sam, robin } = FIXTURE_A;

describe('scoring', () => {
  it('follows the table', () => {
    expect(['ant', 'neat', 'learn', 'antler', 'lantern'].map((w) => rawScore([w]))).toEqual([1, 2, 4, 6, 9]);
    expect([rawScore(sam), rawScore(robin)]).toEqual([22, 24]);
  });
  it('settles the worked example', () => {
    const clash = compareLists(sam, robin, 'clash');
    expect(clash.shared).toEqual(['lantern', 'learn']);
    expect([clash.scoreA, clash.scoreB]).toEqual([9, 11]);
    const echo = compareLists(sam, robin, 'echo');
    expect([echo.scoreA, echo.scoreB]).toEqual([35, 37]);
    expect(roundOutcome(9, 11)).toBe('loss');
  });
  it('knows empty hauls and draws', () => {
    expect(compareLists([], [], 'clash')).toEqual({ shared: [], onlyA: [], onlyB: [], scoreA: 0, scoreB: 0 });
    expect(compareLists(sam, [], 'echo').scoreA).toBe(22);
    expect(roundOutcome(0, 0)).toBe('draw');
    expect(roundOutcome(3, 1)).toBe('win');
  });
  it('has the same margin under both styles, always', () => {
    const r = rng('margin');
    const pool = ['ant', 'tan', 'net', 'rent', 'neat', 'late', 'lane', 'learn', 'renal', 'antler', 'rental', 'lantern'];
    for (let i = 0; i < 200; i++) {
      const draw = () => r.shuffle([...pool]).slice(0, r.int(0, pool.length));
      const [a, b] = [draw(), draw()];
      const [c, e] = [compareLists(a, b, 'clash'), compareLists(a, b, 'echo')];
      expect(c.scoreA - c.scoreB).toBe(e.scoreA - e.scoreB);
    }
  });
  it('steps through the echo tiers', () => {
    expect([0, 3, 4, 7, 8, 12, 13, 40].map(echoTier)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });
  it('sorts longest first, then a to z', () => {
    expect(sortWords(['tan', 'rent', 'ant', 'neat'])).toEqual(['neat', 'rent', 'ant', 'tan']);
    expect(longestOf([])).toBe('');
  });
});

describe('missedWords', () => {
  it('puts everyday words first and leaves out what was found or is denied', () => {
    const solution = { all: ['lantern', 'antler', 'learnt', 'rent', 'tern', 'ant', 'tan', 'rude'], common: ['lantern', 'antler', 'rent'] };
    expect(missedWords(solution, ['lantern', 'tan'], (w) => w === 'rude')).toEqual({ common: ['antler', 'rent'], rest: ['learnt', 'tern', 'ant'] });
  });
});

describe('summariseRack', () => {
  const s = { id: 's', entry: { words: [...sam], catchAt: 23_000 } };
  const r = { id: 'r', entry: { words: [...robin], catchAt: null } };
  it('is the same from either phone', () => {
    const one = summariseRack(s, r, 'clash');
    expect(summariseRack(r, s, 'clash')).toEqual(one);
    expect(one).toEqual({
      score: { s: 9, r: 11 }, raw: { s: 22, r: 24 }, count: { s: 5, r: 6 }, shared: 2, winner: 'r', caught: { s: true, r: false }, best: { s: 'lantern', r: 'lantern' },
    });
    expect(summariseRack(s, { ...s, id: 'r' }, 'clash').winner).toBe('draw');
  });
});

describe('catchRows', () => {
  it('names the finder of every whole word, shared ones first', () => {
    const rows = catchRows(FIXTURE_B.catches, { words: ['rain', 'repaint', 'painter'], catchAt: 23_000 }, { words: ['painter'], catchAt: 62_000 });
    expect(rows).toEqual([
      { word: 'painter', mine: true, theirs: true, mineAt: null, theirsAt: 62_000 },
      { word: 'repaint', mine: true, theirs: false, mineAt: 23_000, theirsAt: null },
      { word: 'pertain', mine: false, theirs: false, mineAt: null, theirsAt: null },
    ]);
  });
});
