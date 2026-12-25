import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', async () => (await import('./testkit')).sdk);

import { stats } from './stats';
import { fake } from './testkit';

beforeEach(() => fake.reset());

describe('stats.record', () => {
  it('counts my plays for a feature', async () => {
    await stats.record('arcade-hop', { score: 120, vs: 'solo' });
    fake.advance(1000);
    await stats.record('arcade-hop', { score: 80, vs: 'solo', mode: 'zen' });
    const { me, partner } = stats.get('arcade-hop');
    expect(me).toMatchObject({ member: fake.A.id, feature: 'arcade-hop', plays: 2, bestScore: 120, totalScore: 200, lastPlayedAt: fake.now() });
    expect(me.modes.zen).toMatchObject({ plays: 1, bestScore: 80 });
    expect(partner.plays).toBe(0);
    expect(fake.all('core.stats')).toHaveLength(1);
  });

  it('keeps features and members in separate documents', async () => {
    await stats.record('arcade-hop', { result: 'done' });
    await stats.record('table-chess', { result: 'win', vs: 'ai' });
    fake.signIn('B');
    await stats.record('table-chess', { result: 'loss', vs: 'ai' });
    expect(fake.all('core.stats')).toHaveLength(3);
    expect(stats.get('table-chess').me).toMatchObject({ member: fake.B.id, losses: 1, wins: 0 });
    expect(stats.get('table-chess').partner).toMatchObject({ member: fake.A.id, wins: 1 });
  });

  it('derives head-to-head from both partners\' documents', async () => {
    // Three games against each other; each phone records its own side.
    await stats.record('table-chess', { result: 'win', vs: 'partner' });
    await stats.record('table-chess', { result: 'loss', vs: 'partner' });
    await stats.record('table-chess', { result: 'draw', vs: 'partner' });
    await stats.record('table-chess', { result: 'win', vs: 'ai' }); // not part of the record between them
    expect(stats.get('table-chess').h2h).toEqual({ me: 1, partner: 1, draws: 1, plays: 3 });
    fake.signIn('B');
    expect(stats.get('table-chess').h2h).toEqual({ me: 1, partner: 1, draws: 1, plays: 3 }); // already right from A's side alone
    await stats.record('table-chess', { result: 'loss', vs: 'partner' });
    await stats.record('table-chess', { result: 'win', vs: 'partner' });
    await stats.record('table-chess', { result: 'draw', vs: 'partner' });
    await stats.record('table-chess', { result: 'win', vs: 'partner' }); // a fourth game A's phone has not recorded yet
    expect(stats.get('table-chess').h2h).toEqual({ me: 2, partner: 1, draws: 1, plays: 4 });
    fake.signIn('A');
    expect(stats.get('table-chess').h2h).toEqual({ me: 1, partner: 2, draws: 1, plays: 4 });
  });

  it('counts a keyed play once', async () => {
    expect(await stats.record('table-chess', { result: 'win', vs: 'partner', key: 'm7' })).toBe(true);
    expect(await stats.record('table-chess', { result: 'win', vs: 'partner', key: 'm7' })).toBe(false);
    const [a, b] = await Promise.all([
      stats.record('table-chess', { result: 'loss', vs: 'partner', key: 'm8' }),
      stats.record('table-chess', { result: 'loss', vs: 'partner', key: 'm8' }),
    ]);
    expect([a, b].sort()).toEqual([false, true]);
    expect(stats.get('table-chess').me).toMatchObject({ plays: 2, wins: 1, losses: 1 });
  });

  it('lets each partner record the same match key', async () => {
    await stats.record('table-chess', { result: 'win', vs: 'partner', key: 'm7' });
    fake.signIn('B');
    expect(await stats.record('table-chess', { result: 'loss', vs: 'partner', key: 'm7' })).toBe(true);
    expect(stats.get('table-chess').h2h).toEqual({ me: 0, partner: 1, draws: 0, plays: 1 });
  });

  it('works offline', async () => {
    fake.setOnline(false);
    await stats.record('arcade-hop', { score: 5 });
    expect(stats.get('arcade-hop').me.plays).toBe(1);
  });

  it('needs a feature id', async () => {
    await expect(stats.record('', {})).rejects.toThrow();
  });
});

describe('stats.recent', () => {
  it('lists what either partner played lately', async () => {
    await stats.record('arcade-hop', {});
    fake.advance(1000);
    await stats.record('table-chess', {});
    fake.advance(1000);
    fake.signIn('B');
    await stats.record('arcade-hop', {});
    const recent = stats.recent();
    expect(recent.map((r) => r.feature)).toEqual(['arcade-hop', 'table-chess']);
    expect(recent[0]).toMatchObject({ plays: 2, mine: fake.now(), theirs: fake.now() - 2000 });
    expect(recent[1]).toMatchObject({ mine: null, theirs: fake.now() - 1000 });
    expect(stats.recent(1)).toHaveLength(1);
  });
});
