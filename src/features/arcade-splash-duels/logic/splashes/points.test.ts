// Hand-written tapes: every rule of section 4.4 scores exactly as the spec says.
import { describe, expect, it } from 'vitest';
import { EASE, windowFor } from '../ease';
import { judge } from '../judge';
import type { Ease, SplashRules, Tape, TapeEvent } from '../types';
import { SHOWN, TAP, quickPaws } from './quickPaws';
import { beatTime, heaveHo } from './heaveHo';
import { numberNibbles } from './numberNibbles';
import { coverAt, shellCount } from './shellCount';
import { letterCode, thumbType } from './thumbType';
import { tideOrder } from './tideOrder';

const { calm, rolling, choppy } = EASE;
const score = <P, S>(rules: SplashRules<P, S>, prompt: P, tape: Tape, ease: Ease) => judge(rules, prompt, tape, ease, windowFor(rules, ease));

describe('Quick Paws', () => {
  const p = quickPaws.generate(11);
  const catches = (ms: number, extra: TapeEvent[] = []): Tape =>
    [...p.jumpAt.flatMap((at, i): TapeEvent[] => [[at, SHOWN, i], [at + ms, TAP]]), ...extra].sort((a, b) => a[0] - b[0]);
  it('measures from the moment the fish was drawn', () => {
    expect(score(quickPaws, p, catches(200), choppy)).toEqual({ points: 1000, raw: 200, slips: 0, line: 'avg 200 ms' });
    expect(score(quickPaws, p, catches(250), choppy)).toMatchObject({ points: 937, raw: 250 });
    expect(score(quickPaws, p, catches(600), choppy).points).toBe(500);
    expect(score(quickPaws, p, catches(120), choppy).points).toBe(1000);
  });
  it('calls a tap on a leaf a false start, forgiven or paid', () => {
    const early: TapeEvent[] = [[p.leaves[0]!.at + 100, TAP]];
    expect(score(quickPaws, p, catches(250, early), rolling)).toEqual({ points: 937, raw: 250, slips: 1, line: 'avg 250 ms · 1 false start' });
    expect(score(quickPaws, p, catches(250, early), choppy)).toMatchObject({ raw: 330, points: 837 });
    const three: TapeEvent[] = [[100, TAP], [200, TAP], [300, TAP]];
    expect(score(quickPaws, p, catches(250, three), calm)).toMatchObject({ raw: 280, slips: 3, line: 'avg 280 ms · 3 false starts' });
  });
  it('never takes more than a jump is worth, and forgives the bounce after a catch', () => {
    const many = Array.from({ length: 9 }, (_, i): TapeEvent => [100 + i * 50, TAP]);
    expect(score(quickPaws, p, catches(200, many), choppy)).toMatchObject({ raw: 360, slips: 9 });
    expect(score(quickPaws, p, catches(250, [[p.jumpAt[0]! + 650, TAP]]), choppy).slips).toBe(0);
    expect(score(quickPaws, p, catches(250, [[p.jumpAt[0]! + 651, TAP]]), choppy).slips).toBe(1);
  });
  it('does not believe a tap within 100 ms, and lets a fish dive', () => {
    const at = p.jumpAt[0]!;
    expect(score(quickPaws, p, [[at, SHOWN, 0], [at + 99, TAP], [at + 300, TAP]], choppy)).toMatchObject({ raw: 940, slips: 1 });
    expect(score(quickPaws, p, [[at, SHOWN, 0], [at + 1000, TAP]], choppy)).toMatchObject({ raw: 1000, slips: 1, points: 0 });
    expect(score(quickPaws, p, [[at, SHOWN, 0], [at + 999, TAP]], choppy)).toMatchObject({ raw: 999, slips: 0, points: 1 });
  });
});

describe('Heave Ho', () => {
  const p = heaveHo.generate(5);
  const pulls = Array.from({ length: 24 }, (_, k) => k).filter((k) => !p.lulls.includes(k));
  const on = (off: number, beats = pulls): TapeEvent[] => beats.map((k) => [beatTime(p, k) + off, 1]);
  it('counts perfects, goods and slips', () => {
    expect(score(heaveHo, p, on(0), choppy)).toEqual({ points: 1000, raw: 60, slips: 0, line: '20 perfect · 0 good' });
    expect(score(heaveHo, p, on(50), choppy).points).toBe(1000);
    expect(score(heaveHo, p, on(-51), choppy)).toMatchObject({ raw: 20, points: 333 });
    expect(score(heaveHo, p, on(110), choppy)).toMatchObject({ raw: 20 });
    expect(score(heaveHo, p, on(111), choppy)).toMatchObject({ raw: 0, slips: 20, points: 0 });
    expect(score(heaveHo, p, on(180), calm)).toMatchObject({ raw: 20, slips: 0 });
  });
  it('charges a second tap on a beat and any tap on a lull', () => {
    const beat = beatTime(p, pulls[3]!);
    const twice = [...on(0), [beat + 10, 1] as TapeEvent].sort((a, b) => a[0] - b[0]);
    expect(score(heaveHo, p, twice, choppy)).toMatchObject({ raw: 59, slips: 1, points: 983, line: '20 perfect · 0 good · 1 slip' });
    expect(score(heaveHo, p, twice, rolling)).toMatchObject({ raw: 60, slips: 1 });
    const lull = [...on(0), ...on(0, p.lulls.slice(0, 1))].sort((a, b) => a[0] - b[0]);
    expect(score(heaveHo, p, lull, choppy)).toMatchObject({ raw: 59, slips: 1 });
  });
  it('ignores the count-in, and mashing gets nowhere', () => {
    expect(score(heaveHo, p, [[0, 1], [p.beatMs, 1], ...on(0)], choppy).points).toBe(1000);
    const mash = Array.from({ length: 200 }, (_, i): TapeEvent => [i * 100, 1]);
    expect(score(heaveHo, p, mash, choppy).points).toBeLessThan(100);
  });
});

describe('Number Nibbles', () => {
  const p = numberNibbles.generate(8);
  const right = (i: number) => p.sums[i]!.choices.indexOf(p.sums[i]!.answer);
  const wrong = (i: number) => (right(i) + 1) % 3;
  const run = (every: number): TapeEvent[] => p.sums.map((_, i) => [(i + 1) * every, 1, right(i)]);
  it('adds a bonus for speed, from the base window', () => {
    expect(score(numberNibbles, p, run(1000), choppy)).toEqual({ points: 1000, raw: 10, slips: 0, line: '10 of 10 · 10.0 s' });
    expect(score(numberNibbles, p, run(1500), choppy).points).toBe(900);
    expect(score(numberNibbles, p, run(2400), calm)).toMatchObject({ points: 800, line: '10 of 10 · 24.0 s' });
    expect(score(numberNibbles, p, run(2400), choppy)).toEqual({ points: 640, raw: 8, slips: 0, line: '8 of 10 · tide\'s out' });
  });
  it('crosses out a forgiven slip and moves on after a paid one', () => {
    const slip: TapeEvent = [500, 1, wrong(0)];
    expect(score(numberNibbles, p, [slip, ...run(1000)], rolling)).toMatchObject({ points: 1000, raw: 10, slips: 1 });
    expect(score(numberNibbles, p, [slip, [600, 1, wrong(0)], ...run(1000)], rolling)).toMatchObject({ slips: 1 });
    // Paid: sum 0 is over, the pick at 900 falls into the reveal, the rest go on.
    const paid: Tape = [slip, [900, 1, right(1)], ...run(1000).slice(1)];
    expect(score(numberNibbles, p, paid, choppy)).toMatchObject({ raw: 9, slips: 1, points: 720 + 180 });
  });
});

describe('Thumb Type', () => {
  const p = thumbType.generate(2);
  const text = p.words.join('');
  const typed = (every: number, n = text.length): TapeEvent[] => [...text].slice(0, n).map((l, i) => [(i + 1) * every, 1, letterCode(l)]);
  const wrong = (letter: string) => (letterCode(letter) + 1) % 26;
  it('scores letters and speed', () => {
    expect(score(thumbType, p, typed(250), choppy)).toMatchObject({ points: 1000, raw: text.length, slips: 0 });
    expect(score(thumbType, p, typed(500), choppy).points).toBe(500 + Math.floor(((20_000 - text.length * 500) * 500) / 14_000));
    const n = p.words[0]!.length + 1;
    expect(score(thumbType, p, typed(250, n), choppy)).toEqual({ points: Math.floor((n * 500) / text.length), raw: n, slips: 0, line: '1 word · tide\'s out' });
  });
  it('locks the keys after a paid slip, not after a forgiven one', () => {
    const tape: Tape = [[100, 1, wrong(text[0]!)], [300, 1, letterCode(text[0]!)], [499, 1, letterCode(text[0]!)], [500, 1, letterCode(text[0]!)]];
    expect(score(thumbType, p, tape, choppy)).toMatchObject({ raw: 1, slips: 1 });
    // Rolling forgives the first: the letter at 300 counts; what follows is a slip unless the word repeats it.
    expect(score(thumbType, p, tape.slice(0, 2), rolling)).toMatchObject({ raw: 1, slips: 1, line: '0 words · tide\'s out · 1 slip' });
    expect(score(thumbType, p, tape.slice(0, 2), choppy)).toMatchObject({ raw: 0 });
  });
});

describe('Shell Count', () => {
  const p = shellCount.generate(4);
  const right = (i: number) => p.peeks[i]!.choices.indexOf(p.peeks[i]!.n);
  /** One pick per peek, `after` ms after the wave; the next peek starts 500 ms later. */
  const run = (ease: Ease, after: number, pick = right): TapeEvent[] => {
    let start = 0;
    return p.peeks.map((_, i) => {
      const t = coverAt(start, ease) + after;
      start = t + 500;
      return [t, 1, pick(i)];
    });
  };
  it('scores a right pick by how soon it comes', () => {
    for (const ease of [calm, rolling, choppy]) expect(score(shellCount, p, run(ease, 0), ease)).toEqual({ points: 1000, raw: 5, slips: 0, line: '5 of 5' });
    expect(score(shellCount, p, run(rolling, 1250), rolling).points).toBe(5 * 180);
    expect(score(shellCount, p, run(rolling, 2499), rolling).points).toBe(5 * 160);
  });
  it('ignores picks before the wave and lets a peek time out', () => {
    expect(score(shellCount, p, [[600, 1, right(0)]], rolling)).toMatchObject({ points: 0, slips: 0 });
    expect(score(shellCount, p, [[coverAt(0, rolling) + 2500, 1, right(0)]], rolling)).toMatchObject({ points: 0, slips: 0 });
  });
  it('crosses out a forgiven slip and ends the peek on a paid one', () => {
    const at = coverAt(0, rolling);
    const other = (right(0) + 1) % 3;
    expect(score(shellCount, p, [[at + 100, 1, other], [at + 625, 1, right(0)]], rolling)).toMatchObject({ points: 190, raw: 1, slips: 1 });
    const c = coverAt(0, choppy);
    expect(score(shellCount, p, [[c + 100, 1, other], [c + 625, 1, right(0)]], choppy)).toMatchObject({ points: 0, slips: 1 });
  });
});

describe('Tide Order', () => {
  const p = tideOrder.generate(9);
  const labels = [...Array.from({ length: 12 }, (_, i) => i + 1), ...Array.from({ length: 12 }, (_, i) => 12 - i)];
  const run = (every: number): TapeEvent[] => labels.map((l, i) => [(i + 1) * every + (i >= 12 ? 400 : 0), 1, l]);
  it('scores bubbles and speed', () => {
    expect(score(tideOrder, p, run(300), choppy)).toEqual({ points: 1000, raw: 24, slips: 0, line: '24 bubbles · 7.6 s' });
    expect(score(tideOrder, p, run(550), choppy).points).toBe(500 + Math.floor(((20_000 - 13_600) * 500) / 12_000));
    expect(score(tideOrder, p, run(300).slice(0, 6), choppy)).toEqual({ points: 125, raw: 6, slips: 0, line: '6 bubbles · tide\'s out' });
  });
  it('locks after a paid slip and ignores popped bubbles and the gap between boards', () => {
    expect(score(tideOrder, p, [[100, 1, 5], [300, 1, 1]], choppy)).toMatchObject({ raw: 0, slips: 1 });
    expect(score(tideOrder, p, [[100, 1, 5], [500, 1, 1]], choppy)).toMatchObject({ raw: 1, slips: 1 });
    expect(score(tideOrder, p, [[100, 1, 5], [300, 1, 1]], rolling)).toMatchObject({ raw: 1, slips: 1 });
    expect(score(tideOrder, p, [[100, 1, 1], [200, 1, 1]], choppy)).toMatchObject({ raw: 1, slips: 0 });
    const flood = run(300).slice(0, 12);
    expect(score(tideOrder, p, [...flood, [3999, 1, 12]], choppy)).toMatchObject({ raw: 12, slips: 0 });
    expect(score(tideOrder, p, [...flood, [4000, 1, 12]], choppy)).toMatchObject({ raw: 13 });
  });
});
