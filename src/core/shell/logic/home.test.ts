import { describe, expect, it } from 'vitest';
import { normalizeFeature, type Feature } from '@/core/registry';
import { confirmsDelete, exportFileName, gainText, grantNews, mergeRecents, pickWidgets, pushRecent, resolveRecents, walletGain, RECENTS_MAX, WIDGETS_AUTO, WIDGETS_MAX } from './home';

const load = () => Promise.resolve({ default: () => null });
const mk = (id: string, extra: Partial<Parameters<typeof normalizeFeature>[0]> = {}): Feature =>
  normalizeFeature({ id, title: id, tagline: '', icon: '🎲', load, ...extra });

describe('recents', () => {
  it('keeps newest first without duplicates, bounded', () => {
    let list = pushRecent([], 'a', 1);
    list = pushRecent(list, 'b', 2);
    list = pushRecent(list, 'a', 3);
    expect(list).toEqual([{ id: 'a', at: 3 }, { id: 'b', at: 2 }]);
    for (let i = 0; i < 30; i++) list = pushRecent(list, `f${i}`, 10 + i);
    expect(list).toHaveLength(RECENTS_MAX);
    expect(list[0].id).toBe('f29');
  });
  it('resolves only features that may be shown', () => {
    const features = [mk('us-a'), mk('us-b', { status: 'hidden' }), mk('us-c', { listed: false }), mk('us-d')];
    const list = [{ id: 'us-d', at: 4 }, { id: 'us-c', at: 3 }, { id: 'us-b', at: 2 }, { id: 'gone', at: 1 }, { id: 'us-a', at: 0 }];
    expect(resolveRecents(list, features).map((f) => f.id)).toEqual(['us-d', 'us-a']);
    expect(resolveRecents(list, features, 1).map((f) => f.id)).toEqual(['us-d']);
  });
});

describe('widgets', () => {
  const features = [
    ...Array.from({ length: 12 }, (_, i) => mk(`us-w${i}`, { widget: load })),
    mk('us-nowidget'),
    mk('meta-hidden', { widget: load, status: 'hidden' }),
  ];
  it('auto-picks unread first, then recent, then registry order', () => {
    const picked = pickWidgets(features, null, new Map([['us-w9', 2]]), [{ id: 'us-w5', at: 9 }, { id: 'us-w7', at: 8 }]);
    expect(picked).toHaveLength(WIDGETS_AUTO);
    expect(picked.map((f) => f.id).slice(0, 4)).toEqual(['us-w9', 'us-w5', 'us-w7', 'us-w0']);
    expect(picked.some((f) => f.id === 'meta-hidden' || f.id === 'us-nowidget')).toBe(false);
  });
  it('honours an explicit choice, in order, skipping unknown ids', () => {
    expect(pickWidgets(features, ['us-w3', 'nope', 'us-w1', 'us-w3', 'us-nowidget'], new Map(), []).map((f) => f.id)).toEqual(['us-w3', 'us-w1']);
    expect(pickWidgets(features, [], new Map(), [])).toEqual([]);
    const many = features.map((f) => f.id);
    expect(pickWidgets(features, many, new Map(), [])).toHaveLength(WIDGETS_MAX);
  });
  it('copes with no features at all', () => {
    expect(pickWidgets([], null, new Map(), [])).toEqual([]);
  });
});

describe('wallet', () => {
  const base = { shells: 10, pearls: 1, xp: 50, level: 2 };
  it('reports growth only', () => {
    expect(walletGain(base, base)).toBeNull();
    expect(walletGain(base, { ...base, shells: 15 })).toEqual({ shells: 5, pearls: 0, xp: 0, levelUp: null });
    expect(walletGain(base, { ...base, shells: 4 })).toBeNull();
    expect(walletGain(base, { ...base, xp: 60 })).toBeNull();
    expect(walletGain(base, { shells: 12, pearls: 2, xp: 120, level: 3 })).toEqual({ shells: 2, pearls: 1, xp: 70, levelUp: 3 });
  });
  it('does not announce the whole purse on a phone that sees it for the first time', () => {
    expect(walletGain({ shells: 0, pearls: 0, xp: 0, level: 1 }, { shells: 305, pearls: 2, xp: 400, level: 3 })).toBeNull();
  });
  it('writes the gain', () => {
    expect(gainText({ shells: 5, pearls: 0, xp: 0, levelUp: null })).toBe('+5 Shells');
    expect(gainText({ shells: 1, pearls: 1, xp: 0, levelUp: null })).toBe('+1 Shell and 1 Pearl');
    expect(gainText({ shells: 0, pearls: 3, xp: 0, levelUp: null })).toBe('+3 Pearls');
    expect(gainText({ shells: 0, pearls: 0, xp: 0, levelUp: 4 })).toBe('');
  });
});

describe('settings helpers', () => {
  it('names the export file', () => {
    expect(exportFileName('Our Raft!', new Date(2026, 11, 25))).toBe('otter-half-our-raft-2026-12-25.json');
    expect(exportFileName('  ', new Date(2026, 0, 5))).toBe('otter-half-raft-2026-01-05.json');
    expect(exportFileName('Café Île', new Date(2026, 0, 5))).toBe('otter-half-cafe-ile-2026-01-05.json');
  });
  it('confirms deletion only on a matching name', () => {
    expect(confirmsDelete('our  raft', 'Our Raft')).toBe(true);
    expect(confirmsDelete(' Our Raft ', 'Our Raft')).toBe(true);
    expect(confirmsDelete('our', 'Our Raft')).toBe(false);
    expect(confirmsDelete('', '')).toBe(false);
  });
});

describe('mergeRecents', () => {
  it('takes the latest time per feature and sorts newest first', () => {
    expect(mergeRecents([{ id: 'a', at: 1 }, { id: 'b', at: 5 }], [{ id: 'a', at: 9 }, { id: 'c', at: 2 }])).toEqual([
      { id: 'a', at: 9 },
      { id: 'b', at: 5 },
      { id: 'c', at: 2 },
    ]);
    expect(mergeRecents([], [])).toEqual([]);
  });
});

describe('grantNews', () => {
  const level = { from: 1, to: 2 };
  it('announces a plain grant and a new level', () => {
    expect(grantNews({ levelUp: null }, false)).toBe('amounts');
    expect(grantNews({ levelUp: level }, false)).toBe('level');
  });
  it('leaves a quiet grant to its feature, but still tells a new level', () => {
    expect(grantNews({ quiet: true, levelUp: null }, false)).toBe('none');
    expect(grantNews({ quiet: true, levelUp: null }, true)).toBe('none');
    expect(grantNews({ quiet: true, levelUp: level }, false)).toBe('level');
  });
  it('leaves levels and its own payouts to the economy kit', () => {
    expect(grantNews({ levelUp: level }, true)).toBe('amounts');
    expect(grantNews({ key: 'meta-economy:x', levelUp: level }, true)).toBe('none');
    expect(grantNews({ key: 'meta-economy:x', levelUp: null }, false)).toBe('amounts');
  });
});
