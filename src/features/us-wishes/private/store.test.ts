import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', async () => (await import('../testing/fake')).sdk);
vi.mock('@/core/registry', () => ({ getFeature: () => undefined, useFeature: () => ({}), useFeatures: () => ({ features: [], loading: false }) }));

import { DAY_MS } from '../constants';
import { A, B, fake } from '../testing/fake';
import * as store from './store';

const STASH = 'us-wishes.stash';
const ONIT = 'us-wishes.onit';
const HIDDEN = [STASH, ONIT];
const theirs = { id: 'w1', data: { by: B.id, title: 'Good socks' } };
const doc = (coll: string, id: string) => fake.all(coll).find((d) => d.id === id)?.data as Record<string, unknown> | undefined;

beforeEach(() => fake.reset());
const SOURCES = import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}'], { query: '?raw', import: 'default', eager: true });

describe('the privacy contract', () => {
  it('names the two collections in one source file only', () => {
    const files = Object.entries(SOURCES);
    expect(files.length).toBeGreaterThan(40);
    expect(files.filter(([, code]) => /us-wishes\.(stash|onit)(?!Intro)/.test(code)).map(([f]) => f)).toEqual(['./store.ts']);
  });
  it('imports nothing that both of us can see', () => {
    const code = SOURCES['./store.ts'].replace(/^\s*\/\/.*$/gm, '');
    expect(code).not.toMatch(/us-common-kit|core\/services|core\/nav|console|reveal|blobs|setPresence|useChannel|softDelete|restore\(|patchKeepingPrev/);
  });
  it('says private on every operation that can create a document, through a whole life', async () => {
    await store.markWish(A.id, B.id, theirs);
    const id = await store.addIdea(A.id, { title: 'Socks', wishId: 'w1', notes: 'n' });
    await store.saveIdea(id, { status: 'wrapped' });
    await store.removePrivate(id);
    await store.restorePrivate(id);
    await store.giveQuietly(id, '2026-12-25');
    await store.setShown(id, 5);
    await fake.db.batch(store.givenOps(id, '2026-12-25', 6));
    const ops = fake.log.map((l) => l.op).filter((op) => HIDDEN.includes(op.coll));
    expect(ops.length).toBeGreaterThan(8);
    for (const op of ops) if (op.op !== 'del') expect('opts' in op && op.opts?.private, JSON.stringify(op)).toBe(true);
    expect(fake.log.every((l) => HIDDEN.includes(l.op.coll))).toBe(true);
    fake.hold(B);
    for (const coll of HIDDEN) expect(fake.db.list(coll)).toEqual([]);
  });
  it('writes nothing when the document is gone', async () => {
    expect(await store.saveIdea('nope', { title: 'x' })).toBe('gone');
    expect(await store.giveQuietly('nope', '2026-12-25')).toBe('gone');
    expect(await store.setShown('nope', 1)).toBe('gone');
    await store.removePrivate('nope');
    await store.restorePrivate('nope');
    await store.dropMark('nope');
    expect(store.givenOps('nope', '2026-12-25', 1)).toEqual([]);
    expect(fake.log).toEqual([]);
  });
});

describe('marks', () => {
  it('refuses my own wish, and any wish while I am alone', async () => {
    expect(await store.markWish(B.id, A.id, theirs)).toBe('not-yours');
    expect(await store.markWish(A.id, null, theirs)).toBe('not-yours');
    expect(await store.markWish(A.id, B.id, { id: 'w', data: { by: A.id, title: 'Mine' } })).toBe('not-yours');
    expect(fake.log).toEqual([]);
  });
  it('is one mark per wish, and goes away', async () => {
    await store.markWish(A.id, B.id, theirs);
    await store.markWish(A.id, B.id, { ...theirs, data: { ...theirs.data, title: 'Renamed' } });
    expect(fake.all(ONIT)).toHaveLength(1);
    expect(doc(ONIT, 'w1')).toMatchObject({ title: 'Good socks', by: A.id });
    await store.dropMark('w1');
    expect(fake.all(ONIT)).toHaveLength(0);
  });
  it('follows its plan: made, removed, restored', async () => {
    await store.markWish(A.id, B.id, theirs);
    const id = await store.addIdea(A.id, { title: 'Socks', wishId: 'w1' });
    expect(doc(ONIT, 'w1')?.stashId).toBe(id);
    await store.removePrivate(id);
    expect(doc(ONIT, 'w1')).not.toHaveProperty('stashId');
    expect(doc(STASH, id)).toHaveProperty('deletedAt');
    await store.restorePrivate(id);
    expect(doc(ONIT, 'w1')?.stashId).toBe(id);
    expect(doc(STASH, id)).not.toHaveProperty('deletedAt');
  });
  it('is not brought back by a plan whose mark I cleared', async () => {
    await store.addIdea(A.id, { title: 'Socks', wishId: 'w1' });
    expect(fake.all(ONIT)).toHaveLength(0);
  });
});

describe('ideas', () => {
  it('purges for good after 90 days, and not before', async () => {
    const id = await store.addIdea(A.id, { title: 'Old' });
    const keepIt = await store.addIdea(A.id, { title: 'Kept' });
    await store.removePrivate(id);
    fake.pass(89 * DAY_MS);
    await store.purgePrivate();
    expect(fake.all(STASH)).toHaveLength(2);
    fake.pass(2 * DAY_MS);
    await store.purgePrivate();
    expect(fake.all(STASH).map((d) => d.id)).toEqual([keepIt]);
  });
});
