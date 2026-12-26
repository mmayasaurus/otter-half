// Two phones and the rules between them, against the save kit's in-memory server.
import { beforeEach, describe, expect, it } from 'vitest';
import type { Bundle, Id } from '@/kits/rpg-engine';
import { loadIndex } from '@/kits/rpg-content';
import { RpgError } from '@/kits/rpg-save';
import type { PlaqueDoc, TimerDoc } from '@/kits/rpg-save';
import { ALDER, BIRCH, createFakeServer, makeKit, seedCampaign, settle } from '@/kits/rpg-save/testing';
import type { FakeServer, TestKit } from '@/kits/rpg-save/testing';
import { errandById } from './adapters';
import { foundNothing, putIn, sendErrand, setInPlace, settleBunk, settlePending, tellBack, tellBuilt } from './deeds';
import type { Pending, PendingStore } from './deeds';
import { HOUR_MS, byOf, plaquesFor, resolveBunk } from './model';

const content = await loadIndex(['ch0']);
let server: FakeServer;
let a: TestKit;
let b: TestKit;

const memory = (): PendingStore & { note: Pending | null } => {
  const store = { note: null as Pending | null, get: () => store.note, set: (p: Pending | null) => { store.note = p; } };
  return store;
};
const own = (kit: TestKit, mats: Record<Id, number>): Promise<unknown> => kit.rpg.grant({ mats }, `gift-${kit.client.member.id}`, { to: kit.client.member.id });
const mine = (kit: TestKit): Record<Id, number> => kit.read.materials(kit.client.member.id);
const timerOf = (kit: TestKit, id: string): TimerDoc => kit.read.timers('errand').find((t) => t.id === id)!;
const say = (kit: TestKit): { rpg: TestKit['rpg']; moments: TestKit['rpgMoments']; links: TestKit['rpgLinks'] } => ({ rpg: kit.rpg, moments: kit.rpgMoments, links: kit.rpgLinks });

beforeEach(async () => {
  server = createFakeServer();
  ({ a, b } = seedCampaign(server, { content }));
  await settle();
  await own(a, { 'spare-line': 20, 'weathered-plank': 5 });
  await own(b, { 'spare-line': 20, 'weathered-plank': 5 });
  await settle();
});

describe('putting in', () => {
  it('takes from whoever taps, and shows on both phones', async () => {
    const store = memory();
    const r = await putIn(a.rpg, store, { memberId: ALDER.id, stationId: 'workbench', part: { 'shells': 20, 'spare-line': 6 } });
    await settle();
    expect(r).toEqual({ k: 'in' });
    expect(store.note).toBeNull();
    expect(mine(a)['spare-line']).toBe(14);
    expect(mine(b)['spare-line']).toBe(20);
    for (const kit of [a, b]) expect(kit.read.stations().workbench.progress).toEqual({ 'shells': 20, 'spare-line': 6 });
    expect(b.read.plaques('workbench')).toMatchObject([{ by: ALDER.id, shells: 20, mats: { 'spare-line': 6 }, towardLevel: 2 }]);
  });
  it('levels once when both fill the last gap, and keeps the surplus', async () => {
    await putIn(a.rpg, memory(), { memberId: ALDER.id, stationId: 'workbench', part: { 'shells': 60, 'spare-line': 8 } });
    await settle();
    const both = await Promise.all([a, b].map((kit) =>
      putIn(kit.rpg, memory(), { memberId: kit.client.member.id, stationId: 'workbench', part: { 'weathered-plank': 3 } })));
    await settle();
    expect(both.every((r) => r.k === 'in')).toBe(true);
    expect(both.filter((r) => r.k === 'in' && r.leveledTo === 2)).toHaveLength(1);
    for (const kit of [a, b]) expect(kit.read.stations().workbench).toEqual({ level: 2, progress: { 'weathered-plank': 3 } });
    const lines = [...a.port.of('feed'), ...b.port.of('feed')].filter(([f]) => (f as { kind: string }).kind === 'rpg.station');
    expect(lines).toHaveLength(1);
  });
  it('never pays twice for a tap whose answer got lost', async () => {
    const store = memory();
    // the server hears everything; the phone hears nothing back
    const deaf = { contribute: async (...args: Parameters<TestKit['rpg']['contribute']>) => { await a.rpg.contribute(...args); throw new RpgError('offline'); } };
    expect(await putIn(deaf, store, { memberId: ALDER.id, stationId: 'hearth', part: { 'shells': 30, 'spare-line': 6 } })).toEqual({ k: 'unknown' });
    expect(store.note).not.toBeNull();
    expect(await settlePending(a.rpg, store, BIRCH.id)).toBeNull(); // somebody else's note on a shared phone
    expect(await settlePending(a.rpg, store, ALDER.id)).toEqual({ stationId: 'hearth', k: 'in' });
    await settle();
    expect(store.note).toBeNull();
    expect(a.port.purse).toBe(970);
    expect(mine(a)['spare-line']).toBe(14);
    expect(a.read.plaques('hearth')).toHaveLength(1);
    expect(await settlePending(a.rpg, store, ALDER.id)).toBeNull();
  });
  it('ends with nothing spent when the request never arrived and the pile is out of reach by then', async () => {
    const store = memory();
    a.client.setOnline(false);
    expect((await putIn(a.rpg, store, { memberId: ALDER.id, stationId: 'galley', part: { shells: 10 } })).k).toBe('unknown');
    a.client.setOnline(true);
    a.port.purse = 0;
    expect(await settlePending(a.rpg, store, ALDER.id)).toEqual({ stationId: 'galley', k: 'refused', reason: 'short' });
    expect(store.note).toBeNull();
    expect(a.read.stations().galley.progress).toEqual({});
  });
  it('refuses what is not there', async () => {
    const store = memory();
    expect(await putIn(a.rpg, store, { memberId: ALDER.id, stationId: 'hearth', part: { 'ember-salt': 1 } })).toEqual({ k: 'refused', reason: 'short' });
    expect(store.note).toBeNull();
  });
  it('sets a full pile in place', async () => {
    server.put('rpg-save.stations', 'bunkroom', { v: 1, stationId: 'bunkroom', level: 1, progress: { 'shells': 60, 'spare-line': 11, 'weathered-plank': 3 }, builtAt: [] });
    await settle();
    expect(await setInPlace(b.rpg, 'bunkroom', 2)).toEqual({ leveledTo: 2 });
    expect(await setInPlace(a.rpg, 'bunkroom', 2)).toEqual({});
    await settle();
    expect(a.read.stations().bunkroom).toEqual({ level: 2, progress: { 'spare-line': 1 } });
  });
  it('writes one Yarn line with both names when both helped', async () => {
    const i = { stationId: 'hearth' as const, level: 2, by: [BIRCH.id], me: ALDER.id, chapterId: 'ch0', yarn: [] };
    await tellBuilt(a.rpg, i);
    await settle();
    const yarn = a.read.yarn({ limit: 50 });
    expect(yarn.filter((y) => y.kind === 'station.built')).toMatchObject([{ by: 'both', data: { station: 'hearth', level: 2 } }]);
    await tellBuilt(b.rpg, { ...i, me: BIRCH.id, yarn });
    await settle();
    expect(a.read.yarn({ limit: 50 }).filter((y) => y.kind === 'station.built')).toHaveLength(1);
  });
  it('names each contributor of a level', async () => {
    await putIn(a.rpg, memory(), { memberId: ALDER.id, stationId: 'hearth', part: { shells: 10 } });
    await putIn(b.rpg, memory(), { memberId: BIRCH.id, stationId: 'hearth', part: { shells: 10 } });
    await settle();
    expect(byOf(plaquesFor(a.read.plaques() as PlaqueDoc[], 'hearth', 2)).sort()).toEqual([ALDER.id, BIRCH.id]);
  });
});

describe('an errand', () => {
  const errand = errandById(content, 'errand-borrow-sugar')!;
  const send = (kit: TestKit, more: Partial<Parameters<typeof sendErrand>[1]> = {}): Promise<string> =>
    sendErrand(kit.rpg, { me: kit.client.member.id, slot: 1, errand, timers: kit.read.timers('errand'), level: 1, bunkroom: 1, at: server.clock.now(), ...more });

  it('fills one slot once, even from two devices at the same moment', async () => {
    const tablet = makeKit(server.client(ALDER), { content }); // the same member on a second device
    await tablet.rpg.setFlag('ch0', 'warm-up'); // reads the cache once
    await settle();
    const [one, two] = await Promise.all([send(a), send(tablet, { errand: errandById(content, 'errand-night-watch')! })]);
    await settle();
    expect(one).toBe(two);
    expect(a.read.timers('errand')).toHaveLength(1);
    expect(await send(a)).toBe(one);
    const second = await send(a, { slot: 2, bunkroom: 5 });
    expect(second).not.toBe(one);
    await settle();
    expect(timerOf(a, second).payload).toMatchObject({ slot: 2, bonusRolls: 1, to: 'each', level: 1 });
  });
  it('is waved off by the partner only, once, and only on the way', async () => {
    const id = await send(a);
    await settle();
    await expect(a.rpg.sendOff(id)).rejects.toMatchObject({ reason: 'not-yours' });
    await b.rpg.sendOff(id);
    await b.rpg.sendOff(id);
    await settle();
    expect(timerOf(a, id).sendOff?.by).toBe(BIRCH.id);
    server.clock.advance(2 * HOUR_MS);
    const later = await send(b);
    await settle();
    server.clock.advance(3 * HOUR_MS);
    await expect(a.rpg.sendOff(later)).rejects.toMatchObject({ reason: 'stale' });
  });

  it('pays both once, whoever opens it, a minute or a month later', async () => {
    const id = await send(a, { errand: errandById(content, 'errand-night-watch')! });
    await settle();
    await b.rpg.sendOff(id);
    await settle();
    expect(await b.rpg.claimTimer(id)).toBeNull();
    server.clock.advance(30 * 24 * HOUR_MS);
    const before = [a, b].map((k) => mine(k)['spare-line'] ?? 0);
    const [x, y] = (await Promise.all([a.rpg.claimTimer(id), b.rpg.claimTimer(id)])) as [Bundle, Bundle];
    await settle();
    expect(x).toEqual(y);
    expect(await a.rpg.claimTimer(id)).toEqual(x);
    await settle();
    const gained = [a, b].map((k, i) => (mine(k)['spare-line'] ?? 0) - before[i]!);
    expect(gained).toEqual([x.mats?.['spare-line'] ?? 0, x.mats?.['spare-line'] ?? 0]);
    for (const kit of [a, b]) await tellBack(say(kit), { timer: timerOf(kit, id), me: kit.client.member.id, hero: 'Alder', errand: 'Keep the Night Watch', chapterId: 'ch0' });
    await settle();
    expect(a.read.yarn({ limit: 50 }).filter((e) => e.kind === 'errand.back')).toMatchObject([{ by: ALDER.id, data: { hero: 'Alder', waved: 1, errandId: 'errand-night-watch' } }]);
    const notices = [...a.port.of('notice'), ...b.port.of('notice')].map(([n]) => n as { cls: string; body: string });
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({ cls: 'app', body: 'Alder is back from Keep the Night Watch. The docket is on the door.' });
  });
  it('may bring nothing but weather', () => {
    expect(foundNothing({})).toBe(true);
    expect(foundNothing({ mats: { 'spare-line': 0 } })).toBe(true);
    expect(foundNothing({ mats: { 'spare-line': 1 } })).toBe(false);
  });
});

describe('the spare bunk', () => {
  it('ends with the same lodger whichever phone settles it', async () => {
    const seed = a.read.campaign()!.seed;
    const n = resolveBunk(1, 3, seed, 'ch0');
    await Promise.all([a, b].map((kit) => settleBunk(say(kit), { chapterId: 'ch0', index: n, lodger: 'Bramble Cleat' })));
    await settle();
    for (const kit of [a, b]) expect(kit.read.flags('ch0').bunk).toBe(n);
    const keys = new Set([...a.port.of('feed'), ...b.port.of('feed')].map(([f]) => (f as { dedupeKey: string }).dedupeKey));
    expect([...keys]).toEqual(['rpg.lodger.ch0']);
  });
});
