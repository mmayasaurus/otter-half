// @vitest-environment happy-dom
// The data layer against an in-memory platform: months, sending, notices, the one reward, places, the box, photos.
import { beforeEach, describe, expect, it, vi } from 'vitest';

// The factories run when a phone imports the data layer, long after this file's own imports: one shared world.
vi.mock('@/core/sdk', () => sdk);
vi.mock('@/core/services', () => services);
vi.mock('@/kits/us-common-kit', () => kit);
const stored = new Map<string, unknown>();
vi.mock('idb-keyval', () => ({ get: async (k: string) => stored.get(k), set: async (k: string, v: unknown) => void stored.set(k, v) }));

import { ANN, BEN, T0, flushWork, kit, notify, sdk, services, world } from './fakeSdk';
import type { ChatMessage, Msg } from '../model';

const DEC = 'us-chat.messages.2026-12';
const DAY = 86_400_000;
type Mods = {
  send: typeof import('./send'); thread: typeof import('./thread'); cursors: typeof import('./cursors'); env: typeof import('./env');
  composer: typeof import('./composer'); outbox: typeof import('./outbox'); ear: typeof import('./ear');
};
let x: Mods;

/** Every phone starts from scratch: the stores are module singletons. */
async function phone(me = ANN, partner: typeof ANN | null = me === ANN ? BEN : ANN): Promise<void> {
  vi.resetModules();
  world.as(me, partner);
  x = {
    send: await import('./send'), thread: await import('./thread'), cursors: await import('./cursors'), env: await import('./env'),
    composer: await import('./composer'), outbox: await import('./outbox'), ear: await import('./ear'),
  };
  x.env.setLive({ online: world.online, partnerInThread: false });
  x.thread.threadStore().open();
  await flushWork();
}
const from = (by: string, at: number, d: Partial<ChatMessage> = {}, id = `${String(at).padStart(15, '0')}`): void =>
  world.put(`us-chat.messages.${new Date(at).toISOString().slice(0, 7)}`, id, { v: 1, at, kind: 'text', text: 'hi', ...d }, by);
const view = () => x.thread.threadStore().getView();
const send = async (text: string): Promise<Msg> => {
  world.pass(1000);
  const msg = (await x.send.sendWords({ text }))!;
  await flushWork();
  return msg;
};

beforeEach(async () => {
  world.reset();
  stored.clear();
  localStorage.clear();
  vi.clearAllMocks();
  await phone();
}, 60_000); // the first one loads every module cold, which takes a while on a busy machine

describe('months', () => {
  it('opens on this month and the last one, merged in order', async () => {
    from('ben', T0 - 20 * DAY, { text: 'november' });
    from('ann', T0 - DAY, { text: 'december' });
    await phone();
    expect(view().months).toEqual(['2026-11', '2026-12']);
    expect(view().messages.map((m) => m.d.text)).toEqual(['november', 'december']);
    expect(view().atBeginning).toBe(false);
  });
  it('skips empty months on the way back and stops at the month the Raft began', async () => {
    from('ben', Date.UTC(2026, 7, 9), { text: 'august' });
    await phone();
    await x.thread.threadStore().loadOlder();
    expect(view().months[0]).toBe('2026-08');
    await x.thread.threadStore().loadOlder();
    expect(view().months[0]).toBe('2026-07');
    expect(view().atBeginning).toBe(true);
    await x.thread.threadStore().loadOlder();
    expect(view().months).toHaveLength(6);
  });
  it('says a month needs a connection instead of pretending it is empty', async () => {
    from('ben', Date.UTC(2026, 9, 9));
    world.hold('us-chat.messages.2026-10');
    world.online = false;
    await phone();
    await x.thread.threadStore().loadOlder();
    expect(view().blocked).toBe(true);
    expect(view().months[0]).toBe('2026-11');
    world.online = true;
    x.env.setLive({ online: true, partnerInThread: false });
    await x.thread.threadStore().loadOlder();
    expect(view().blocked).toBe(false);
    expect(view().months[0]).toBe('2026-10');
  });
  it('reaches a message months away, and says so when it is not there', async () => {
    const at = Date.UTC(2026, 7, 9);
    from('ben', at);
    await phone();
    expect(await x.thread.threadStore().reach('2026-08', String(at).padStart(15, '0'))).toBe(true);
    expect(view().months).toEqual(['2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
    expect(await x.thread.threadStore().reach('2026-08', 'nope')).toBe(false);
    expect(await x.thread.threadStore().reach('garbage', 'nope')).toBe(false);
  });
  it('picks up the new month when it turns while the app is open', async () => {
    world.at(Date.UTC(2027, 0, 1, 0, 1));
    x.thread.threadStore().keepCurrent();
    await flushWork();
    expect(view().months.at(-1)).toBe('2027-01');
  });
});

describe('sending', () => {
  it('writes one document, counts it for the Raft, and never pays by the message', async () => {
    for (let i = 0; i < 5; i++) await send(`line ${i}`);
    expect(world.all(DEC)).toHaveLength(5);
    expect(world.data('us-chat.meta', 'totals')).toMatchObject({ messages: 5, firstAt: T0 + 1000 });
    expect(kit.moment).not.toHaveBeenCalled();
    expect(await x.send.sendWords({ text: '  \n ' })).toBeNull();
  });
  it('pays the first exchange of a day exactly once', async () => {
    from('ben', T0 - 3_600_000);
    await flushWork();
    await send('hello you');
    await send('and again');
    expect(kit.moment).toHaveBeenCalledTimes(1);
    expect(kit.moment).toHaveBeenCalledWith('chat.exchange', { key: '2026-12-15' });
  });
  it('keeps one notice per burst, counted from what they saw or said last', async () => {
    await send('one');
    await send('two');
    expect(notify.partner).toHaveBeenLastCalledWith(expect.objectContaining({ key: 'us-chat:new:ben', title: 'Ann left you 2 messages', body: 'two' }));
    from('ben', T0 + 5000);
    world.pass(10_000);
    await send('three');
    expect(notify.partner).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'Ann left you a message', body: 'three' }));
  });
  it('stays quiet while they are in the thread, and hides the words when they asked for that', async () => {
    x.env.setLive({ online: true, partnerInThread: true });
    await send('you can see this');
    expect(notify.partner).not.toHaveBeenCalled();
    x.env.setLive({ online: true, partnerInThread: false });
    world.put('us-chat.cursors', 'ben', { shareSeen: true, preview: false }, 'ben');
    await send('private');
    expect(notify.partner.mock.lastCall?.[0]).not.toHaveProperty('body');
  });
  it('a wave that went out as a ping is not announced twice; any other wave is an ordinary message', async () => {
    await x.send.sendTap('wave');
    await flushWork();
    expect(notify.partner).not.toHaveBeenCalled();
    world.wave = 'too-soon';
    expect(await x.send.sendTap('wave')).toEqual({ quietWave: false });
    await flushWork();
    expect(notify.partner).toHaveBeenCalledTimes(1);
    world.wave = 'cap-reached';
    expect(await x.send.sendTap('wave')).toEqual({ quietWave: true });
    expect(await x.send.sendTap('wave')).toEqual({ quietWave: false });
    expect(world.all(DEC)).toHaveLength(4);
  });
  it('a wave is in the thread even when its ping could not be planned', async () => {
    kit.sendWave.mockRejectedValueOnce(new Error('no room'));
    expect(await x.send.sendTap('wave')).toEqual({ quietWave: false });
    await flushWork();
    expect(world.all(DEC)).toHaveLength(1);
    expect(notify.partner).toHaveBeenCalledTimes(1);
  });
  it('unpaired: messages are kept, nobody is told, nothing is paid', async () => {
    await phone(ANN, null);
    await send('for later');
    await x.send.sendTap('wave');
    await flushWork();
    expect(world.all(DEC)).toHaveLength(2);
    expect(notify.partner).not.toHaveBeenCalled();
    expect(kit.sendWave).not.toHaveBeenCalled();
    expect(kit.moment).not.toHaveBeenCalled();
  });
});

describe('unsending', () => {
  it('empties the message, its quotes and its photos, and takes the notice back', async () => {
    const msg = await x.send.sendPhotos([{ id: 'p', thumb: 'q', w: 3, h: 2 }], 'secret plan', undefined, false);
    await send('something else');
    const answer = (await x.send.sendWords({ text: 'ha', replyTo: x.send.replyRef(msg) }))!;
    await flushWork();
    await x.send.unsend(x.thread.threadStore().get(msg.id)!);
    await flushWork();
    expect(world.data(DEC, msg.id)).toEqual({ v: 1, at: expect.any(Number), kind: 'photo', unsentAt: expect.any(Number) });
    expect(world.data(DEC, answer.id)?.replyTo).not.toHaveProperty('snippet');
    expect(sdk.blobs.remove).toHaveBeenCalledTimes(2);
    expect(kit.unkeep).toHaveBeenCalled();
    expect(notify.partner).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'Ann left you 2 messages' }));
    expect(world.data('us-chat.meta', 'totals')).toMatchObject({ messages: 3, photos: 1 });
  });
  it('clears the notice when nothing is left to announce', async () => {
    const msg = await send('oops');
    await x.send.unsend(msg);
    await flushWork();
    expect(notify.clear).toHaveBeenCalledWith('us-chat:new:ben');
  });
});

describe('places', () => {
  it('only move forward, and are shared only while Seen is on', async () => {
    from('ben', T0 - 5000, {}, 'm1');
    from('ben', T0 - 4000, {}, 'm2');
    await flushWork();
    x.cursors.advance('m2');
    x.cursors.advance('m1');
    x.cursors.flushCursor();
    await flushWork();
    expect(world.data('us-chat.cursors', 'ann.own')).toEqual({ read: 'm2' });
    expect(world.data('us-chat.cursors', 'ann')).toEqual({ shareSeen: true, preview: true, seen: 'm2' });
    expect(notify.clear).toHaveBeenCalledWith('us-chat:new:ann');
    x.cursors.setShareSeen(false);
    x.cursors.advance('m3');
    x.cursors.flushCursor();
    await flushWork();
    expect(world.data('us-chat.cursors', 'ann')).toEqual({ shareSeen: false, preview: true });
    x.cursors.setShareSeen(true);
    await flushWork();
    expect(world.data('us-chat.cursors', 'ann')).toEqual({ shareSeen: true, preview: true, seen: 'm3' });
  });
});

describe('Ear Mode', () => {
  it('marks what is said meanwhile and keeps the words out of the notice', async () => {
    await x.ear.startEar('listen', '  the   meeting ');
    await flushWork();
    expect(world.data('us-chat.pins', 'ear.ann')).toMatchObject({ mode: 'listen', note: 'the meeting', expiresAt: T0 + 2 * 3_600_000 });
    expect(notify.partner).toHaveBeenCalledWith(expect.objectContaining({ key: 'us-chat:ear:ann', body: 'just listen' }));
    const msg = await send('it went badly');
    expect(world.data(DEC, msg.id)?.inEar).toBe(true);
    expect(notify.partner.mock.lastCall?.[0]).not.toHaveProperty('body');
    await x.ear.endEar(world.data('us-chat.pins', 'ear.ann') as never, true);
    expect(world.all(DEC)[0]!.data.ear).toEqual({ mode: 'listen', note: 'the meeting', helped: true });
    expect(world.data(DEC, (await send('better now')).id)).not.toHaveProperty('inEar');
  });
});

describe('the box', () => {
  it('gives back what was being written once an edit is done or cancelled', () => {
    const box = x.composer.composer();
    box.set({ text: 'half a thought' });
    box.beginEdit({ m: '2026-12', id: 'm1' }, 'old words');
    expect(box.get()).toMatchObject({ text: 'old words', editing: { id: 'm1' } });
    box.endEdit();
    expect(box.get()).toMatchObject({ text: 'half a thought', editing: null });
    box.beginEdit({ m: '2026-12', id: 'm1' }, 'too late');
    box.editBecomesDraft();
    expect(box.get()).toMatchObject({ text: 'half a thought\ntoo late', editing: null });
  });
  it('saves a draft for my other device, and deletes it when it is sent', async () => {
    const box = x.composer.composer();
    box.set({ text: 'later' });
    box.flush();
    await flushWork();
    expect(world.data('us-chat.drafts', 'ann')).toMatchObject({ text: 'later' });
    box.adopt({ text: 'older', updatedAt: 5 });
    expect(box.get().text).toBe('later');
    box.adopt({ text: 'typed on the tablet', updatedAt: T0 + 9000 });
    expect(box.get().text).toBe('typed on the tablet');
    box.clear();
    await flushWork();
    expect(world.data('us-chat.drafts', 'ann')).toBeUndefined();
  });
});

describe('the photo outbox', () => {
  const file = () => ({ full: new Blob(['f']), thumb: new Blob(['t']), w: 1600, h: 1200 });
  it('holds photos while offline, survives a restart, and sends on reconnecting', async () => {
    world.online = false;
    x.env.setLive({ online: false, partnerInThread: false });
    expect(await x.outbox.outbox().add({ files: [file(), file()], text: 'ferry' })).toBe(true);
    expect(await x.outbox.outbox().add({ files: Array.from({ length: 11 }, file) })).toBe(false);
    world.online = true;
    await phone();
    const box = x.outbox.outbox();
    await box.ready;
    expect(box.getView()).toMatchObject([{ text: 'ferry', failed: false }]);
    box.pump();
    await vi.waitFor(() => expect(box.getView()).toEqual([]));
    expect(world.all(DEC).map((d) => d.data)).toMatchObject([{ kind: 'photo', text: 'ferry', photos: [{ w: 1600, h: 1200 }, {}] }]);
  });
  it('gives up after three tries and can be tried again', async () => {
    vi.useFakeTimers();
    try {
      world.uploadError = new Error('too large');
      const box = x.outbox.outbox();
      await box.add({ files: [file()] });
      await vi.advanceTimersByTimeAsync(20_000);
      expect(box.getView()).toMatchObject([{ failed: true }]);
      expect(sdk.blobs.upload).toHaveBeenCalledTimes(3);
      world.uploadError = null;
      box.retry(box.getView()[0]!.key);
      await vi.advanceTimersByTimeAsync(100);
      expect(box.getView()).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });
});
