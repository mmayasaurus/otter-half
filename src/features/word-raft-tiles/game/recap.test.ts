import { describe, expect, it } from 'vitest';
import { analyseGame, createTileLexicon, decodeMoves } from '@/kits/word-tiles-kit';
import type { MoveReview, Seat, SeatReview } from '@/kits/word-tiles-kit';
import { loadTestDictionary } from '@/kits/word-kit/testing';
import { stored, twelveMoves } from './fixtures';
import { LATE_GAME } from './late-game';
import { biggestGap, buildChoicesLine, choicesLine, missedCaption, missedPlay, recapDoc } from './recap';

const SAM = { name: 'Sam', me: false };
const ROBIN = { name: 'Robin', me: false };
const review = (index: number, seat: Seat, gap: number): MoveReview => ({
  index, seat, kind: 'place', playedScore: 10, bestScore: 10 + gap, gap, rackQuality: 50, searchComplete: true,
});
const side = (found: number, luck: number): SeatReview => ({ turns: 5, played: found, possible: 100, found, luck });

describe('the one that got away', () => {
  it('is the biggest gap of a seat, the earliest on ties, and at least eight', () => {
    const list = [review(0, 0, 7), review(1, 1, 30), review(2, 0, 9), review(3, 0, 9)];
    expect(biggestGap(list, 0)?.index).toBe(2);
    expect(biggestGap(list, 1)?.index).toBe(1);
    expect(biggestGap([review(0, 0, 7)], 0)).toBeNull();
    expect(biggestGap([review(0, 0, 8)], 0)?.gap).toBe(8);
    expect(biggestGap([], 0)).toBeNull();
  });

  it('is told per seat in Versus, for me alone in Solo and once in Build', () => {
    const lex = createTileLexicon(loadTestDictionary('core'));
    const s = twelveMoves();
    const analysis = analyseGame(s.seed, 'versus', decodeMoves(s.log), lex);
    const doc = (kind: 'versus' | 'solo' | 'coop') => recapDoc(analysis, { stored: { ...s, mode: kind }, kind, humanSeat: 1, lex, by: 'a', at: 5 });
    const versus = doc('versus');
    expect(versus.moves).toHaveLength(12);
    expect(versus.missed).toHaveLength(2);
    expect(versus.missed.map((m) => m?.seat ?? null).every((seat, i) => seat === null || seat === i)).toBe(true);
    expect(doc('solo').missed).toEqual([versus.missed[1]]);
    const { bestMissed } = analysis;
    expect(doc('coop').missed[0]?.index ?? null).toBe(bestMissed && bestMissed.gap >= 8 ? bestMissed.index : null);
    expect(JSON.parse(JSON.stringify(versus))).toEqual(versus);
    for (const m of versus.missed) {
      if (!m) continue;
      const play = missedPlay(m, s)!;
      expect(play.best.score).toBe(m.bestScore);
      expect(play.best.words[0]!.word).toBe(m.bestWord);
      expect(missedCaption(m, s, ROBIN)).toContain(`Turn ${m.index + 1}: Robin `);
    }
  }, 60_000);

  it('says so when I swapped', () => {
    const s = stored('versus', LATE_GAME.log);
    const index = s.log.findIndex((code) => code.startsWith('s'));
    const m = { index, seat: (index % 2) as Seat, playedScore: 0, bestScore: 22, bestCode: '-', bestWord: 'quiet' };
    expect(missedCaption(m, s, { name: 'Sam', me: true })).toBe(`Turn ${index + 1}: you swapped. QUIET was sitting there for 22.`);
  });
});

describe('the bag and the choices', () => {
  const line = (dFound: number, dLuck: number) => choicesLine([side(60 + dFound, 50 + dLuck), side(60, 50)], 0, [SAM, ROBIN]);
  it('follows the table at its edges', () => {
    const kinder = 'Sam had the kinder bag and used it well.';
    const even = 'An even bag. Sam simply found more of it.';
    expect(line(5, 6)).toBe(kinder);
    expect(line(5, 5)).toBe(even);
    expect(line(5, -5)).toBe(even);
    expect(line(5, -6)).toBe('Sam won this on choices: 65% of the points on offer, with the rougher tiles.');
    expect(line(4, 6)).toBe("You found about the same share. The bag leaned Sam's way.");
    expect(line(-4, 5)).toBe('Nothing in it. A few points here, a tile there.');
    expect(line(4, -6)).toBe('Sam won with the rougher tiles. That is hard to do.');
    expect(line(-5, 6)).toBe('The bag did some heavy lifting. Robin found more of what was there (60% to 55%).');
    const bigger = "Robin found a bigger share of their chances; Sam's chances were simply worth more.";
    expect(line(-5, 5)).toBe(bigger);
    expect(line(-6, -6)).toBe(bigger);
  });
  it('speaks to me when I am one of them', () => {
    expect(choicesLine([side(50, 50), side(60, 40)], 1, [{ name: 'Sam', me: true }, ROBIN])).toMatch(/^Robin won this on choices: 60%/);
    expect(choicesLine([side(50, 50), side(60, 40)], 'draw', [SAM, ROBIN])).toMatch(/^Dead level/);
  });
  it('sums a Build up in one of three', () => {
    const both = (n: number) => buildChoicesLine([side(n, 0), side(n, 0)]);
    expect(new Set([both(49), both(50), both(69), both(70)]).size).toBe(3);
    expect(both(49)).toMatch(/^Plenty/);
    expect(both(70)).toMatch(/barely/);
  });
});
