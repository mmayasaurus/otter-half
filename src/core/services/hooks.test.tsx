// @vitest-environment happy-dom
// The React hooks against the in-memory SDK of ./testkit.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', async () => (await import('./testkit')).sdk);

import { useActivity } from './activity';
import { NUDGE_INTERVAL_MS } from './inbox.logic';
import { notify, useFeatureBadge, useInbox, useNudge } from './notify';
import { rewards, useDailyRoom, useLedger, useWallet } from './rewards';
import { useMutualOptIn, useMySetting, useSpaceSetting } from './settings';
import { stats, useRecentlyPlayed, useStats } from './stats';
import { streaks, useStreak, useTogetherStreak } from './streaks';
import { fake } from './testkit';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;

async function render<T>(hook: () => T): Promise<{ readonly now: T }> {
  const seen: { now: T } = { now: undefined as T };
  function Probe(): null {
    seen.now = hook();
    return null;
  }
  root = createRoot(document.createElement('div'));
  await act(async () => root?.render(<Probe />));
  return seen;
}

/** Do something as the partner while this phone stays signed in as A on screen. */
async function asPartner(run: () => Promise<unknown>): Promise<void> {
  await act(async () => {
    fake.signIn('B');
    await run();
    fake.signIn('A');
  });
}

beforeEach(() => fake.reset());
afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
});

describe('useActivity', () => {
  const post = (i: number, at: string): void =>
    fake.partnerWrote(`core.activity.${at.slice(0, 7)}`, `p${String(i).padStart(3, '0')}`, {
      by: fake.B.id, feature: 'a-b', text: `did thing ${i}`, icon: null, link: null, together: false, at: Date.parse(at) + i, key: null,
    });

  it('pages through more entries than the limit', async () => {
    for (let i = 0; i < 12; i++) post(i, '2026-12-20T10:00:00Z');
    fake.sync();
    const feed = await render(() => useActivity(5));
    expect(feed.now.map((e) => e.text)).toEqual(['did thing 11', 'did thing 10', 'did thing 9', 'did thing 8', 'did thing 7']);
    expect(feed.now[0].line.text).toBe('Sam did thing 11');
    expect(feed.now.hasMore).toBe(true);
    await act(async () => feed.now.loadMore());
    expect(feed.now).toHaveLength(10);
    await act(async () => feed.now.loadMore());
    expect(feed.now.items).toHaveLength(12);
    expect(feed.now.hasMore).toBe(false);
  });

  it('reaches back to the first month by itself when it is quiet', async () => {
    fake.setNow(Date.parse('2027-06-10T12:00:00Z'));
    post(1, '2026-11-20T10:00:00Z');
    fake.sync();
    const feed = await render(() => useActivity(5));
    expect(feed.now.map((e) => e.text)).toEqual(['did thing 1']);
    expect(feed.now.hasMore).toBe(false);
  });
});

describe('wallet, room and ledger hooks', () => {
  it('follow a grant', async () => {
    const seen = await render(() => ({ wallet: useWallet(), room: useDailyRoom('a-b'), ledger: useLedger() }));
    expect(seen.now.wallet).toMatchObject({ shells: 0, level: 1, levelProgress: 0 });
    await act(async () => void (await rewards.grant({ feature: 'a-b', reason: 'Finished', shells: 60, pearls: 3 })));
    expect(seen.now.wallet).toMatchObject({ shells: 60, pearls: 3, xp: 90, level: 2, xpIntoLevel: 14, xpForNext: 104 });
    expect(seen.now.room).toEqual({ shells: 0, resting: true });
    expect(seen.now.ledger.entries).toHaveLength(1);
    expect(seen.now.ledger.entries[0]).toMatchObject({ by: fake.A.id, reason: 'Finished', shells: 60, pearls: 3 });
  });
});

describe('inbox hooks', () => {
  it('count, badge, read and dismiss my items only', async () => {
    const seen = await render(() => ({ inbox: useInbox(), badge: useFeatureBadge('a-b') }));
    await act(async () => void (await notify.partner({ feature: 'a-b', title: 'For Sam' })));
    expect(seen.now.inbox.unread).toBe(0);
    await asPartner(() => notify.partner({ feature: 'a-b', title: 'For Robin' }));
    expect(seen.now.inbox.items.map((i) => i.title)).toEqual(['For Robin']);
    expect(seen.now.badge).toBe(1);
    await act(async () => seen.now.inbox.markRead(seen.now.inbox.items[0].id));
    expect(seen.now.inbox.unread).toBe(0);
    expect(seen.now.badge).toBe(0);
    await act(async () => seen.now.inbox.dismiss(seen.now.inbox.items[0].id));
    expect(seen.now.inbox.items).toEqual([]);
  });

  it('close the nudge button for an hour', async () => {
    const nudge = await render(() => useNudge('k'));
    expect(nudge.now.can).toBe(true);
    await act(async () => expect(await nudge.now.send({ feature: 'a-b', title: 'Hello' })).toBe(true));
    expect(nudge.now).toMatchObject({ can: false, nextAt: fake.now() + NUDGE_INTERVAL_MS });
    await act(async () => expect(await nudge.now.send({ feature: 'a-b', title: 'Hello' })).toBe(false));
  });
});

describe('streak, stats and settings hooks', () => {
  it('show a day both marked', async () => {
    const seen = await render(() => ({ mine: useStreak('k'), theirs: useStreak('k', fake.B.id), both: useTogetherStreak('k') }));
    await act(async () => void (await streaks.mark('k')));
    expect(seen.now.both).toMatchObject({ mine: true, theirs: false, doneToday: false, count: 0 });
    await asPartner(() => streaks.mark('k'));
    expect(seen.now.mine).toMatchObject({ count: 1, doneToday: true });
    expect(seen.now.theirs).toMatchObject({ count: 1, doneToday: true });
    expect(seen.now.both).toMatchObject({ mine: true, theirs: true, doneToday: true, count: 1 });
  });

  it('derive head-to-head from both sides', async () => {
    const seen = await render(() => ({ s: useStats('a-b'), recent: useRecentlyPlayed() }));
    await act(async () => void (await stats.record('a-b', { result: 'win', score: 7, vs: 'partner', key: 'm1' })));
    await asPartner(() => stats.record('a-b', { result: 'loss', vs: 'partner', key: 'm1' }));
    expect(seen.now.s.h2h).toEqual({ me: 1, partner: 0, draws: 0, plays: 1 });
    expect(seen.now.s.me).toMatchObject({ plays: 1, wins: 1, bestScore: 7 });
    expect(seen.now.recent).toEqual([{ feature: 'a-b', lastPlayedAt: fake.now(), mine: fake.now(), theirs: fake.now(), plays: 2 }]);
  });

  it('open a mutual opt-in only with both', async () => {
    const seen = await render(() => ({ opt: useMutualOptIn('spicy'), space: useSpaceSetting('s', 0), mine: useMySetting('m', true) }));
    await act(async () => seen.now.opt.set(true));
    expect(seen.now.opt).toMatchObject({ mine: true, theirs: false, active: false });
    await asPartner(async () => (await import('./settings')).settings.setOptIn('spicy', true));
    expect(seen.now.opt.active).toBe(true);
    await act(async () => seen.now.opt.set(false));
    expect(seen.now.opt.active).toBe(false);
    await act(async () => {
      await seen.now.space[1](3);
      await seen.now.mine[1](false);
    });
    expect([seen.now.space[0], seen.now.mine[0]]).toEqual([3, false]);
    // Types widen like useState's: outside React too.
    const { settings } = await import('./settings');
    const read = settings.getSpace('s', 0);
    expect(read === 3).toBe(true);
  });
});
