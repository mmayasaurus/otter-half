import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import type { ComfortLevel } from '@/kits/arcade-kit';
import { EASE, windowFor } from '../ease';
import { judge, withTicks } from '../judge';
import { RULES, rulesOf } from './index';
import { FIELD, RADIUS, hitBubble, generate as tideOrder } from './tideOrder';
import { generate as heaveHo } from './heaveHo';
import { generate as numberNibbles } from './numberNibbles';
import { generate as quickPaws } from './quickPaws';
import { generate as shellCount } from './shellCount';
import { generate as thumbType, neighbourKeys } from './thumbType';
import type { SplashRules, Tape, TapeEvent } from '../types';

const LEVELS: readonly ComfortLevel[] = ['calm', 'rolling', 'choppy'];
const SEEDS = Array.from({ length: 500 }, (_, i) => i * 7919 + 1);

/** Any code, any time: what a very excited otter would send. */
function noise(rules: SplashRules, prompt: unknown, seed: number): Tape {
  const r = rng(seed).fork('noise');
  const own = rules.bot(prompt, r.pick(LEVELS), r.fork('bot'));
  const extra = Array.from({ length: r.int(0, 60) }, (): TapeEvent => [r.int(0, 27_000), r.int(1, 2), r.int(0, 25)]);
  return [...own, ...extra].sort((a, b) => a[0] - b[0]);
}

describe('prompts', () => {
  it('are pinned for rules version 1', () => {
    expect(quickPaws(1)).toMatchInlineSnapshot(`
      {
        "jumpAt": [
          1725,
          4700,
          7925,
          12069,
          16390,
        ],
        "leaves": [
          {
            "at": 3796,
            "jump": 1,
          },
          {
            "at": 6571,
            "jump": 2,
          },
        ],
      }
    `);
    expect(heaveHo(1)).toMatchInlineSnapshot(`
      {
        "beatMs": 625,
        "bpm": 96,
        "lulls": [
          10,
          16,
          18,
          23,
        ],
      }
    `);
    expect(numberNibbles(1).sums.map((s) => `${s.a}${s.op}${s.b}=${s.answer} [${s.choices.join()}]`)).toMatchInlineSnapshot(`
      [
        "4+9=13 [3,13,15]",
        "3+2=5 [3,5,6]",
        "8+3=11 [1,11,13]",
        "5+2=7 [7,8,9]",
        "38+9=47 [47,48,57]",
        "29+9=38 [28,36,38]",
        "31+7=38 [36,38,48]",
        "3×2=6 [4,6,16]",
        "5×4=20 [20,21,30]",
        "8×6=48 [38,48,50]",
      ]
    `);
    expect(shellCount(1).peeks.map((p) => `${p.n} [${p.choices.join()}] ${p.items.map((i) => `${i.kind[0]}${i.x},${i.y},${i.turn}`).join(' ')}`)).toMatchInlineSnapshot(`
      [
        "6 [5,6,7] s935,494,28 s747,509,-37 s418,714,-38 s97,307,-37 s931,114,-6 s898,322,3",
        "7 [5,7,9] s404,900,-8 s753,518,-6 s89,704,-2 s744,683,-20 s754,918,-14 s65,506,15 s600,120,32",
        "6 [5,6,7] s431,510,9 s590,706,4 s591,314,-26 s269,913,28 s569,87,-9 s248,481,33 p930,694,25 p404,289,3 p424,698,-18 p103,699,-37",
        "10 [10,11,12] s432,899,36 s577,90,-19 s429,690,-16 s896,693,4 s256,304,10 s70,920,27 s744,688,-20 s596,891,-5 s933,116,30 s763,284,-34 p602,512,19 p72,107,-6 p270,686,-32",
        "10 [9,10,11] s758,79,26 s732,288,3 s68,508,-40 s432,77,26 s586,905,10 s765,910,-23 s100,292,36 s737,684,34 s399,310,-17 s413,480,30 p396,906,-14 p425,704,-31",
      ]
    `);
    expect(thumbType(1)).toMatchInlineSnapshot(`
      {
        "words": [
          "dog",
          "deck",
          "maple",
          "table",
          "splash",
        ],
      }
    `);
    expect(tideOrder(1).boards.map((b) => b.map((x) => `${x.x},${x.y}`).join(' '))).toMatchInlineSnapshot(`
      [
        "116,1057 604,385 613,1074 137,112 883,367 370,603 894,1078 874,132 600,820 639,622 384,1062 130,616",
        "110,591 394,830 364,1085 868,383 102,129 352,113 646,141 109,849 106,1081 607,822 133,346 649,348",
      ]
    `);
  });
  it('are the same every time', () => {
    for (const rules of RULES) for (const seed of SEEDS.slice(0, 50)) expect(rules.generate(seed)).toEqual(rules.generate(seed));
  });
  it('Quick Paws: gaps and leaves stay in range', () => {
    for (const seed of SEEDS) {
      const { jumpAt, leaves } = quickPaws(seed);
      expect(jumpAt[0]! >= 1500 && jumpAt[0]! <= 3000).toBe(true);
      for (let i = 1; i < 5; i++) expect(jumpAt[i]! - jumpAt[i - 1]! >= 2400 && jumpAt[i]! - jumpAt[i - 1]! <= 4400).toBe(true);
      expect(new Set(leaves.map((l) => l.jump)).size).toBe(2);
      for (const l of leaves) {
        const lead = jumpAt[l.jump]! - l.at;
        expect(l.jump >= 1 && l.jump <= 4 && lead >= 800 && lead <= 1400).toBe(true);
        // The leaf is up only while no fish can be.
        expect(l.at).toBeGreaterThanOrEqual(jumpAt[l.jump - 1]! + 1000);
      }
    }
  });
  it('Heave Ho: four lulls, never two running', () => {
    for (const seed of SEEDS) {
      const { bpm, beatMs, lulls } = heaveHo(seed);
      expect([[84, 714], [96, 625], [108, 555]]).toContainEqual([bpm, beatMs]);
      expect(lulls).toHaveLength(4);
      lulls.forEach((l, i) => expect(l >= 4 && l <= 23 && (i === 0 || l - lulls[i - 1]! >= 2)).toBe(true));
    }
  });
  it('Number Nibbles: three different positive choices, one of them right', () => {
    for (const seed of SEEDS) {
      for (const { choices, answer } of numberNibbles(seed).sums) {
        expect(new Set(choices).size).toBe(3);
        expect(choices).toContain(answer);
        expect(choices.every((c, i) => c >= 1 && (i === 0 || c > choices[i - 1]!))).toBe(true);
      }
    }
  });
  it('Thumb Type: five different words of the right lengths', () => {
    for (const seed of SEEDS) {
      const { words } = thumbType(seed);
      expect(new Set(words).size).toBe(5);
      expect([3, 4]).toContain(words[0]!.length);
      expect(words.slice(1).map((w) => w.length)).toEqual([4, 5, 5, 6]);
    }
  });
  it('Shell Count: items keep to their own cells', () => {
    for (const seed of SEEDS) {
      shellCount(seed).peeks.forEach((p, i) => {
        expect(p.n >= 4 + i && p.n <= 7 + i).toBe(true);
        const pebbles = p.items.filter((it) => it.kind === 'pebble').length;
        expect(i < 2 ? pebbles === 0 : pebbles >= 2 && pebbles <= 4).toBe(true);
        expect(p.items.length - pebbles).toBe(p.n);
        const cells = p.items.map((it) => Math.floor((it.x * 6) / 1000) + 6 * Math.floor((it.y * 5) / 1000));
        expect(new Set(cells).size).toBe(p.items.length);
        expect(new Set(p.choices).size).toBe(3);
        expect(p.choices).toContain(p.n);
      });
    }
  });
  it('Tide Order: twelve bubbles a board, none touching, all on the field', () => {
    for (const seed of SEEDS) {
      for (const board of tideOrder(seed).boards) {
        expect(board.map((b) => b.label)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
        board.forEach((b, i) => {
          expect(b.x >= RADIUS && b.x <= FIELD.w - RADIUS && b.y >= RADIUS && b.y <= FIELD.h - RADIUS).toBe(true);
          for (const o of board.slice(i + 1)) expect((b.x - o.x) ** 2 + (b.y - o.y) ** 2).toBeGreaterThanOrEqual((2 * RADIUS) ** 2);
          expect(hitBubble(board, b.x + 5, b.y - 5)).toBe(b);
        });
      }
    }
  });
});

describe('judging', () => {
  it('does not depend on ticks, and ignores what comes at or after the end', () => {
    for (const rules of RULES) {
      for (let seed = 1; seed <= 25; seed++) {
        const prompt = rules.generate(seed);
        const tape = noise(rules, prompt, seed);
        for (const level of LEVELS) {
          const ease = EASE[level];
          const end = windowFor(rules, ease);
          const plain = judge(rules, prompt, tape, ease, end);
          expect(judge(rules, prompt, withTicks(tape, end), ease, end), rules.id).toEqual(plain);
          expect(judge(rules, prompt, [...tape.filter((e) => e[0] < end), [end, 1, 0], [end + 5, 1, 1]], ease, end)).toEqual(plain);
          expect(Number.isInteger(plain.points) && plain.points >= 0 && plain.points <= 1000).toBe(true);
        }
      }
    }
  });
  it('gives nothing for an empty tape and never throws', () => {
    for (const rules of RULES) for (const level of LEVELS) expect(judge(rules, rules.generate(3), [], EASE[level], windowFor(rules, EASE[level])).points).toBe(0);
  });
  it('ends early at the same score as at the full window', () => {
    for (const rules of RULES) {
      for (let seed = 1; seed <= 20; seed++) {
        const prompt = rules.generate(seed);
        const tape = rules.bot(prompt, 'choppy', rng(seed));
        const ease = EASE.rolling;
        const full = windowFor(rules, ease);
        let state = rules.init(prompt);
        for (const ev of tape) state = rules.step(prompt, state, ev, ease);
        state = rules.step(prompt, state, [full, 0], ease);
        const end = rules.endsAt(prompt, state, ease);
        if (end !== undefined && end < full) expect(judge(rules, prompt, tape, ease, end), rules.id).toEqual(judge(rules, prompt, tape, ease, full));
      }
    }
  });
});

describe('Pebble', () => {
  it('gets better from calm to rolling to choppy, and rolling is a fair match', { timeout: 60_000 }, () => {
    const table: Record<string, number[]> = {};
    for (const rules of RULES) {
      table[rules.id] = LEVELS.map((level) => {
        let sum = 0;
        for (let seed = 1; seed <= 300; seed++) {
          const prompt = rules.generate(seed);
          const tape = rules.bot(prompt, level, rng(seed).fork('bot'));
          for (let i = 1; i < tape.length; i++) expect(tape[i]![0], rules.id).toBeGreaterThanOrEqual(tape[i - 1]![0]);
          sum += judge(rules, prompt, tape, EASE.rolling, windowFor(rules, EASE.rolling)).points;
        }
        return Math.round(sum / 300);
      });
      const [calm, rolling, choppy] = table[rules.id]!;
      expect(calm! < rolling! && rolling! < choppy!, `${rules.id} ${table[rules.id]!.join()}`).toBe(true);
      expect(rolling! >= 450 && rolling! <= 800, `${rules.id} ${rolling}`).toBe(true);
    }
  });
});

describe('the registry', () => {
  it('knows every splash and says so when it does not', () => {
    expect(RULES).toHaveLength(6);
    expect(() => rulesOf('nope' as 'quick-paws')).toThrow();
    for (const r of RULES) expect(r.windowMs >= 8000 && r.windowMs <= 25_000).toBe(true);
  });
  it('finds the keys beside a key', () => {
    expect(neighbourKeys('g').sort()).toEqual(['f', 'h', 't', 'v', 'y']);
    expect(neighbourKeys('q').sort()).toEqual(['a', 'w']);
    for (const l of 'abcdefghijklmnopqrstuvwxyz') expect(neighbourKeys(l).length).toBeGreaterThanOrEqual(2);
  });
});
