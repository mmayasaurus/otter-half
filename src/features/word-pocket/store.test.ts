// What a save really writes, pays and posts: the real services on an in-memory copy of the SDK.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', async (original) => ({ ...(await original<object>()), ...(await import('@/core/services/testkit')).sdk }));

import { rewards } from '@/core/services';
import { fake } from '@/core/services/testkit';
import { NOTES } from './logic/pocket';
import type { PocketNote } from './logic/pocket';
import { removeLine, restoreLine, saveLine, toggleStar } from './store';

const T = 1_798_286_400_000; // 26 December 2026, noon in UTC
const note = (word = 'quop') => fake.data<PocketNote>(NOTES, word);
const shells = () => fake.data<{ shells?: number }>('core.wallet', 'wallet')?.shells ?? 0;
const posts = () => JSON.stringify(fake.all<unknown>('core.activity.2026-12')).split("decided what '").length - 1;

beforeEach(async () => {
  fake.reset();
  fake.setNow(T);
  fake.signIn('A');
  await rewards.flush();
});

describe('saveLine', () => {
  it('writes my line, remembers the first meaning, pays and posts once', async () => {
    expect(await saveLine('quop', '  To agree,\n regretting it. ', 'doing')).toBe(2);
    expect(note()).toEqual({ word: 'quop', lines: { memberA: { t: 'To agree, regretting it.', k: 'doing', at: T } }, firstAt: T });
    expect(shells()).toBe(2);
    await vi.waitFor(() => expect(posts()).toBe(1));
  });

  it('pays nothing for a rewrite, by either of us, and keeps the other line', async () => {
    await saveLine('quop', 'One', 'noise');
    fake.setNow(T + 1000);
    expect(await saveLine('quop', 'Two', null)).toBe(0);
    expect(note()?.lines?.memberA).toEqual({ t: 'Two', at: T + 1000 });
    fake.signIn('B');
    fake.setNow(T + 2000);
    expect(await saveLine('quop', 'Three', null)).toBe(0);
    expect(Object.keys(note()?.lines ?? {}).sort()).toEqual(['memberA', 'memberB']);
    expect(note()?.firstAt).toBe(T);
    expect(shells()).toBe(2);
  });

  it('ends up on top even when this phone runs behind', async () => {
    await saveLine('quop', 'Ahead', null);
    fake.signIn('B');
    fake.setNow(T - 60_000);
    await saveLine('quop', 'Behind', null);
    expect(note()?.lines?.memberB?.at).toBe(T + 1);
  });

  it('posts one line a day, whatever I write', async () => {
    fake.setNow(T + 3 * 86_400_000); // the kit remembers the other tests' day
    for (const word of ['quop', 'fipple', 'sposh']) await saveLine(word, 'A meaning.', null);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(posts()).toBe(1);
    expect(shells()).toBe(6);
  });

  it('writes nothing for an empty line', async () => {
    expect(await saveLine('quop', ' \n ', 'thing')).toBe(0);
    expect(note()).toBeUndefined();
  });
});

describe('taking back and starring', () => {
  it('removes my line only, and undo restores its own time without paying again', async () => {
    await saveLine('quop', 'Mine', 'thing');
    await removeLine('quop');
    expect(note()?.lines).toEqual({});
    expect(note()?.firstAt).toBe(T);
    fake.setNow(T + 5000);
    await restoreLine('quop', { by: 'memberA', text: 'Mine', kind: 'thing', at: T });
    expect(note()?.lines?.memberA).toEqual({ t: 'Mine', k: 'thing', at: T });
    expect(await saveLine('quop', 'Again', null)).toBe(0);
    expect(shells()).toBe(2);
  });

  it('keeps one star per member', async () => {
    await toggleStar('quop', true);
    fake.signIn('B');
    await toggleStar('quop', true);
    expect(Object.keys(note()?.stars ?? {}).sort()).toEqual(['memberA', 'memberB']);
    await toggleStar('quop', false);
    expect(Object.keys(note()?.stars ?? {})).toEqual(['memberA']);
    expect(note()?.firstAt).toBeUndefined();
  });
});
