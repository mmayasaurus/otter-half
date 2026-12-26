// @vitest-environment happy-dom
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', async () => (await import('./testing/fake')).sdk);
vi.mock('@/core/registry', () => ({ getFeature: () => undefined, useFeature: () => ({}), useFeatures: () => ({ features: [], loading: false }) }));

import { useUs } from '@/kits/us-common-kit';
import { COLL } from './constants';
import { openDreams, liveDreams } from './logic/dreams';
import type { Preview } from './logic/gift';
import { addIdea, getIdea, markWish } from './private/store';
import * as store from './store';
import { A, B, fake } from './testing/fake';
import type { Dream, Wish } from './types';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
beforeAll(async () => {
  const Prime = () => (useUs(), null);
  // The kit's plain functions work once one of its hooks has been used; its own housekeeping must not run in here.
  const root = createRoot(document.createElement('div'));
  await act(async () => root.render(createElement(Prime)));
  await act(async () => root.unmount());
});
beforeEach(() => {
  fake.reset();
  localStorage.clear();
});
const settle = () => new Promise((r) => setTimeout(r, 20));
const dreamDoc = (id: string) => fake.all(COLL.dreams).find((d) => d.id === id)?.data as unknown as Dream;
const wishDoc = (id: string) => fake.all(COLL.wishes).find((d) => d.id === id)?.data as unknown as Wish;
const keepsakes = () => fake.all('us-common-kit.keepsakes').map((d) => d.data as Record<string, unknown>).filter((d) => d.deletedAt === undefined);
const inbox = (to: string) => fake.all('core.inbox').map((d) => d.data as Record<string, unknown>).filter((d) => d.to === to);
const touched = (from: number) => [...new Set(fake.log.slice(from).map((l) => l.op.coll))];
const TODAY = '2026-12-25';
const preview = (over: Partial<Preview> = {}): Preview => ({ title: 'Socks', day: TODAY, thought: 'You were cold', occasion: null, photo: null, ...over });

describe('dreams', () => {
  it('puts a paste on top in its own order, commas and all', () => {
    store.addDreams(A.id, [{ title: 'First', cat: 'home' }]);
    store.addDreams(A.id, store.titlesFrom('- Paris, but in winter\n- A boat').map((title) => ({ title, cat: 'places' as const })));
    expect(openDreams(store.dreamRows()).map((r) => r.data.title)).toEqual(['Paris, but in winter', 'A boat', 'First']);
    expect(store.titlesFrom(Array.from({ length: 30 }, (_, i) => `d${i}`).join('\n'))).toHaveLength(20);
  });
  it('moves among the open ones', () => {
    const [a, b, c] = store.addDreams(A.id, ['a', 'b', 'c'].map((title) => ({ title, cat: 'food' as const })));
    store.moveDream(openDreams(store.dreamRows()), a, 2);
    expect(liveDreams(store.dreamRows()).map((r) => r.id)).toEqual([b, c, a]);
  });
  it('one stamp tells the partner; the second makes the keepsake ours and says nothing', async () => {
    const [id] = store.addDreams(A.id, [{ title: 'Meteors', cat: 'adventures' }]);
    await store.stampDream(A.id, B.id, A.name, id, { day: TODAY, line: ' So  cold ' });
    expect(keepsakes()).toMatchObject([{ by: A.id, sides: { [A.id]: 'So cold' } }]);
    expect(inbox(B.id)).toMatchObject([{ title: 'Robin says you two did it', body: 'Meteors. Were you there too?' }]);
    fake.hold(B);
    expect(await store.stampDream(B.id, A.id, B.name, id, { day: TODAY, line: 'Worth it' })).toEqual({ first: true, pair: true });
    expect(keepsakes()).toMatchObject([{ by: 'both', sides: { [A.id]: 'So cold', [B.id]: 'Worth it' } }]);
    expect(inbox(A.id)).toHaveLength(0);
  });
  it('does not tell anyone about something from long ago', async () => {
    const [id] = store.addDreams(A.id, [{ title: 'Meteors', cat: 'adventures' }]);
    await store.stampDream(A.id, B.id, A.name, id, { day: '2026-11-24', line: '' });
    expect(inbox(B.id)).toHaveLength(0);
  });
  it('clears my line in the keepsake too, and lets go of a replaced photo', async () => {
    const [id] = store.addDreams(A.id, [{ title: 'Meteors', cat: 'adventures' }]);
    const p1 = await store.uploadPhoto(new File([], 'a'));
    const p2 = await store.uploadPhoto(new File([], 'b'));
    await store.stampDream(A.id, B.id, A.name, id, { day: TODAY, line: 'Hm', photo: p1 });
    await store.stampDream(A.id, B.id, A.name, id, { day: TODAY, line: '', photo: p2 });
    expect(keepsakes()[0]).toMatchObject({ photos: [p2] });
    expect(keepsakes()[0].sides ?? {}).toEqual({});
    expect([...fake.blobs]).toEqual([p2]);
  });
  it('taken back by one, stays as the other’s; taken back by both, it is open again', async () => {
    const [id] = store.addDreams(A.id, [{ title: 'Meteors', cat: 'adventures' }]);
    await store.stampDream(A.id, B.id, A.name, id, { day: TODAY, line: 'mine' });
    fake.hold(B);
    await store.stampDream(B.id, A.id, B.name, id, { day: TODAY, line: 'theirs' });
    await store.unstampDream(B.id, id);
    expect(keepsakes()).toMatchObject([{ by: A.id, sides: { [A.id]: 'mine' } }]);
    expect(Object.keys(keepsakes()[0].sides as object)).toEqual([A.id]);
    fake.hold(A);
    await store.unstampDream(A.id, id);
    expect(dreamDoc(id).done).toBeUndefined();
    expect(keepsakes()).toEqual([]);
  });
  it('removes and restores a done dream with its keepsake, and never revives one that was thrown out', async () => {
    const [id] = store.addDreams(A.id, [{ title: 'Meteors', cat: 'adventures' }]);
    await store.stampDream(A.id, B.id, A.name, id, { day: TODAY, line: '' });
    await store.removeDream(A.id, id);
    expect(keepsakes()).toEqual([]);
    await store.restoreDream(id);
    expect(keepsakes()).toHaveLength(1);
    const { unkeep } = await import('@/kits/us-common-kit');
    await unkeep({ module: 'us-wishes', kind: 'dream', id, title: '' });
    await store.settleDream(store.dreamRows()[0], undefined);
    await store.stampDream(A.id, B.id, A.name, id, { day: TODAY, line: 'later' });
    expect(keepsakes()).toEqual([]);
  });
});

describe('wishes', () => {
  it('holds hints at three and swaps on request', () => {
    const ids = store.addWishes(A.id, ['a', 'b', 'c', 'd'].map((title) => ({ title })));
    expect(ids.slice(0, 3).map((id) => store.setHint(A.id, id, true))).toEqual([true, true, true]);
    expect(store.setHint(A.id, ids[3], true)).toBe(false);
    expect(wishDoc(ids[3]).hintAt).toBeUndefined();
    expect(store.setHint(A.id, ids[3], true, ids[0])).toBe(true);
    expect(ids.filter((id) => wishDoc(id).hintAt !== undefined)).toEqual(ids.slice(1));
  });
  it('comes back without its hint when three others took over', async () => {
    const ids = store.addWishes(A.id, ['a', 'b', 'c', 'd'].map((title) => ({ title })));
    store.setHint(A.id, ids[0], true);
    await store.removeWish(A.id, ids[0]);
    ids.slice(1).forEach((id) => store.setHint(A.id, id, true));
    await store.restoreWish(A.id, ids[0]);
    expect(wishDoc(ids[0])).not.toHaveProperty('hintAt');
    expect(wishDoc(ids[0])).not.toHaveProperty('deletedAt');
  });
  it('every owner action writes to the wishlist and nowhere else, marked or not', async () => {
    fake.hold(B);
    const [id] = store.addWishes(B.id, [{ title: 'Socks' }]);
    await settle();
    fake.hold(A);
    await markWish(A.id, B.id, { id, data: { by: B.id, title: 'Socks' } });
    fake.hold(B);
    const from = fake.log.length;
    await store.editWish(B.id, id, { title: 'Good socks', note: 'wool', band: 'treat', where: 'market' });
    store.setHint(B.id, id, true);
    await store.gotItMyself(B.id, id);
    await store.wantAgain(B.id, id);
    await store.removeWish(B.id, id);
    await store.restoreWish(B.id, id);
    await store.removeWish(B.id, id);
    fake.pass(100 * 86_400_000);
    await store.purgeShared();
    expect(touched(from)).toEqual([COLL.wishes]);
    expect(fake.refused).toEqual([]);
    expect(wishDoc(id)).toBeUndefined();
  });
  it('is not mine to edit when it is theirs', async () => {
    const [id] = store.addWishes(A.id, [{ title: 'Socks' }]);
    fake.hold(B);
    await store.gotItMyself(B.id, id);
    await store.editWish(B.id, id, { title: 'x' });
    expect(wishDoc(id).title).toBe('Socks');
    expect(wishDoc(id).got).toBeUndefined();
  });
});

describe('showing a gift', () => {
  const give = async (over: Partial<Preview> = {}) => {
    fake.hold(B);
    const [wishId] = store.addWishes(B.id, [{ title: 'Socks' }]);
    store.setHint(B.id, wishId, true);
    await settle();
    fake.hold(A);
    await markWish(A.id, B.id, { id: wishId, data: { by: B.id, title: 'Socks' } });
    const id = await addIdea(A.id, { title: 'Socks', wishId, notes: 'the shop on the corner', budget: { minor: 4200, cur: 'EUR' }, thought: 'draft' });
    await store.showGift(A.id, A.name, id, preview(over));
    return { id, wishId };
  };
  it('writes the card and nothing of the idea, grants the wish, and tells them once', async () => {
    const { id, wishId } = await give();
    await store.showGift(A.id, A.name, id, preview());
    fake.hold(B);
    const cards = fake.db.list(COLL.gifts);
    expect(cards.map((d) => d.data)).toEqual([{ v: 1, by: A.id, day: TODAY, title: 'Socks', thought: 'You were cold', shownAt: expect.any(Number) }]);
    expect(wishDoc(wishId)).toMatchObject({ got: { how: 'gift', giftId: id } });
    expect(wishDoc(wishId)).not.toHaveProperty('hintAt');
    expect(inbox(B.id)).toHaveLength(1);
    expect(keepsakes()).toMatchObject([{ kind: 'gift', body: 'You were cold', by: A.id }]);
    const seen = JSON.stringify(fake.all('').filter((d) => !d.private));
    for (const secret of ['corner', '4200', 'draft']) expect(seen).not.toContain(secret);
    expect(fake.all('us-wishes.onit')).toHaveLength(0);
  });
  it('is taken back whole: card, keepsake, notice, photo', async () => {
    const photo = await store.uploadPhoto(new File([], 'a'));
    const { id, wishId } = await give({ photo });
    await store.takeBackGift(A.id, id);
    expect(keepsakes()).toEqual([]);
    expect(inbox(B.id)).toEqual([]);
    expect([...fake.blobs]).toEqual([]);
    expect(getIdea(id)).toMatchObject({ status: 'given' });
    expect(getIdea(id)?.shownAt).toBeUndefined();
    expect(wishDoc(wishId).got).toBeDefined();
    await store.restoreGift(A.id, id);
    expect(getIdea(id)?.shownAt).toBeDefined();
    expect(keepsakes()).toMatchObject([{ photos: [] }]);
  });
  it('edits without a second notice, and only for the giver', async () => {
    const { id } = await give();
    await store.editGift(A.id, id, preview({ title: 'Better socks', thought: '' }));
    expect(keepsakes()).toMatchObject([{ title: 'Better socks' }]);
    expect(inbox(B.id)).toHaveLength(1);
    fake.hold(B);
    await store.editGift(B.id, id, preview({ title: 'Nope' }));
    await store.takeBackGift(B.id, id);
    expect(fake.all(COLL.gifts)[0].data).toMatchObject({ title: 'Better socks' });
  });
});
