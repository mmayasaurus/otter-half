import { describe, expect, it, vi } from 'vitest';
import type { PhotoInfo } from './model';
import { Outbox, infoOf, localEntry, resolveOrder, type Landing, type OutboxIO, type OutboxItem, type OutboxTarget, type StagedPhoto } from './outbox';

class Offline extends Error {}
class Refused extends Error { constructor(readonly limit: 'day' | 'size') { super(limit); } }
const photo = (slot: string): StagedPhoto => ({ slot, full: new Blob([`${slot}-full`]), thumb: new Blob([`${slot}-thumb`]), w: 1600, h: 1200 });
const target = (id: string): OutboxTarget => ({ type: 'memory', kid: `k.${id}`, source: { module: 'us-memories', kind: 'memory', id, title: '' } });

function setup(over: Partial<OutboxIO> = {}, stored: OutboxItem[] = []) {
  const server = new Set<string>();
  const landed: { kid: string; photos: string[]; info: Record<string, PhotoInfo> }[] = [];
  let disk: OutboxItem[] = stored;
  let serial = 0;
  const state = { online: true, landing: 'landed' as Landing, today: '2026-12-25' };
  const io: OutboxIO = {
    read: async () => disk,
    write: async (items) => { disk = items; },
    upload: vi.fn(async (blob: Blob) => {
      if (!state.online) throw new Offline();
      const id = `${await blob.text()}-${++serial}`;
      server.add(id);
      return { id };
    }),
    remove: vi.fn(async (id: string) => { server.delete(id); }),
    land: async (t, photos, info) => {
      if (state.landing === 'landed') landed.push({ kid: t.kid, photos, info });
      return state.landing;
    },
    online: () => state.online,
    isOffline: (e) => e instanceof Offline,
    limitOf: (e) => (e instanceof Refused ? e.limit : null),
    today: () => state.today,
    newKey: () => `item${++serial}`,
    ...over,
  };
  return { box: new Outbox(io), io, server, landed, state, disk: () => disk };
}

describe('order', () => {
  const files = [{ slot: 'a', fullId: 'A' }, { slot: 'b' }, { slot: 'c', fullId: 'C' }];
  it('puts real ids in the chosen order and leaves out what is not up', () => {
    expect(resolveOrder(['local:c', 'old', 'local:b', 'local:a'], files)).toEqual(['C', 'old', 'A']);
    expect(resolveOrder(['x', 'x', 'local:zzz'], files)).toEqual(['x']);
    expect(resolveOrder(['1', '2', '3', '4', '5', '6', '7'], [])).toHaveLength(6);
  });
  it('records a thumb only when both sizes are up', () => {
    expect(infoOf([{ ...photo('a'), fullId: 'A', thumbId: 'a' }, { ...photo('b'), fullId: 'B' }])).toEqual({ A: { t: 'a', w: 1600, h: 1200 } });
  });
});

describe('outbox', () => {
  it('uploads both sizes of each photo once and lands them in order', async () => {
    const s = setup();
    await s.box.put(target('m'), [localEntry('b'), localEntry('a')], [photo('a'), photo('b')]);
    expect(s.box.waiting()).toBe(2);
    await Promise.all([s.box.run(), s.box.run(), s.box.run()]);
    expect(s.io.upload).toHaveBeenCalledTimes(4);
    expect(s.landed).toHaveLength(1);
    expect(s.landed[0]!.photos.map((p) => p.slice(0, 6))).toEqual(['b-full', 'a-full']);
    expect(Object.keys(s.landed[0]!.info)).toHaveLength(2);
    expect(s.box.waiting()).toBe(0);
    expect(s.disk()).toEqual([]);
  });

  it('holds everything while offline, survives a reload and then sends', async () => {
    const s = setup();
    s.state.online = false;
    await s.box.put(target('m'), [localEntry('a'), localEntry('b')], [photo('a'), photo('b')]);
    await s.box.run();
    expect(s.io.upload).not.toHaveBeenCalled();
    const after = setup({}, s.disk());
    await after.box.ready;
    expect(after.box.waiting()).toBe(2);
    await after.box.run();
    expect(after.landed[0]!.photos).toHaveLength(2);
  });

  it('does not repeat an upload that made it before the connection went', async () => {
    const s = setup();
    const real = s.io.upload;
    let calls = 0;
    s.io.upload = (b, o) => {
      calls += 1;
      return calls === 2 ? Promise.reject(new Offline()) : real(b, o);
    };
    await s.box.put(target('m'), [localEntry('a')], [photo('a')]);
    await s.box.run();
    expect(s.box.snapshot()[0]).toMatchObject({ tries: 0, files: [{ fullId: 'a-full-2' }] });
    await s.box.run();
    expect(real).toHaveBeenCalledTimes(2);
    expect(s.landed[0]!.photos).toEqual(['a-full-2']);
  });

  it('gives up after three tries, then tries again or removes on request', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const s = setup({ upload: vi.fn(async () => { throw new Error('too big'); }) });
    await s.box.put(target('m'), [localEntry('a')], [photo('a')]);
    await s.box.run();
    expect(s.io.upload).toHaveBeenCalledTimes(3);
    expect(s.box.snapshot()[0]).toMatchObject({ failed: true, tries: 3 });
    await s.box.run();
    expect(s.io.upload).toHaveBeenCalledTimes(3);
    await s.box.retryFailed();
    expect(s.io.upload).toHaveBeenCalledTimes(6);
    await s.box.dropFailed();
    expect(s.box.waiting()).toBe(0);
    warn.mockRestore();
  });

  it('rests until the next day when the server has had enough, and counts no try', async () => {
    const s = setup();
    const real = s.io.upload;
    s.io.upload = vi.fn(async () => { throw new Refused('day'); });
    await s.box.put(target('m'), [localEntry('a')], [photo('a')]);
    await s.box.run();
    await s.box.run();
    expect(s.io.upload).toHaveBeenCalledTimes(1);
    expect(s.box.resting()).toBe(true);
    expect(s.box.snapshot()[0]).toMatchObject({ tries: 0 });
    expect(s.box.snapshot()[0]?.failed).toBeFalsy();
    s.io.upload = real;
    s.state.today = '2026-12-26';
    await s.box.run();
    expect(s.box.resting()).toBe(false);
    expect(s.landed).toHaveLength(1);
  });

  it('does not try a picture again that will never fit', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const s = setup({ upload: vi.fn(async () => { throw new Refused('size'); }) });
    await s.box.put(target('m'), [localEntry('a')], [photo('a')]);
    await s.box.run();
    expect(s.io.upload).toHaveBeenCalledTimes(1);
    expect(s.box.snapshot()[0]).toMatchObject({ failed: true });
    warn.mockRestore();
  });

  it('does not let one failed item hold up the next', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const s = setup();
    const real = s.io.upload;
    s.io.upload = async (b, o) => ((await b.text()).startsWith('bad') ? Promise.reject(new Error('no')) : real(b, o));
    await s.box.put(target('one'), [localEntry('bad')], [photo('bad')]);
    await s.box.put(target('two'), [localEntry('ok')], [photo('ok')]);
    await s.box.run();
    expect(s.landed.map((l) => l.kid)).toEqual(['k.two']);
    warn.mockRestore();
  });

  it('cleans up after a memory that is gone', async () => {
    const s = setup();
    s.state.landing = 'gone';
    await s.box.put(target('m'), [localEntry('a')], [photo('a')]);
    await s.box.run();
    expect(s.server.size).toBe(0);
    expect(s.box.waiting()).toBe(0);
  });

  it('leaves no blob behind when the memory is deleted in the middle of an upload', async () => {
    const s = setup();
    const real = s.io.upload;
    s.io.upload = async (b, o) => {
      const done = await real(b, o);
      if (done.id.startsWith('b-full')) await s.box.drop('k.m');
      return done;
    };
    await s.box.put(target('m'), [localEntry('a'), localEntry('b')], [photo('a'), photo('b')]);
    await s.box.run();
    expect(s.server.size).toBe(0);
    expect(s.landed).toEqual([]);
  });

  it('keeps an item whose keepsake this phone cannot see yet', async () => {
    const s = setup();
    s.state.landing = 'wait';
    await s.box.put(target('m'), [localEntry('a')], [photo('a')]);
    await s.box.run();
    expect(s.box.waiting()).toBe(1);
    s.state.landing = 'landed';
    await s.box.run();
    expect(s.box.waiting()).toBe(0);
    expect(s.io.upload).toHaveBeenCalledTimes(2);
  });

  it('edits: a removed file goes, a new order holds, landed slots turn into ids', async () => {
    const s = setup();
    s.state.online = false;
    await s.box.put(target('m'), ['old', localEntry('a'), localEntry('b')], [photo('a'), photo('b')]);
    expect(await s.box.put(target('m'), [localEntry('b'), 'old'])).toEqual(['old']);
    expect(s.box.snapshot()[0]).toMatchObject({ order: ['local:b', 'old'], files: [{ slot: 'b' }] });
    s.state.online = true;
    await s.box.run();
    expect(s.landed[0]!.photos).toEqual([expect.stringMatching(/^b-full/), 'old']);
    // a form opened before the landing still knows the photo by its slot
    expect(await s.box.put(target('m'), ['old', localEntry('b')])).toEqual(['old', s.landed[0]!.photos[0]]);
    expect(s.box.waiting()).toBe(0);
  });

  it('knows how much room is left', async () => {
    const s = setup();
    s.state.online = false;
    expect(s.box.room()).toBe(12);
    const slots = ['1', '2', '3', '4', '5'];
    await s.box.put(target('m'), slots.map(localEntry), slots.map(photo));
    await s.box.put(target('n'), slots.map((x) => localEntry(`n${x}`)), slots.map((x) => photo(`n${x}`)));
    expect(s.box.room()).toBe(2);
  });
});
