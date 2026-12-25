import { describe, expect, it } from 'vitest';
import { unsealWord } from '@/kits/word-kit';
import { loadTestDictionary } from '@/kits/word-kit/testing';
import {
  RECENT_MAX, addPracticeGuess, averageOf, emptyPractice, lengthOf, letGoPractice, markReported, practiceAnswer, runBoard, startRun, totalsOf,
} from './practice';
import type { PracticeDoc } from './practice';
import { LENGTHS } from './rules';

const dict = loadTestDictionary('core');
const answerIn = (doc: PracticeDoc) => unsealWord(doc.run[doc.length]!.sealed);
const wrong = (doc: PracticeDoc, n: number) => dict.words(doc.length).filter((w) => w !== answerIn(doc)).slice(0, n);

describe('practice', () => {
  it('picks the same common word for the same number, on every device', () => {
    for (const n of LENGTHS) {
      const word = practiceAnswer(dict, 'ann', n, 3, []);
      expect(word).toBe(practiceAnswer(dict, 'ann', n, 3, []));
      expect(dict.isCommon(word) && !dict.isDenied(word) && word.length === n).toBe(true);
    }
  });
  it('never repeats a word within forty', () => {
    let doc = emptyPractice(4);
    const seen: string[] = [];
    for (let i = 0; i < 90; i++) {
      doc = letGoPractice(startRun(doc, dict, 'ann', `s${i}`), 4);
      expect(seen.slice(-RECENT_MAX)).not.toContain(answerIn(doc));
      seen.push(answerIn(doc));
    }
    expect(doc.recent[4]).toEqual(seen.slice(-RECENT_MAX));
  });
  it('keeps a word in progress, per length', () => {
    const five = startRun(emptyPractice(5), dict, 'ann', 's');
    const guessed = addPracticeGuess(five, 5, wrong(five, 1)[0]);
    expect(startRun(guessed, dict, 'ann', 't')).toBe(guessed);
    const six = startRun({ ...guessed, length: 6 }, dict, 'ann', 'u');
    expect(six.run[5]).toEqual(guessed.run[5]);
    expect(six.run[6]!.guesses).toEqual([]);
  });
  it('counts a crack once, in the right bar', () => {
    let doc = startRun(emptyPractice(5), dict, 'ann', 's');
    const answer = answerIn(doc);
    for (const word of [...wrong(doc, 2), answer]) doc = addPracticeGuess(doc, 5, word);
    expect(runBoard(doc.run[5]!).status).toBe('cracked');
    expect(totalsOf(doc, 5)).toEqual({ played: 1, cracked: 1, dist: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0] });
    expect(addPracticeGuess(doc, 5, answer)).toBe(doc);
    expect(letGoPractice(doc, 5)).toBe(doc);
    expect(markReported(doc, 5).run[5]!.reported).toBe(true);
  });
  it('counts ten misses and "show me" as played, not cracked', () => {
    let doc = startRun(emptyPractice(6), dict, 'ann', 's');
    for (const word of wrong(doc, 10)) doc = addPracticeGuess(doc, 6, word);
    expect(runBoard(doc.run[6]!).status).toBe('washed');
    doc = letGoPractice(startRun(doc, dict, 'ann', 't'), 6);
    expect(totalsOf(doc, 6)).toMatchObject({ played: 2, cracked: 0 });
  });
  it('averages with one decimal', () => {
    expect(averageOf({ played: 4, cracked: 3, dist: [0, 0, 1, 2, 0, 0, 0, 0, 0, 0] })).toBe(3.7);
    expect(averageOf(totalsOf(emptyPractice(), 5))).toBeNull();
  });
  it('reads a length from the address bar', () => {
    expect([lengthOf('6', 5), lengthOf('9', 5), lengthOf(null, 4)]).toEqual([6, 5, 4]);
  });
});
