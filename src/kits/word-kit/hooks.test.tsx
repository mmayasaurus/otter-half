// @vitest-environment happy-dom
import fs from 'node:fs';
import path from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FakePhone } from './test-platform';

const HERE = path.join(process.cwd(), 'src/kits/word-kit/data');
const world = vi.hoisted(() => ({ online: true, phone: null as unknown }));

// The kit's own stores run for real against the fake server of ./test-platform.
vi.mock('./platform', async () => {
  const { ROBIN, SAM, makePhone, makeServer } = await import('./test-platform');
  const phone = makePhone(makeServer(), ROBIN, SAM);
  world.phone = phone;
  return { platform: phone.platform, extra: (_what: string, run: () => Promise<unknown>) => run() };
});
vi.mock('@/core/sdk', async (original) => ({
  ...(await original<object>()),
  useSession: () => (world.phone as FakePhone).platform.session.get(),
  useConnection: () => ({ online: world.online }),
}));

import { checkWord, isKnownFind, recordFind, useDictionary, useFindStats, useFinds, useLexicon } from './index';
import { resetLoaded } from './loader';
import { lexicon } from './runtime';
import { LEXICON_COLL } from './lexicon-store';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
const phone = (): FakePhone => world.phone as FakePhone;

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
const until = (check: () => void): Promise<void> => act(() => vi.waitFor(check, { timeout: 10_000, interval: 20 }));

beforeEach(() => {
  vi.stubGlobal('fetch', async (url: string | URL) => {
    if (!world.online) throw new TypeError('Failed to fetch');
    const name = path.basename(new URL(String(url), 'http://x').pathname);
    return new Response(fs.readFileSync(path.join(HERE, name), 'utf8'), { headers: { 'content-type': 'text/plain' } });
  });
});
afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  world.online = true;
  vi.unstubAllGlobals();
});

describe('useDictionary', { timeout: 30_000 }, () => {
  it('reports a failure, retries, and re-renders when a word is vouched', async () => {
    resetLoaded();
    world.online = false;
    const seen = await render(() => useDictionary('core'));
    await until(() => expect(seen.now.status).toBe('error'));
    expect(seen.now.dict).toBeNull();
    expect(['offline', 'network']).toContain(seen.now.error?.code);

    world.online = true;
    await act(async () => seen.now.retry());
    await until(() => expect(seen.now.status).toBe('ready'));
    const { dict, lexiconRev } = seen.now;
    expect(dict?.has('otter')).toBe(true);
    expect(dict && checkWord(dict, 'yeet')).toMatchObject({ reason: 'unknown', canVouch: true });

    await act(async () => {
      await phone().platform.db.set(LEXICON_COLL, 'yeet', {
        word: 'yeet', status: 'vouched', askedBy: 'm-sam', askedIn: 'word-ring', askedAt: 1, asks: 1, decidedBy: 'm-robin', decidedAt: 2,
      });
    });
    expect(seen.now.lexiconRev).toBeGreaterThan(lexiconRev);
    expect(seen.now.dict).toBe(dict);
    expect(dict && checkWord(dict, 'yeet')).toMatchObject({ ok: true, tier: 'lexicon' });
  });
});

describe('useLexicon', () => {
  it('sorts entries into the lists a screen needs', async () => {
    const seen = await render(() => useLexicon());
    const add = (word: string, askedBy: string, askedAt: number, status = 'asked') =>
      phone().platform.db.set(LEXICON_COLL, word, { word, status, askedBy, askedIn: 'word-ring', askedAt, asks: 1 });
    await act(async () => {
      await add('zorp', 'm-sam', 30);
      await add('blep', 'm-sam', 20);
      await add('mlem', 'm-robin', 40);
      await add('aroo', 'm-sam', 10, 'vouched');
    });
    expect(seen.now.pendingForMe.map((e) => e.word)).toEqual(['blep', 'zorp']);
    expect(seen.now.pendingMine.map((e) => e.word)).toEqual(['mlem']);
    expect(seen.now.vouched.map((e) => e.word)).toEqual(['aroo', 'yeet']);
    expect(seen.now.entries.map((e) => e.word)).toEqual(['mlem', 'zorp', 'blep', 'aroo', 'yeet']);
    expect(seen.now.stateOf('zorp')?.askedBy).toBe('m-sam');
    await act(() => seen.now.decide('blep', 'vouched'));
    expect(lexicon.view.isVouched('blep')).toBe(true);
    expect(seen.now.pendingForMe.map((e) => e.word)).toEqual(['zorp']);
  });
});

describe('useFinds and useFindStats', () => {
  it('count finds of both, and queued ones apart', async () => {
    const seen = await render(() => ({ finds: useFinds(), stats: useFindStats() }));
    expect(seen.now.stats).toEqual({ count: 0, mine: 0, theirs: 0, queued: 0 });
    await act(async () => {
      expect(await recordFind('sposh', 'word-ring')).toEqual({ first: true, confirmed: true });
      phone().online = false;
      expect(await recordFind('zoaea', 'word-ring')).toEqual({ first: true, confirmed: false });
      phone().online = true;
    });
    expect(isKnownFind('zoaea')).toBe(true);
    expect(seen.now.stats).toEqual({ count: 1, mine: 1, theirs: 0, queued: 1 });
    expect(seen.now.finds.map((find) => find.word)).toEqual(['sposh']);
  });
});
