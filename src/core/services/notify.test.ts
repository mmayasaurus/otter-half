import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', async () => (await import('./testkit')).sdk);

import { NUDGE_INTERVAL_MS, READ_TTL_MS } from './inbox.logic';
import type { InboxData } from './inbox.logic';
import { notify } from './notify';
import { fake } from './testkit';

const inbox = () => fake.all<InboxData>('core.inbox');
const inboxOf = (memberId: string) => inbox().filter((d) => d.data.to === memberId);

beforeEach(() => fake.reset());

describe('notify.partner / notify.me', () => {
  it('puts a complete, push-ready item in the partner\'s inbox', async () => {
    const id = await notify.partner({ feature: 'table-chess', title: 'Your move', body: 'Robin moved a knight', link: '/f/table-chess/m/7', kind: 'turn' });
    expect(id).toBeTruthy();
    expect(inbox()).toHaveLength(1);
    expect(inbox()[0].data).toEqual({
      v: 1,
      to: fake.B.id,
      from: fake.A.id,
      feature: 'table-chess',
      kind: 'turn',
      title: 'Your move',
      body: 'Robin moved a knight',
      link: '/f/table-chess/m/7',
      key: null,
      at: fake.now(),
      readAt: null,
    });
  });

  it('defaults kind to info and the link to the feature', async () => {
    await notify.partner({ feature: 'us-notes', title: 'A note for you' });
    expect(inbox()[0].data).toMatchObject({ kind: 'info', link: '/f/us-notes', body: null });
  });

  it('does nothing while there is no partner yet', async () => {
    fake.signIn('solo');
    expect(await notify.partner({ feature: 'us-notes', title: 'Hello?' })).toBeNull();
    expect(inbox()).toEqual([]);
  });

  it('can leave a note for myself', async () => {
    await notify.me({ feature: 'pet-cove', title: 'Your expedition is back' });
    expect(inboxOf(fake.A.id)).toHaveLength(1);
    expect(inboxOf(fake.B.id)).toHaveLength(0);
  });

  it('insists on a feature and a title', async () => {
    await expect(notify.partner({ feature: 'us-notes', title: '   ' })).rejects.toThrow();
    await expect(notify.partner({ feature: '', title: 'x' })).rejects.toThrow();
  });

  it('bounds runaway text', async () => {
    await notify.partner({ feature: 'us-notes', title: 't'.repeat(500), body: 'b'.repeat(2000) });
    expect(inbox()[0].data.title.length).toBe(120);
    expect(inbox()[0].data.body?.length).toBe(280);
  });
});

describe('collapse keys', () => {
  it('replaces the older item with the same key', async () => {
    await notify.partner({ feature: 'table-chess', title: 'Your move (1)', kind: 'turn', key: 'table-chess:m7' });
    fake.advance(5000);
    await notify.partner({ feature: 'table-chess', title: 'Your move (2)', kind: 'turn', key: 'table-chess:m7' });
    expect(inbox()).toHaveLength(1);
    expect(inbox()[0].data).toMatchObject({ title: 'Your move (2)', at: fake.now(), readAt: null, key: 'table-chess:m7' });
  });

  it('makes a replaced item unread again', async () => {
    const id = await notify.partner({ feature: 'table-chess', title: 'Your move', key: 'm7' });
    fake.signIn('B');
    await notify.markRead(id as string);
    expect(inbox()[0].data.readAt).toBe(fake.now());
    fake.signIn('A');
    await notify.partner({ feature: 'table-chess', title: 'Your move again', key: 'm7' });
    expect(inbox()).toHaveLength(1);
    expect(inbox()[0].data.readAt).toBeNull();
  });

  it('keeps different keys and different recipients apart', async () => {
    await notify.partner({ feature: 'table-chess', title: 'a', key: 'm7' });
    await notify.partner({ feature: 'table-chess', title: 'b', key: 'm8' });
    await notify.me({ feature: 'table-chess', title: 'c', key: 'm7' });
    await notify.partner({ feature: 'table-chess', title: 'd' });
    await notify.partner({ feature: 'table-chess', title: 'e' });
    expect(inbox()).toHaveLength(5);
  });

  it('clear(key) removes the item, whoever calls it', async () => {
    await notify.partner({ feature: 'table-chess', title: 'Your move', kind: 'turn', key: 'table-chess:m7' });
    await notify.partner({ feature: 'table-chess', title: 'Other game', kind: 'turn', key: 'table-chess:m8' });
    fake.signIn('B'); // the partner takes the turn on their phone
    await notify.clear('table-chess:m7');
    expect(inbox().map((d) => d.data.title)).toEqual(['Other game']);
    fake.signIn('A'); // the sender can also take one back
    await notify.clear('table-chess:m8');
    expect(inbox()).toEqual([]);
  });

  it('clear(key, { who }) empties one inbox and leaves the other item as it is', async () => {
    await notify.partner({ feature: 'table-gin', title: 'You may still move', kind: 'turn', key: 'table-gin:m1' });
    await notify.me({ feature: 'table-gin', title: 'So may you', kind: 'turn', key: 'table-gin:m1' });
    await notify.clear('table-gin:m1', { who: 'me' });
    expect(inbox().map((d) => d.data.title)).toEqual(['You may still move']);
    await notify.me({ feature: 'table-gin', title: 'So may you', kind: 'turn', key: 'table-gin:m1' });
    await notify.clear('table-gin:m1', { who: 'partner' });
    expect(inbox().map((d) => d.data.title)).toEqual(['So may you']);
  });

  it('clear(key) is quiet when there is nothing to clear', async () => {
    const before = fake.batchCount();
    await notify.clear('nothing-here');
    await notify.clear('');
    expect(fake.batchCount()).toBe(before);
  });
});

describe('nudges', () => {
  const nudge = { feature: 'us-daily', title: 'Robin is waiting for your answer', kind: 'nudge' as const, key: 'us-daily:2026-12-25' };

  it('sends at most one per hour per key', async () => {
    expect(notify.canNudge(nudge.key)).toBe(true);
    expect(await notify.partner(nudge)).toBeTruthy();
    expect(notify.canNudge(nudge.key)).toBe(false);
    expect(notify.nextNudgeAt(nudge.key)).toBe(fake.now() + NUDGE_INTERVAL_MS);
    fake.advance(NUDGE_INTERVAL_MS - 1);
    expect(await notify.partner(nudge)).toBeNull();
    expect(inbox()).toHaveLength(1);
    fake.advance(1);
    expect(notify.canNudge(nudge.key)).toBe(true);
    expect(await notify.partner(nudge)).toBeTruthy();
    expect(inbox()).toHaveLength(1); // collapsed onto the first
  });

  it('throttles each key and each sender on their own', async () => {
    await notify.partner(nudge);
    expect(await notify.partner({ ...nudge, key: 'us-daily:other' })).toBeTruthy();
    fake.signIn('B');
    expect(notify.canNudge(nudge.key)).toBe(true);
    expect(await notify.partner(nudge)).toBeTruthy();
  });

  it('still throttles after the partner has cleared the item', async () => {
    await notify.partner(nudge);
    fake.signIn('B');
    await notify.clear(nudge.key);
    fake.signIn('A');
    expect(await notify.partner(nudge)).toBeNull();
  });

  it('throttles keyless nudges per feature', async () => {
    expect(await notify.partner({ feature: 'us-daily', title: 'psst', kind: 'nudge' })).toBeTruthy();
    expect(await notify.partner({ feature: 'us-daily', title: 'psst', kind: 'nudge' })).toBeNull();
    expect(await notify.partner({ feature: 'us-lists', title: 'psst', kind: 'nudge' })).toBeTruthy();
  });

  it('does not throttle other kinds', async () => {
    await notify.partner({ ...nudge, kind: 'turn' });
    expect(await notify.partner({ ...nudge, kind: 'turn' })).toBeTruthy();
    expect(notify.canNudge(nudge.key)).toBe(true);
  });

  it('tidies its own old throttle marks', async () => {
    await notify.partner(nudge);
    fake.advance(25 * NUDGE_INTERVAL_MS);
    await notify.partner({ ...nudge, key: 'us-daily:next-day' });
    expect(fake.all('core.nudges')).toHaveLength(1);
  });
});

describe('reading and expiry', () => {
  it('marks one item or everything read', async () => {
    const one = await notify.partner({ feature: 'table-chess', title: 'a' });
    await notify.partner({ feature: 'table-chess', title: 'b' });
    await notify.partner({ feature: 'us-notes', title: 'c' });
    await notify.me({ feature: 'us-notes', title: 'mine' });
    fake.signIn('B');
    await notify.markRead(one as string);
    expect(inboxOf(fake.B.id).filter((d) => d.data.readAt === null)).toHaveLength(2);
    await notify.markAllRead('us-notes');
    expect(inboxOf(fake.B.id).filter((d) => d.data.readAt === null).map((d) => d.data.title)).toEqual(['b']);
    await notify.markAllRead();
    expect(inboxOf(fake.B.id).every((d) => d.data.readAt !== null)).toBe(true);
    // My partner's own note to themself is untouched by my marking.
    expect(inboxOf(fake.A.id)[0].data.readAt).toBeNull();
  });

  it('does not rewrite an item that is already read', async () => {
    const id = (await notify.me({ feature: 'us-notes', title: 'a' })) as string;
    await notify.markRead(id);
    const readAt = inbox()[0].data.readAt;
    fake.advance(1000);
    const before = fake.batchCount();
    await notify.markRead(id);
    await notify.markRead('missing');
    expect(fake.batchCount()).toBe(before);
    expect(inbox()[0].data.readAt).toBe(readAt);
  });

  it('sweeps away my long-read items and leaves the rest', async () => {
    const old = (await notify.me({ feature: 'us-notes', title: 'old news' })) as string;
    await notify.markRead(old);
    await notify.me({ feature: 'us-notes', title: 'still unread' });
    await notify.partner({ feature: 'us-notes', title: 'theirs' });
    fake.advance(READ_TTL_MS);
    expect(await notify.sweep()).toBe(1);
    expect(inbox().map((d) => d.data.title).sort()).toEqual(['still unread', 'theirs']);
    expect(await notify.sweep()).toBe(0);
  });

  it('dismisses a single item', async () => {
    const id = (await notify.me({ feature: 'us-notes', title: 'a' })) as string;
    await notify.dismiss(id);
    await notify.dismiss(id);
    expect(inbox()).toEqual([]);
  });
});
