// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChapterPack } from '@/kits/rpg-engine';
import core from './core';
import fixture from './fixture';
import * as entry from './index';
import { ContentError, createRegistry, type Sources } from './registry';
import { useContent, type ContentState } from './useContent';

const chapter = (id: string): ChapterPack => {
  const p = structuredClone(fixture);
  // Only the chapter record is needed to tell packs apart; the lists would collide with fx0's.
  return { ...p, id, chapter: { ...p.chapter, id }, region: { ...p.region, id: `${id}-region` }, encounters: [], snarls: [], scenes: [], camps: [], quests: [], prompts: [], moves: [], oddJobs: [], errands: [], lootTables: [], banter: [], caches: [], traders: [], tending: [], fallbackMaps: [], lines: {} };
};
const SHALLOWS = '../rpg-pack-shallows/index.ts';
const make = (packs: Sources['packs'] = {}, more: Partial<Sources> = {}) =>
  createRegistry({ core: async () => ({ default: core }), packs, fixture: async () => ({ default: fixture }), ...more });
const reason = async (p: Promise<unknown>) => p.then(() => 'fine', (e: unknown) => (e instanceof ContentError ? `${e.reason} ${e.chapterId ?? ''}`.trim() : `not a ContentError: ${String(e)}`));

describe('the manifest', () => {
  it('lists ten chapters whether or not anything is built', () => {
    const none = make();
    expect(none.manifest.chapters.map((x) => x.id)).toEqual(Array.from({ length: 10 }, (_, i) => `ch${i}`));
    expect(none.manifest.chapters.every((x) => !x.available)).toBe(true);
    expect(none.hasChapter('ch1')).toBe(false);
  });
  it('flips when a pack folder appears', () => {
    const some = make({ [SHALLOWS]: async () => ({ default: [] }) });
    expect(some.manifest.chapters.filter((x) => x.available).map((x) => x.id)).toEqual(['ch0', 'ch1', 'ch2', 'ch3']);
  });
  it('never lists the fixture', () => {
    expect(entry.manifest.chapters.some((x) => (x.id as string) === 'fx0')).toBe(false);
    expect(entry.hasChapter('fx0')).toBe(true);
    expect(make({}, { fixture: undefined }).hasChapter('fx0')).toBe(false);
  });
});

describe('loadChapter', () => {
  it('says why it cannot', async () => {
    expect(await reason(make().loadChapter('ch1'))).toBe('not-built ch1');
    expect(await reason(make().loadChapter('zz'))).toBe('not-built zz');
    expect(await reason(make({ [SHALLOWS]: async () => { throw new TypeError('no network'); } }).loadChapter('ch1'))).toBe('offline ch1');
    for (const junk of [{ default: 'nope' }, { default: [{ name: 'x' }] }, {}, undefined]) expect(await reason(make({ [SHALLOWS]: async () => junk }).loadChapter('ch1'))).toBe('bad-pack ch1');
    const partial = make({ [SHALLOWS]: async () => ({ default: [chapter('ch0')] }) });
    expect(partial.hasChapter('ch1')).toBe(true);
    expect(await reason(partial.loadChapter('ch1'))).toBe('not-built ch1');
    expect(partial.hasChapter('ch1')).toBe(false);
    expect(partial.hasChapter('ch0')).toBe(true);
  });
  it('imports a pack once for all its chapters', async () => {
    const importer = vi.fn(async () => ({ default: [chapter('ch0'), chapter('ch1')] }));
    const r = make({ [SHALLOWS]: importer });
    await Promise.all([r.loadChapter('ch0'), r.loadChapter('ch1'), r.loadChapter('ch0')]);
    expect(importer).toHaveBeenCalledTimes(1);
  });
  it('tries again after a failed import', async () => {
    let up = false;
    const r = make({ [SHALLOWS]: async () => { if (!up) throw new Error('offline'); return { default: [chapter('ch0')] }; } });
    expect(await reason(r.loadChapter('ch0'))).toBe('offline ch0');
    up = true;
    expect((await r.loadChapter('ch0')).id).toBe('ch0');
  });
  it('warms up without a sound', async () => {
    const r = make({ [SHALLOWS]: async () => { throw new Error('offline'); } });
    r.preloadChapter('ch0');
    r.preloadChapter('ch9');
    await new Promise((done) => setTimeout(done, 0));
  });
});

describe('loadCore and loadIndex', () => {
  it('reports a lost core as offline, and recovers', async () => {
    let up = false;
    const r = make({}, { core: async () => { if (!up) throw new Error('offline'); return { default: core }; } });
    expect(await reason(r.loadCore())).toBe('offline');
    up = true;
    expect(await r.loadCore()).toBe(core);
  });
  it('keeps an index for the same chapters in any order, and only three', async () => {
    const r = make({ [SHALLOWS]: async () => ({ default: ['ch0', 'ch1', 'ch2'].map(chapter) }) });
    const first = await r.loadIndex(['ch1', 'ch0']);
    expect(await r.loadIndex(['ch0', 'ch1', 'ch0'])).toBe(first);
    for (const id of ['ch0', 'ch1', 'ch2']) await r.loadIndex([id]);
    expect(await r.loadIndex(['ch0', 'ch1'])).not.toBe(first);
  });
  it('calls a pack that clashes with the core a bad pack', async () => {
    const clash = { ...chapter('ch0'), items: [structuredClone(core.items[0]!)] };
    expect(await reason(make({ [SHALLOWS]: async () => ({ default: [clash] }) }).loadIndex(['ch0']))).toBe('bad-pack ch0');
  });
  it('works through the real entry', async () => {
    const c = await entry.loadIndex(['fx0']);
    expect(c.encounter('fx0-two-threads').level).toBe(1);
  });
});

describe('useContent', () => {
  let root: Root;
  let seen: ContentState[];
  const act_ = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
  beforeEach(() => {
    act_.IS_REACT_ACT_ENVIRONMENT = true;
    seen = [];
    root = createRoot(document.createElement('div'));
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    act_.IS_REACT_ACT_ENVIRONMENT = undefined;
  });
  const now = () => seen.at(-1)!;
  const show = (r: ReturnType<typeof make>, ids?: string[]) => {
    function Probe() {
      seen.push(useContent(ids, r));
      return null;
    }
    return { Probe };
  };

  it('goes from loading to ready, and an equal list does not reload', async () => {
    const r = make({ [SHALLOWS]: async () => ({ default: [chapter('ch0')] }) });
    const loads = vi.spyOn(r, 'loadIndex');
    function Probe({ ids }: { ids: string[] }) {
      seen.push(useContent(ids, r));
      return null;
    }
    await act(async () => root.render(<Probe ids={['ch0']} />));
    expect(seen[0]).toMatchObject({ status: 'loading', index: null });
    expect(now().status).toBe('ready');
    expect(now().index!.has('chapter', 'ch0')).toBe(true);
    await act(async () => root.render(<Probe ids={['ch0']} />));
    expect(loads).toHaveBeenCalledTimes(1);
    expect(now().status).toBe('ready');
  });
  it('loads the core alone', async () => {
    const { Probe } = show(make());
    await act(async () => root.render(<Probe />));
    expect(now().status).toBe('ready');
  });
  it('names a chapter that is not built, without throwing', async () => {
    const { Probe } = show(make(), ['ch1', 'fx0']);
    await act(async () => root.render(<Probe />));
    expect(now()).toMatchObject({ status: 'missing', reason: 'not-built', missing: ['ch1'], index: null });
  });
  it('recovers from being offline on retry', async () => {
    let up = false;
    const { Probe } = show(make({ [SHALLOWS]: async () => { if (!up) throw new Error('offline'); return { default: [chapter('ch0')] }; } }), ['ch0']);
    await act(async () => root.render(<Probe />));
    expect(now()).toMatchObject({ status: 'missing', reason: 'offline', missing: ['ch0'] });
    up = true;
    await act(async () => now().retry());
    expect(now().status).toBe('ready');
  });
  it('recovers from a lost core on retry', async () => {
    let up = false;
    const { Probe } = show(make({}, { core: async () => { if (!up) throw new Error('offline'); return { default: core }; } }));
    await act(async () => root.render(<Probe />));
    expect(now()).toMatchObject({ status: 'missing', reason: 'offline', missing: [] });
    up = true;
    await act(async () => now().retry());
    expect(now().status).toBe('ready');
  });
});
