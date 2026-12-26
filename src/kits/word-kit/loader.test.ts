import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLoader, fetchText, resetLoaded } from './loader';
import { DictionaryLoadError } from './types';

// The real word lists are large; a busy machine needs more than the default five seconds.
vi.setConfig({ testTimeout: 60_000 });

const fromDisk = async (url: string): Promise<string> => fs.readFileSync(fileURLToPath(url), 'utf8');

beforeEach(resetLoaded);
afterEach(() => {
  resetLoaded();
  vi.unstubAllGlobals();
});

describe('the loader', () => {
  it('loads each scope once and answers a narrower request from a wider dictionary', async () => {
    const read = vi.fn(fromDisk);
    const onFirstLoad = vi.fn();
    const onLoaded = vi.fn();
    const loader = createLoader({ read, onFirstLoad, onLoaded });
    const [one, two] = await Promise.all([loader.load('five'), loader.load('five')]);
    expect(two).toBe(one);
    expect(read).toHaveBeenCalledTimes(6);
    const core = await loader.load();
    expect(core.scope).toBe('core');
    expect(await loader.load('five')).toBe(core);
    expect(read).toHaveBeenCalledTimes(6 + 10);
    expect(onFirstLoad).toHaveBeenCalledTimes(1);
    expect(onLoaded).toHaveBeenCalledTimes(2);
    expect(core.version).toBe(one.version);
  });

  it('tells subscribers, with a stable state object in between', async () => {
    const loader = createLoader({ read: fromDisk });
    const seen: string[] = [];
    loader.subscribe(() => seen.push(loader.state('five').status));
    expect(loader.state('five')).toBe(loader.state('five'));
    expect(loader.state('five').status).toBe('loading');
    const dict = await loader.load('core');
    expect(loader.state('five')).toMatchObject({ status: 'ready', dict });
    expect(loader.state('five')).toBe(loader.state('five'));
    expect(loader.state('long').status).toBe('loading');
    expect(seen).toEqual(['ready']);
  });

  it('remembers a failure until the next try', async () => {
    let fail = true;
    const loader = createLoader({
      read: (url) => (fail ? Promise.reject(new DictionaryLoadError('offline')) : fromDisk(url)),
    });
    await expect(loader.load('five')).rejects.toMatchObject({ code: 'offline' });
    expect(loader.state('five')).toMatchObject({ status: 'error', dict: null, error: { code: 'offline' } });
    expect(loader.state('core').status).toBe('loading');
    fail = false;
    const again = loader.load('five');
    expect(loader.state('five').status).toBe('loading');
    await again;
    expect(loader.state('five')).toMatchObject({ status: 'ready', error: null });
  });

  it('refuses a list with missing words', async () => {
    const loader = createLoader({ read: async (url) => (url.includes('dict-5') ? 'otter\n' : fromDisk(url)) });
    await expect(loader.load('five')).rejects.toMatchObject({ name: 'DictionaryLoadError', code: 'corrupt' });
  });
});

describe('fetchText', () => {
  const answer = (body: string, status: number, type: string) =>
    vi.stubGlobal('fetch', async () => new Response(body, { status, headers: { 'content-type': type } }));

  it('returns the text', async () => {
    answer('otter\n', 200, 'text/plain');
    expect(await fetchText('/x.txt')).toBe('otter\n');
  });
  it('recognises an asset that a newer deploy replaced', async () => {
    answer('<!doctype html>', 200, 'text/html; charset=utf-8');
    await expect(fetchText('/x.txt')).rejects.toMatchObject({ code: 'stale' });
    answer('', 404, 'text/plain');
    await expect(fetchText('/x.txt')).rejects.toMatchObject({ code: 'stale' });
  });
  it('tells no connection from a failed one', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
    vi.stubGlobal('navigator', { onLine: false });
    await expect(fetchText('/x.txt')).rejects.toMatchObject({ code: 'offline' });
    vi.stubGlobal('navigator', { onLine: true });
    await expect(fetchText('/x.txt')).rejects.toMatchObject({ code: 'network' });
  });
});
