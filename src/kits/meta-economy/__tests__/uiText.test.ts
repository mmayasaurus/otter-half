import { describe, expect, it } from 'vitest';
import type { LateNews } from '../bus';
import { bandLine, bondFeed, ceremonyLine, ceremonyTitle } from '../ui/ceremonyText';
import { amountText } from '../ui/amount';
import { lateText } from '../ui/lateText';
import { shorePoints } from '../ui/shore';
import { comingUp, hidesAmount, ledgerVerb, pearlNouns, shellsByFamily } from '../ui/purse/parts';
import { UNLOCKS } from '../unlocks';
import type { GrantDoc, LedgerEntry, PairDoc, PairKey } from '../types';

const news = (pair: PairKey, pearls = 1): LateNews => ({ pair, backlog: false, receipt: { grantId: pair, shells: 0, pearls, bondXp: 0, duplicate: false, resting: false } });

describe('amounts', () => {
  it('stay short and never round up', () => {
    expect([0, 312, 9999, 10_000, 12_390, 999_999, 1_250_000].map(amountText)).toEqual(['0', '312', '9,999', '10k', '12.3k', '999.9k', '1.2m']);
  });
});

describe('ceremony words', () => {
  it('fit one level or several', () => {
    expect(ceremonyTitle(4, 5)).toBe('Bond 5');
    expect(ceremonyTitle(4, 6)).toBe('Bond 4 → 6');
    for (let level = 2; level < 140; level++) expect(ceremonyLine(level)).not.toBe('');
    expect(ceremonyLine(33)).toBe(ceremonyLine(33));
  });
  it('mention a band only when it starts', () => {
    expect(bandLine(4, 5)).toContain('Paw in Paw');
    expect(bandLine(5, 6)).toBe('');
    expect(bandLine(3, 7)).toContain('Paw in Paw');
    expect(bondFeed(5).line).toContain('Paw in Paw');
    expect(bondFeed(6).line).toContain('6');
  });
});

describe('late Pearls', () => {
  it('share one sentence', () => {
    expect(lateText([news('pair.play')])).toBe('A Pearl rolled in: a game together');
    expect(lateText([news('pair.play', 0)])).toBe('');
    const many = lateText(['pair.day', 'pair.play', 'pair.pawhold', 'pair.question'].map((k) => news(k as PairKey)));
    expect(many).toMatch(/4/);
    expect(many).toMatch(/and 1 more/);
  });
});

describe('the purse', () => {
  it('groups my Shells of today, and nobody else’s', () => {
    const grant = (key: string, shells: number, scope = 'me', day = 'd'): GrantDoc => ({ key, shells, scope, day } as GrantDoc);
    expect(shellsByFamily([grant('care.goal', 5), grant('care.checkin', 10), grant('play.finish', 5), grant('play.win', 5, 'you'), grant('care.goal', 5, 'me', 'e'), grant('milestone.set', 60)], 'me', 'd'))
      .toEqual([{ family: 'care', shells: 15 }, { family: 'play', shells: 5 }]);
    expect(pearlNouns([{ key: 'pair.play', settled: { day: 'd', pearls: 1 } }, { key: 'pair.day', settled: { day: 'd', pearls: 0 } }] as PairDoc[], 'd')).toEqual(['a game together']);
  });
  it('describes the next rungs with a date', () => {
    const next = UNLOCKS.filter((d) => d.level === 5);
    const created = Date.parse('2026-12-20T12:00:00Z');
    expect(comingUp(next, created, true)).toMatch(/open at Bond 5.*December/);
    expect(comingUp(next, created, false)).not.toMatch(/Bond/);
    expect(comingUp([], created, true)).not.toBe('');
  });
  it('keeps a closed pouch a surprise', () => {
    const pouch = { kind: 'pouch', by: 'a', giftTo: 'b', pouch: 'sent', state: 'done' } as LedgerEntry;
    expect(hidesAmount(pouch, 'b')).toBe(true);
    expect(hidesAmount(pouch, 'a')).toBe(false);
    expect(hidesAmount({ ...pouch, pouch: 'opened' }, 'b')).toBe(false);
    expect(ledgerVerb({ ...pouch, undoneAt: 1 }, 'a')).toBeTruthy();
  });
});

describe('the shore', () => {
  it('has a hundred places, apart from each other and inside the picture', () => {
    const points = shorePoints(100);
    expect(points).toHaveLength(100);
    points.slice(1).forEach((p, i) => expect(Math.hypot(p.x - points[i]!.x, p.y - points[i]!.y)).toBeGreaterThan(7));
    for (const p of points) expect(p.x > 8 && p.x < 352 && p.y > 20 && p.y < 200).toBe(true);
  });
});
