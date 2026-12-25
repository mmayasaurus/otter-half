/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PAR_FACTOR, analyseGame, coopPar, coopRating, createAnalysis, createParRun, parFromTotal } from './analyse';
import { rackQuality } from './bot';
import { decodeMoves, encodeMove } from './codec';
import { createTestLexicon } from './lexicon';
import { TileReplayError, replay } from './state';

// Two- and three-letter words only: a small, fixed lexicon keeps these numbers stable.
const lex = createTestLexicon(
  readFileSync('node_modules/word-list/words.txt', 'utf8').split(/\r?\n/).filter((w) => w.length === 2 || w.length === 3),
);
const SEED = 8;
const moves = decodeMoves([
  'p1dm1oo1zp', 'p0ss13e1ea', 'p1xt1yo', 'p28o29r', 'scs', 'p0te0ue', 'p1ft1qo21o', '-', 'p0je15l', 'p1ra1sk',
  'p2im2jO2kb', 'p0ka0lt',
]);

describe('analyseGame', () => {
  const analysis = analyseGame(SEED, 'versus', moves, lex);

  it('reviews the recorded game', () => {
    expect(analysis.perMove.map((r) => [r.playedScore, r.bestScore, r.rackQuality])).toEqual([
      [14, 14, 51], [10, 24, 59], [6, 28, 55], [10, 38, 58], [0, 28, 55], [4, 38, 48],
      [14, 26, 32], [0, 20, 48], [3, 24, 56], [8, 19, 48], [18, 22, 62], [3, 16, 48],
    ]);
    expect(analysis.perMove.map((r) => r.kind)).toEqual(
      moves.map((m) => m.kind),
    );
    expect(analysis.perMove.every((r) => r.searchComplete && r.gap === r.bestScore - r.playedScore)).toBe(true);
    expect(analysis.bySeat).toEqual([
      { turns: 6, played: 55, possible: 142, found: 39, luck: 52 },
      { turns: 6, played: 35, possible: 155, found: 23, luck: 52 },
    ]);
    expect(analysis.coopPar).toBeNull();
  });

  it('finds the play that got away', () => {
    const missed = analysis.bestMissed!;
    expect([missed.index, missed.seat, missed.gap]).toEqual([5, 1, 34]);
    expect(encodeMove(missed.best.move)).toBe('p1fk1qa21e');
    expect(encodeMove(missed.played.move)).toBe('p0te0ue');
    const before = replay(SEED, 'versus', moves.slice(0, 5));
    expect(analysis.perMove[5]!.rackQuality).toBe(rackQuality(before.racks[1]));
  });

  it('gives the same answer twice, and in slices', () => {
    expect(analyseGame(SEED, 'versus', moves, lex)).toEqual(analysis);
    const job = createAnalysis(SEED, 'versus', moves, lex);
    expect([job.total, job.done]).toEqual([12, 0]);
    let steps = 1;
    while (job.step()) steps += 1;
    expect([steps, job.done, job.step()]).toEqual([12, 12, false]);
    expect(job.result()).toEqual(analysis);
    expect(createAnalysis(SEED, 'versus', moves, lex).result()).toEqual(analysis);
  });

  it('never blames a play the search does not know, nor a small gap', () => {
    const blind = createTestLexicon(['zz']);
    const review = analyseGame(SEED, 'versus', moves, blind);
    expect(review.perMove.every((r) => r.bestScore === r.playedScore && r.gap === 0)).toBe(true);
    expect(review.bestMissed).toBeNull();
    expect(review.bySeat.map((s) => s.found)).toEqual([100, 100]);
  });

  it('copes with an empty game and refuses a corrupt one', () => {
    const empty = createAnalysis(SEED, 'versus', [], lex);
    expect(empty.step()).toBe(false);
    expect(empty.result()).toMatchObject({ perMove: [], bestMissed: null, bySeat: [{ turns: 0, found: 100 }, { luck: 0 }] });
    expect(() => createAnalysis(SEED, 'versus', [...moves, moves[0]!], lex)).toThrow(TileReplayError);
  });
});

describe('co-op par', () => {
  it('is the same whole, in slices, and inside an analysis', () => {
    const par = coopPar(SEED, lex);
    const run = createParRun(SEED, lex);
    let steps = 1;
    while (run.step()) steps += 1;
    expect(run.turns).toBe(steps);
    expect(run.turns % 2).toBe(0);
    expect(run.step()).toBe(false);
    expect(run.result()).toBe(par);
    expect(analyseGame(SEED, 'coop', moves.slice(0, 2), lex, { includePar: true }).coopPar).toBe(par);
  });

  it('rounds down to fives and never goes under 100', () => {
    expect([0, 60].map(parFromTotal)).toEqual([100, 100]);
    for (const total of [301, 363, 445]) {
      const par = parFromTotal(total);
      expect(par % 5).toBe(0);
      expect(par).toBeLessThanOrEqual(total * PAR_FACTOR);
      expect(par).toBeGreaterThan(total * PAR_FACTOR - 5);
    }
  });

  it('names the tide', () => {
    expect([139, 140, 199, 200, 249, 250].map((s) => coopRating(s, 200))).toEqual([
      'ebb', 'flow', 'flow', 'high-tide', 'high-tide', 'spring-tide',
    ]);
  });
});
