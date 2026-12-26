import { describe, expect, it } from 'vitest';
import { PARTY_CATALOG } from '@/kits/party-play-kit';
import { badgeText, buildStack, countWord, moduleBadge, QUIET_ID } from './stack';
import { feed, game, sess } from './fixtures';

const A = game('party-aa', { title: 'Alpha', glyph: '🅰️' });
const B = game('party-bb', { title: 'Beta' });

describe('buildStack', () => {
  it('is empty with an invitation-free line when nothing waits', () => {
    expect(buildStack([], [A])).toEqual({ total: 0, headline: "Nothing waiting. The tide's all yours.", bubbles: [] });
    expect(buildStack([feed('party-aa')], [A]).total).toBe(0);
  });

  it('counts items, not bubbles, and joins the parts in rank order', () => {
    const s = buildStack([
      feed('party-aa', { forMe: [sess('s2', 20), sess('s1', 10)] }),
      feed('party-bb', { forMe: [sess('s3', 30)] }),
    ], [A, B]);
    expect(s.headline).toBe('Three bubbles are waiting for you.');
    expect(s.bubbles.map((b) => [b.title, b.label, badgeText(b.count)])).toEqual([['Beta', '1 to answer', null], ['Alpha', '2 to answer', '2']]);
    const mixed = buildStack([feed('party-aa', {
      forMe: [sess('s1', 1), sess('s2', 2)], toReveal: [sess('r1', 5)], turns: [{ id: 't1', at: 3, link: '/f/party-aa/m/t1' }],
    })], [A]).bubbles[0]!;
    expect(mixed.label).toBe('1 ready to pop · 2 to answer · your move');
    expect(mixed.a11y).toBe('Alpha: 1 ready to pop · 2 to answer · your move. Opens the next one.');
    expect(mixed).toMatchObject({ count: 4, reveal: 1, answer: 2, turn: 1, newestAt: 5 });
  });

  it('opens the most ready item, then the oldest, then the lowest id', () => {
    const top = (f: Parameters<typeof feed>[1]) => buildStack([feed('party-aa', f)], [A]).bubbles[0]!.top;
    expect(top({ forMe: [sess('new', 9), sess('old', 2)] })).toMatchObject({ refId: 'old', link: '/f/party-aa/s/old' });
    expect(top({ forMe: [sess('old', 1)], toReveal: [sess('r', 99)] }).refId).toBe('r');
    expect(top({ forMe: [sess('b', 5), sess('a', 5)] }).refId).toBe('a');
    expect(top({ turns: [{ id: 't', at: 1, link: '/f/party-aa/m/t' }] }).link).toBe('/f/party-aa/m/t');
  });

  it('sorts bubbles by readiness, then the newest arrival, then id', () => {
    const C = game('party-cc');
    const s = buildStack([
      feed('party-aa', { forMe: [sess('x', 50)] }),
      feed('party-bb', { forMe: [sess('y', 1), sess('z', 60)] }),
      feed('party-cc', { toReveal: [sess('w', 1)] }),
    ], [A, B, C]);
    expect(s.bubbles.map((b) => b.id)).toEqual(['party-cc', 'party-bb', 'party-aa']);
    const tie = buildStack([feed('party-bb', { forMe: [sess('y', 5)] }), feed('party-aa', { forMe: [sess('x', 5)] })], [A, B]);
    expect(tie.bubbles.map((b) => b.id)).toEqual(['party-aa', 'party-bb']);
  });

  it('puts quiet items from every game in one bubble that names none of them', () => {
    const s = buildStack([
      feed('party-aa', { forMe: [sess('q1', 1, { quiet: true }), sess('n', 2)] }),
      feed('party-bb', { toReveal: [sess('q2', 3, { quiet: true })] }),
    ], [A, B]);
    const quiet = s.bubbles.find((b) => b.id === QUIET_ID)!;
    expect(quiet).toMatchObject({ moduleId: null, title: 'Something for you', label: '2 waiting', a11y: 'Something for you: 2 waiting. Opens the next one.' });
    expect(`${quiet.title}${quiet.label}${quiet.a11y}${quiet.glyph}`).not.toMatch(/Alpha|Beta|🅰️|🎲/);
    expect(PARTY_CATALOG.map((g) => g.glyph)).not.toContain(quiet.glyph);
    expect(s.total).toBe(3);
    expect(moduleBadge(s, 'party-aa')).toBe(1);
    expect(moduleBadge(s, 'party-bb')).toBe(0);
  });

  it('counts a session once, and the reveal wins', () => {
    const s = buildStack([feed('party-aa', { forMe: [sess('s', 1)], toReveal: [sess('s', 1)] })], [A]);
    expect(s.total).toBe(1);
    expect(s.bubbles[0]).toMatchObject({ reveal: 1, answer: 0 });
  });

  it('keeps equal session ids of different games apart', () => {
    expect(buildStack([feed('party-aa', { forMe: [sess('s', 1)] }), feed('party-bb', { forMe: [sess('s', 1)] })], [A, B]).total).toBe(2);
  });

  it('drops games that cannot be opened and sessions that are over', () => {
    const s = buildStack([
      feed('party-gone', { forMe: [sess('s', 1)] }),
      feed('party-aa', { forMe: [sess('f', 1, { status: 'finished' })], toReveal: [sess('x', 1, { status: 'archived' })] }),
    ], [A]);
    expect(s.total).toBe(0);
  });

  it('keeps a reveal I have not watched, also once my partner finished the round', () => {
    const s = buildStack([feed('party-aa', { toReveal: [sess('f', 1, { status: 'finished' })] })], [A]);
    expect([s.total, s.bubbles[0]!.label]).toEqual([1, '1 ready to pop']);
  });

  it('spells numbers to twelve and caps the badge', () => {
    expect([1, 2, 12, 13].map(countWord)).toEqual(['One', 'Two', 'Twelve', '13']);
    expect([1, 2, 99, 100].map(badgeText)).toEqual([null, '2', '99', '99+']);
    const many = buildStack([feed('party-aa', { forMe: Array.from({ length: 13 }, (_, i) => sess(`s${i}`, i)) })], [A]);
    expect(many.headline).toBe('13 bubbles are waiting for you.');
    expect(buildStack([feed('party-aa', { forMe: [sess('s', 1)] })], [A]).headline).toBe('One bubble is waiting for you.');
  });
});
