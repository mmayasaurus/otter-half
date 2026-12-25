import { describe, expect, it } from 'vitest';
import { FINN, MAPLE } from './fixtures';
import { opinionFrom, opinionLine, opinionOf, otterPicksReply } from './opinion';
import { PACK } from './pack/content';
import { primaryTrait } from './traitRules';
import type { Opinion, Traits } from './types';

const EVEN: Traits = { pluck: 5, wonder: 5, tenderness: 5, mischief: 5, stillness: 5 };

describe('opinions', () => {
  it('follows the table to within three points over 10,000 otters', () => {
    const table: Record<Opinion, [number, number, number, number]> = {
      loves: [60, 30, 10, 0], likes: [20, 50, 20, 10], unsure: [0, 30, 40, 30], 'not-for-me': [0, 15, 30, 55],
    };
    const order: Opinion[] = ['loves', 'likes', 'unsure', 'not-for-me'];
    for (const base of order) {
      const n = { loves: 0, likes: 0, unsure: 0, 'not-for-me': 0 };
      for (let i = 0; i < 10_000; i++) n[opinionFrom(base, 'tg-tall-hall', `member-${i}`)]++;
      order.forEach((o, i) => expect(Math.abs(n[o] / 100 - table[base][i]!), `${base} -> ${o}: ${n[o] / 100}`).toBeLessThanOrEqual(3));
    }
  });

  it('is stable for one otter, and two otters often disagree', () => {
    const of = (id: string): Opinion[] => PACK.discoveries.map((d) => opinionOf(d.id, id, PACK));
    expect(of('m_a')).toEqual(of('m_a'));
    const [a, b] = [of('m_a'), of('m_b')];
    const differ = a.filter((o, i) => o !== b[i]).length;
    expect(differ).toBeGreaterThan(20);
    expect(() => opinionOf('nope', 'm_a', PACK)).toThrow(/nope/);
  });

  it('says it in the otter\'s own name and pronouns', () => {
    for (const d of PACK.discoveries) {
      for (const o of [MAPLE, FINN]) {
        const line = opinionLine(d.id, o, PACK);
        expect(line).toContain(o.name);
        expect(line).not.toMatch(/[{}]/);
        expect(line).toBe(opinionLine(d.id, o, PACK));
      }
    }
  });
});

describe('otterPicksReply', () => {
  it('answers in character', () => {
    for (const d of PACK.discoveries) {
      for (const r of d.replies) {
        const top = primaryTrait(r.traits);
        expect(otterPicksReply(d, { ...EVEN, [top]: 9 }, 'seed')).toBe(r.id);
      }
    }
  });

  it('picks by seed when nothing fits or everything does', () => {
    const d = PACK.discoveries[0]!;
    const all = new Set(Array.from({ length: 60 }, (_, i) => otterPicksReply(d, EVEN, `s${i}`)));
    expect([...all].sort()).toEqual(['a', 'b', 'c']);
    expect(otterPicksReply(d, EVEN, 's1')).toBe(otterPicksReply(d, EVEN, 's1'));
  });
});
