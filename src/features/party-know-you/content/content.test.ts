import { describe, expect, it } from 'vitest';
import { lintDeck } from '@/kits/party-deck-kit';
import { normalizeGuess } from '@/kits/party-play-kit';
import { ME_AREAS } from '../areas';
import type { AreaId, KyCard } from '../types';
import { ME_CARDS } from './me';
import { US_CARDS } from './us';

const len = (s: string): number => Array.from(s).length;
/** Area → [Splash, Wade, Swim] from the design. */
const PLAN: Record<Exclude<AreaId, 'us'>, [number, number, number]> = {
  food: [18, 9, 1], comforts: [9, 12, 5], childhood: [11, 12, 3], habits: [17, 10, 1], favourites: [19, 10, 1],
  peeves: [14, 9, 1], dreams: [9, 12, 7], fears: [5, 10, 7], play: [16, 10, 2],
};
const OPTS = { textOf: (c: KyCard) => c.text, maxLen: 90, maxHeat: 1 as const, require: ['category', 'mood', 'minutes'] as ('category' | 'mood' | 'minutes')[] };

// Pairwise comparison of a whole deck: slow on a busy machine.
describe('the shared lint', { timeout: 60_000 }, () => {
  it('finds nothing in the Both Ways deck', () => {
    expect(lintDeck(ME_CARDS, { ...OPTS, categories: [...ME_AREAS] })).toEqual([]);
  });
  it('finds nothing in the About Us deck', () => {
    expect(lintDeck(US_CARDS, { ...OPTS, categories: ['us'] })).toEqual([]);
  });
});

describe('every card', () => {
  const problems = (check: (c: KyCard) => string | false): string[] =>
    [...ME_CARDS, ...US_CARDS].flatMap((c) => { const p = check(c); return p ? [`${c.id}: ${p}`] : []; });

  it('has the family, id and depth of its deck', () => {
    expect(ME_CARDS.filter((c) => c.family !== 'me' || !/^kym-\d{4}$/.test(c.id))).toEqual([]);
    expect(US_CARDS.filter((c) => c.family !== 'us' || !/^kyu-\d{4}$/.test(c.id))).toEqual([]);
    expect(problems((c) => (c.depth > 3 || c.heat > 1) && 'too deep or too warm')).toEqual([]);
  });

  it('has four distinct, short options', () => {
    expect(problems((c) => {
      if (c.options === 'who') return c.family !== 'us' && 'who outside About Us';
      if (c.options.length !== 4) return `${c.options.length} options`;
      if (new Set(c.options.map(normalizeGuess)).size !== 4) return 'options repeat';
      const long = c.options.find((o) => len(o) > 28 || o.trim() !== o || !o);
      return long !== undefined && `option "${long}" is ${len(long)} long`;
    })).toEqual([]);
  });

  it('has a reef label that reads after a name', () => {
    expect(problems((c) => {
      if (!c.reef || len(c.reef) > 48) return `label is ${len(c.reef)} long`;
      if (/(?<![a-z])(you|your|yours|my|our)(?![a-z])/i.test(c.reef)) return `pronoun in "${c.reef}"`;
      return /[.?!]$/.test(c.reef) && `sentence as a label: "${c.reef}"`;
    })).toEqual([]);
    for (const deck of [ME_CARDS, US_CARDS]) {
      const labels = deck.map((c) => normalizeGuess(c.reef));
      expect(labels.filter((l, i) => labels.indexOf(l) !== i)).toEqual([]);
    }
  });

  it('keeps its follow-up to one short prompt', () => {
    expect(problems((c) => c.followUps !== undefined && (c.followUps.length !== 1 || len(c.followUps[0]!) > 60) && 'follow-up')).toEqual([]);
  });
});

describe('the mix', () => {
  it('has 240 cards about one person, spread as planned', () => {
    expect(ME_CARDS).toHaveLength(240);
    for (const area of ME_AREAS) {
      const of = ME_CARDS.filter((c) => c.category === area);
      const split = [1, 2, 3].map((d) => of.filter((c) => c.depth === d).length);
      PLAN[area as keyof typeof PLAN].forEach((n, i) => expect(Math.abs(split[i]! - n), `${area} depth ${i + 1}`).toBeLessThanOrEqual(2));
    }
  });
  it('has 60 cards about the two, playable by a brand-new pair', () => {
    expect(US_CARDS).toHaveLength(60);
    expect([1, 2, 3].map((d) => US_CARDS.filter((c) => c.depth === d).length)).toEqual([24, 28, 8]);
    expect(US_CARDS.filter((c) => c.options === 'who').length).toBeLessThanOrEqual(20);
    expect(US_CARDS.filter((c) => c.needs?.includes('shared-history')).length).toBeLessThanOrEqual(20);
  });
  it('stays mostly sweet', () => {
    const all = [...ME_CARDS, ...US_CARDS];
    expect(all.filter((c) => c.heat === 1).length).toBeLessThanOrEqual(all.length / 10);
  });
});
