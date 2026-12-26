// @vitest-environment happy-dom
// The stores against an in-memory SDK shared by both people (spec section 10, items 6–15 and 18).
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', async () => (await import('./testing/fake')).sdk);
vi.mock('@/core/services', async () => (await import('./testing/fake')).services);
vi.mock('@/core/notify', async () => (await import('./testing/fake')).notifyKit);
vi.mock('@/core/registry', async () => ({
  getFeature: (id: string) => (id === 'us-lists' ? { id, status: 'ready', icon: '📝' } : id === 'us-picks' ? { id, status: 'hidden' } : undefined),
  useFeature: () => ({ feature: undefined, loading: false }),
}));

import { A, B, NOON, fake, sdk, services } from './testing/fake';
import { hook, settle, unmount } from './testing/dom';
import { usePeople } from './ctx';
import { canHandoff, handoff, useHandoff } from './handoff';
import { isKept, keep, setMySide, unkeep, useKeepsakes } from './keepsakes';
import { hasMoment, moment } from './moments';
import { patchProfile, useUsNumbers } from './profile';
import { react, useReactions } from './reactions';
import { removeKeyDate, restoreKeyDate, saveKeyDate, useKeyDates } from './dates';
import { clearSky, setSky, useSky } from './sky';
import { giveThanks, openThanks, setStampCurrent, takeBackStamp, useThanks } from './thanks';
import { editComment, postComment, removeComment, setPartnerThread, useThread } from './threads';
import { sendWave, useIncomingWaves, useWavesLeftToday } from './waves';
import { useUs } from './useUs';
import type { UsRef } from './types';

const PICNIC: UsRef = { module: 'us-lists', kind: 'list', id: 'l1', title: 'Picnic', emoji: '🧺' };
const HOUR = 3_600_000;

const as = async <T,>(who: 'A' | 'B', run: () => T | Promise<T>): Promise<T> => {
  let out!: T;
  await act(async () => {
    fake.signIn(who);
    out = await run();
  });
  return out;
};

beforeEach(async () => {
  localStorage.clear();
  fake.reset();
  setPartnerThread(null);
  await hook(usePeople); // primes the plain functions
});
afterEach(unmount);

describe('keepsakes', () => {
  it('one keepsake per source with both sides, whoever keeps it first', async () => {
    const input = { kind: 'date', day: '2026-12-25', title: 'Picnic', by: 'both', source: PICNIC } as const;
    const a = await as('A', () => keep({ ...input, sides: { [A.id]: 'gulls' } }));
    const b = await as('B', () => keep({ ...input, sides: { [B.id]: 'plums' } }));
    expect(a).toEqual(b);
    expect(fake.ids('us-common-kit.keepsakes')).toHaveLength(1);
    const list = await hook(() => useKeepsakes());
    expect(list.now[0].sides).toEqual({ [A.id]: 'gulls', [B.id]: 'plums' });
    await as('A', () => setMySide(PICNIC, null));
    expect(list.now[0].sides).toEqual({ [B.id]: 'plums' });
  });
  it('a removed keepsake is not brought back by an automatic keep, but is by a person', async () => {
    const input = { kind: 'milestone', day: '2026-12-25', title: 'x', by: 'both', source: PICNIC } as const;
    await as('A', () => keep(input));
    await as('A', () => unkeep(PICNIC));
    expect(isKept(PICNIC)).toBe(false);
    await as('A', () => keep(input, { auto: true }));
    expect(isKept(PICNIC)).toBe(false);
    await as('A', () => keep(input));
    expect(isKept(PICNIC)).toBe(true);
  });
  it('refuses heavy material without writing', async () => {
    expect(await as('A', () => keep({ kind: 'answer', depth: 3, day: '2026-12-25', title: 'x', by: 'both', source: PICNIC }))).toEqual({ ok: false, reason: 'heavy' });
    expect(fake.collections()).toEqual([]);
  });
});

describe('threads and reactions', () => {
  it('posts for both, announces once per thread, and withholds what the partner is already reading', async () => {
    const id = await as('A', () => postComment(PICNIC, { text: 'bring the blanket' }));
    const thread = await hook(() => useThread(PICNIC));
    expect(thread.now).toMatchObject([{ id, by: A.id, text: 'bring the blanket' }]);
    expect(services.notify.partner).toHaveBeenCalledTimes(1);
    expect(services.notify.partner).toHaveBeenCalledWith({
      feature: 'us-lists', kind: 'info', title: 'Robin wrote on Picnic', link: '/f/us-lists/list/l1', key: expect.stringMatching(/^us-thread:/),
    });
    const key = thread.now[0].key;
    setPartnerThread(key);
    await as('A', () => postComment(PICNIC, { sticker: 'clam-yes' }));
    expect(services.notify.partner).toHaveBeenCalledTimes(1);
  });
  it('lets only the author edit (for 15 minutes) or remove', async () => {
    const id = await as('A', () => postComment(PICNIC, { text: 'one' }));
    const thread = await hook(() => useThread(PICNIC));
    await as('B', () => editComment(id, 'hacked'));
    await as('B', () => removeComment(id));
    await as('A', () => editComment(id, 'two'));
    expect(thread.now[0]).toMatchObject({ text: 'two', editedAt: NOON });
    await act(async () => fake.pass(15 * 60_000));
    await as('A', () => editComment(id, 'three'));
    expect(thread.now[0].text).toBe('two');
    await as('A', () => removeComment(id));
    await as('A', () => removeComment('nothing-here'));
    expect(thread.now).toEqual([]);
  });
  it('withdraws the notice with my last comment, not before', async () => {
    const first = await as('A', () => postComment(PICNIC, { text: 'one' }));
    const second = await as('A', () => postComment(PICNIC, { text: 'two' }));
    await as('B', () => postComment(PICNIC, { text: 'theirs' }));
    await as('A', () => removeComment(first));
    expect(fake.inbox('B')).toEqual(['Robin wrote on Picnic']);
    await as('A', () => removeComment(second));
    expect(fake.inbox('B')).toEqual([]);
  });
  it('one reaction each: another replaces it, the same again clears it', async () => {
    const seen = await hook(() => useReactions(PICNIC));
    await as('B', () => react(PICNIC, '🦦'));
    await as('A', () => react(PICNIC, '🔥'));
    expect(seen.now).toEqual({ mine: '🔥', theirs: '🦦' });
    await as('A', () => react(PICNIC, '👏'));
    expect(seen.now.mine).toBe('👏');
    await as('A', () => react(PICNIC, '👏'));
    expect(seen.now).toEqual({ theirs: '🦦' });
    await as('B', () => react(PICNIC, null));
    expect(fake.ids('us-common-kit.reactions')).toEqual([]);
    expect(services.notify.partner).not.toHaveBeenCalled();
    expect(services.rewards.grant).not.toHaveBeenCalled();
  });
});

describe('thanks', () => {
  it('stamps once, however often it is tapped, and can take it back', async () => {
    const give = () => giveThanks({ kind: 'stamp', to: B.id, about: PICNIC });
    const id = await as('A', give);
    expect(await as('A', give)).toBe(id);
    expect(fake.ids('us-common-kit.thanks')).toEqual([id]);
    expect(services.notify.partner).toHaveBeenCalledTimes(1);
    expect(services.notify.partner).toHaveBeenCalledWith(expect.objectContaining({ kind: 'gift', title: 'Robin saw that: Picnic' }));
    await as('A', () => setStampCurrent(PICNIC, 'carried'));
    const seen = await hook(() => useThanks({ about: PICNIC }));
    expect(seen.now[0].current).toBe('carried');
    await as('A', () => takeBackStamp(PICNIC));
    expect(seen.now).toEqual([]);
  });
  it('holds a note for jar day: sealed for the reader, open for the giver, openable on the day', async () => {
    // 25 December 2026 is a Friday and jar day is Sunday.
    const id = await as('A', () => giveThanks({ kind: 'note', to: B.id, text: 'for the soup', holdForJarDay: true }));
    const seen = await hook(() => useThanks());
    expect(seen.now[0]).toMatchObject({ sealed: false, text: 'for the soup', openDay: '2026-12-27' });
    await as('B', () => openThanks(id));
    expect(seen.now[0].sealed).toBe(true);
    expect(seen.now[0].text).toBeUndefined();
    await act(async () => fake.pass(2 * 24 * HOUR));
    await as('B', () => openThanks(id));
    expect(seen.now[0]).toMatchObject({ sealed: false, text: 'for the soup', openedAt: NOON + 2 * 24 * HOUR });
    const call = (services.notify.partner.mock.calls as unknown as [{ title: string; key: string }][])[0][0];
    expect(call).toMatchObject({ title: 'Robin dropped sea glass in the jar', key: 'us-thanks:2026-12-25' });
  });
});

describe('sky', () => {
  it('shows until it expires, replaces itself and never piles up', async () => {
    const seen = await hook(() => useSky(A.id));
    await as('A', () => setSky({ kind: 'foggy', help: 'space' }));
    await as('A', () => setSky({ kind: 'sunny' }));
    expect(fake.ids('us-common-kit.sky')).toHaveLength(1);
    expect(seen.now).toMatchObject({ kind: 'sunny' });
    expect(seen.now?.help).toBeUndefined();
    await act(async () => fake.pass(8 * HOUR));
    expect(seen.now).toBeNull();
    expect(services.notify.partner).not.toHaveBeenCalled();
    await as('A', () => setSky({ kind: 'stormy' }, { tell: true }));
    expect(JSON.stringify(services.notify.partner.mock.calls)).not.toMatch(/storm/i);
    await as('A', clearSky);
    expect(fake.ids('us-common-kit.sky')).toEqual([]);
  });
});

describe('waves', () => {
  const awake = () => patchProfile({ places: { [B.id]: { tz: 'UTC' } } });

  it('three a day across every subject, then nothing; the same subject rests an hour', async () => {
    await as('A', awake);
    const left = await hook(useWavesLeftToday);
    expect(await as('A', () => sendWave('wave', PICNIC))).toBe('sent');
    expect(await as('A', () => sendWave('wave', PICNIC))).toBe('too-soon');
    expect(left.now).toBe(2);
    // Two at once must not land in the same slot.
    expect(await as('A', () => Promise.all([sendWave('splash'), sendWave('paw-tap')]))).toEqual(['sent', 'sent']);
    expect(await as('A', () => sendWave('wave'))).toBe('cap-reached');
    expect(left.now).toBe(0);
    expect(fake.ids('us-common-kit.waves')).toHaveLength(3);
    await as('B', () => undefined);
    expect(left.now).toBe(3);
  });
  it('lands for the partner until seen, on every phone of theirs', async () => {
    await as('A', awake);
    await as('A', () => sendWave('splash'));
    const seen = await hook(useIncomingWaves);
    expect(seen.now.waves).toEqual([]);
    await as('B', () => undefined);
    expect(seen.now.waves).toMatchObject([{ preset: 'splash', quiet: false }]);
    await act(async () => seen.now.markSeen());
    expect(seen.now.waves).toEqual([]);
    localStorage.clear(); // another phone of B's: only the synced pointer is there
    expect((await hook(useIncomingWaves)).now.waves).toEqual([]);
  });
  it('waits out their quiet hours, then arrives without a card', async () => {
    await as('A', () => patchProfile({ places: { [B.id]: { tz: 'UTC' } } }));
    await act(async () => fake.setClock(Date.UTC(2026, 11, 25, 23, 10)));
    expect(await as('A', () => sendWave('wave'))).toBe('held-for-quiet-hours');
    const seen = await hook(useIncomingWaves);
    await as('B', () => undefined);
    expect(seen.now.waves).toEqual([]);
    await act(async () => fake.setClock(Date.UTC(2026, 11, 26, 8)));
    expect(seen.now.waves).toMatchObject([{ quiet: true }]);
  });
});

describe('moments', () => {
  it('a pair moment from both phones is one mark, and the same grant key', async () => {
    const numbers = await hook(useUsNumbers);
    for (const who of ['A', 'B'] as const) await as(who, () => moment('question.pair', { key: '2026-12-25' }));
    expect(fake.ids('us-common-kit.marks')).toHaveLength(1);
    expect(numbers.now.questionsTogether).toBe(1);
    expect(hasMoment('question.pair', '2026-12-25')).toBe(true);
    expect(hasMoment('question.together', '2026-12-25')).toBe(true);
    const keys = (services.rewards.grant.mock.calls as unknown as [{ key: string; pearls?: number }][]).filter(([g]) => g.pearls).map(([g]) => g.key);
    expect(new Set(keys).size).toBe(1);
  });
  it('pays the first three ripples of a day and counts all five', async () => {
    const numbers = await hook(useUsNumbers);
    await as('A', () => {
      for (let i = 0; i < 5; i++) moment('ripple.sent');
    });
    expect(services.rewards.grant).toHaveBeenCalledTimes(3);
    expect(numbers.now.ripplesSent).toBe(5);
  });
  it('an unknown kind changes nothing and does not throw', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await as('A', () => moment('nope' as never));
    expect(fake.collections()).toEqual([]);
    warn.mockRestore();
  });
});

describe('handoffs', () => {
  it('knows who can receive', () => {
    expect(canHandoff('us-lists', 'add-items')).toBe(true);
    expect(canHandoff('us-lists', 'new-event')).toBe(false);
    expect(canHandoff('us-picks', 'new-pick')).toBe(false);
    expect(canHandoff('us-jar')).toBe(false);
  });
  it('the draft is mine alone, survives a reload, and ends with done() or after ten minutes', async () => {
    const send = () => handoff({ to: 'us-lists', action: 'add-items', draft: { items: ['Plums'] } });
    await as('A', send);
    expect(location.pathname).toBe('/f/us-lists/add');
    let seen = await hook(() => useHandoff('add-items'));
    seen = await hook(() => useHandoff('add-items'));
    expect(seen.now?.draft.items).toEqual(['Plums']);
    await as('B', () => undefined);
    expect(seen.now).toBeNull();
    await as('A', () => undefined);
    await act(async () => seen.now?.done());
    expect(seen.now).toBeNull();
    await as('A', send);
    await act(async () => fake.pass(10 * 60_000));
    expect(seen.now).toBeNull();
  });
});

describe('key dates', () => {
  it('creates, patches, removes and restores', async () => {
    const seen = await hook(() => useKeyDates());
    const id = await as('A', () => saveKeyDate({ kind: 'visit', title: 'Lisbon', day: '2027-01-10', yearly: false, who: 'both', emoji: '✈️' }));
    await as('B', () => saveKeyDate({ id, kind: 'visit', title: 'Lisbon again', day: '2027-01-11', yearly: false, who: 'both' }));
    expect(seen.now).toMatchObject([{ id, title: 'Lisbon again', day: '2027-01-11', emoji: '✈️' }]);
    await as('A', () => removeKeyDate(id));
    expect(seen.now).toEqual([]);
    await as('A', () => restoreKeyDate(id));
    expect(seen.now).toHaveLength(1);
    expect(await as('A', () => saveKeyDate({ kind: 'visit', title: 'x', day: '2027-02-30', yearly: false, who: 'both' }))).toBe('');
  });
});

describe('useUs housekeeping', () => {
  it('seeds my place, keeps milestones once for both, and sweeps what has run out', async () => {
    await as('A', () => patchProfile({ togetherSince: '2026-09-16' })); // 100 days on 25 December
    await as('A', () => setSky({ kind: 'sunny' }, { hours: 1 }));
    await act(async () => fake.pass(2 * HOUR));
    await hook(useUs);
    await settle(20);
    const profile = fake.data('us-common-kit.profile', 'main') as { places: Record<string, { tz: string }>; currency: string };
    expect(profile.places[A.id].tz).toBeTruthy();
    expect(profile.currency).toBeTruthy();
    expect(fake.ids('us-common-kit.sky')).toEqual([]);
    // The line in the feed opens the Almanac, where milestones have a screen.
    expect(services.activity.post).toHaveBeenCalledWith(expect.objectContaining({ feature: 'us-almanac', link: expect.stringMatching(/^\/f\/us-almanac\/milestone\//) }));
    const keepsakes = fake.ids('us-common-kit.keepsakes');
    expect(keepsakes.length).toBeGreaterThan(0);
    const marks = fake.ids('us-common-kit.marks');
    await as('B', () => undefined);
    await settle(20);
    expect(fake.ids('us-common-kit.keepsakes')).toEqual(keepsakes);
    expect(fake.ids('us-common-kit.marks')).toEqual(marks);
  });
  it('notices a together-since date set while a run is still sweeping', async () => {
    await as('A', () => setSky({ kind: 'sunny' }, { hours: 1 }));
    await act(async () => fake.pass(50 * HOUR)); // a later day than the test above, so there is a sweep to do
    const slow = vi.spyOn(sdk.db, 'del').mockImplementation(() => new Promise((done) => setTimeout(done, 60)));
    await hook(useUs);
    expect(slow).toHaveBeenCalled();
    await as('A', () => patchProfile({ togetherSince: '2026-09-15' }));
    await settle(200);
    slow.mockRestore();
    expect(fake.ids('us-common-kit.keepsakes')).toContain('k.us-common-kit.milestone.days-100');
  });
  it('mirrors my own quiet hours, so a sender hears the truth, and never the defaults on the way', async () => {
    await as('B', () => patchProfile({ places: { [B.id]: { tz: 'UTC', quiet: { from: '11:00', to: '13:00' } } } }));
    vi.useFakeTimers();
    try {
      await act(async () => {
        void hook(useUs);
        await vi.advanceTimersByTimeAsync(500);
      });
      const mine = () => (fake.data('us-common-kit.profile', 'main') as { places: Record<string, { quiet?: object }> }).places[B.id].quiet;
      expect(mine()).toEqual({ from: '11:00', to: '13:00' }); // settings not read yet: they say 21:30
      await act(async () => fake.quietHours({ on: false, start: '21:30', end: '08:00' }));
      await act(async () => void (await vi.advanceTimersByTimeAsync(3100)));
      expect(mine()).toEqual({ from: '00:00', to: '00:00' });
    } finally {
      vi.useRealTimers();
    }
    await act(async () => fake.setClock(Date.UTC(2026, 11, 25, 23, 10)));
    expect(await as('A', () => sendWave('wave'))).toBe('sent');
  });
  it('writes nothing while the phone has not caught up', async () => {
    fake.connection({ online: false });
    await hook(useUs);
    await settle(20);
    expect(fake.collections()).toEqual([]);
  });
});

describe('on my own', () => {
  it('nothing that needs a partner throws or writes', async () => {
    await act(async () => fake.solo());
    expect(await sendWave('wave')).toBe('no-partner');
    expect(await giveThanks({ kind: 'note', to: '', text: 'hi' })).toBe('');
    expect(fake.collections()).toEqual([]);
    expect(await postComment(PICNIC, { text: 'for later' })).not.toBe('');
    expect(services.notify.partner).not.toHaveBeenCalled();
  });
});

it('writes only to its own collections', async () => {
  await as('A', () => postComment(PICNIC, { text: 'x' }));
  await as('A', () => react(PICNIC, '🔥'));
  await as('A', () => giveThanks({ kind: 'stamp', to: B.id, about: PICNIC }));
  await as('A', () => moment('date.done', { key: 'p1' }));
  expect(fake.collections().every((c) => c.startsWith('us-common-kit.'))).toBe(true);
});
