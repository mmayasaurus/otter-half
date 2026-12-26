// The day's crate and the joint act against the Adventure's own fake server: two people, three phones, bad reception.
import { beforeEach, describe, expect, it } from 'vitest';
import { loadIndex } from '@/kits/rpg-content';
import { COLLECTIONS } from '@/kits/rpg-save';
import { ALDER, BIRCH, createFakeServer, makeKit, seedCampaign, settle, type FakeServer, type TestKit } from '@/kits/rpg-save/testing';
import { spotOf } from '../content';
import { crateId, readAll, readCrate, readRecord, readTackle, recordId, type Row } from '../logic/book';
import { planFor } from '../logic/cast';
import { landing } from '../logic/land';
import { CRATES, RECORDS, TACKLE } from '../model';
import { createChores, type Chores } from './chores';

const content = await loadIndex(['fx0']);
let server: FakeServer;
let casts = 0;
let shift = 0;
interface Phone { kit: TestKit; me: string; chores: Chores; marks: Set<string>; joints: string[]; land(species?: string): void }

const dayAt = (ms: number): string => new Date(ms).toISOString().slice(0, 10);
const today = (): string => dayAt(server.clock.now() + shift * 86_400_000);
async function phone(kit: TestKit, me: string): Promise<Phone> {
  const { db } = kit.client;
  await Promise.all([RECORDS, TACKLE, CRATES, COLLECTIONS.receipts].map((c) => db.load(c)));
  const marks = new Set<string>();
  const joints: string[] = [];
  const list = (coll: string): readonly Row[] => db.list(coll);
  const chores = createChores({
    rpg: kit.rpg, moments: kit.rpgMoments, db: { list, batch: (ops) => db.batch(ops) }, online: () => kit.client.online(), today,
    daysSince: (day) => Math.round((Date.parse(today()) - Date.parse(day)) / 86_400_000), me, members: () => [ALDER.id, BIRCH.id],
    noted: (key) => list(COLLECTIONS.receipts).some((r) => r.id === key), codex: () => kit.read.codex('fish'),
    done: { has: (m) => marks.has(m), add: (m) => marks.add(m) }, onJoint: (id) => joints.push(id),
  });
  return {
    kit, me, chores, marks, joints,
    land(species = 'clerkfish') {
      const spot = spotOf('bollard-end')!;
      const find = <T>(coll: string, id: string, read: (r: Row) => T | null): T | undefined => readAll(list(coll).filter((r) => r.id === id), read)[0];
      const l = landing({
        seed: 'c-seeded', plan: planFor({ seed: 'c-seeded', castId: `cast${casts++}`, spot, zone: 'near', hour: 12 }, species, false), spot, me, at: server.clock.now(), day: today(),
        record: find(RECORDS, recordId(species, me), readRecord), tackle: find(TACKLE, me, readTackle), crate: find(CRATES, crateId(today(), me), readCrate),
      })!;
      void db.batch(l.ops);
    },
  };
}
const mats = (p: Phone, who: string): number => ['kelp-frond', 'sea-fennel'].reduce((n, id) => n + p.kit.read.stock(who, id), 0);
const fishReceipts = (): string[] => server.docs(COLLECTIONS.receipts).map((d) => d.id).filter((id) => id.startsWith('grant.fish.')).toSorted();

const until = async (p: Phone): Promise<void> => { await p.chores.run(); await settle(); };

let a: Phone;
let b: Phone;
beforeEach(async () => {
  server = createFakeServer();
  casts = 0; shift = 0;
  const kits = seedCampaign(server, { content });
  [a, b] = [await phone(kits.a, ALDER.id), await phone(kits.b, BIRCH.id)];
  await settle();
});

describe('the crate', () => {
  it('six landings without a signal arrive as three grants, for both Kitbags, once', async () => {
    a.kit.client.setOnline(false);
    for (let i = 0; i < 6; i++) a.land();
    await until(a);
    expect(fishReceipts()).toEqual([]);
    a.kit.client.setOnline(true);
    await settle();
    await until(a);
    expect(fishReceipts()).toHaveLength(3);
    expect([mats(a, ALDER.id), mats(a, BIRCH.id)]).toEqual([5, 5]);
    // another phone of the same person, which never saw it happen
    const second = await phone(makeKit(server.client(ALDER), { content }), ALDER.id);
    await until(second);
    await until(a);
    expect(fishReceipts()).toHaveLength(3);
    expect([mats(second, ALDER.id), mats(b, BIRCH.id)]).toEqual([5, 5]);
    expect(readCrate(server.docs(CRATES)[0]!)!.settled).toEqual({ 1: true, 3: true, 6: true });
  });
  it('a grant that got through while the mark did not is a duplicate and gets its mark', async () => {
    a.land();
    await a.kit.rpg.grant({ mats: { 'sea-fennel': 1 }, xp: 5 }, `fish.${today()}.${ALDER.id}.1`, { to: 'each' });
    const before = mats(a, ALDER.id);
    await until(a);
    expect(mats(a, ALDER.id)).toBe(before);
    expect(readCrate(server.docs(CRATES)[0]!)!.settled).toEqual({ 1: true });
  });
  it('runs once at a time, and again for what came in meanwhile', async () => {
    a.land();
    const first = a.chores.run();
    a.land(); a.land();
    await Promise.all([first, a.chores.run(), a.chores.run()]);
    await settle();
    expect(fishReceipts()).toHaveLength(2);
    expect(mats(a, ALDER.id)).toBe(3);
  });
  it('the seventh landing adds to the book and to nothing else', async () => {
    for (let i = 0; i < 7; i++) a.land();
    await until(a);
    expect(mats(a, ALDER.id)).toBe(5);
    expect(readRecord(server.docs(RECORDS)[0]!)!.n).toBe(7);
  });
  it('both people fill their own, and each parcel is for both', async () => {
    a.land(); b.land();
    await until(a); await until(b);
    expect(fishReceipts()).toHaveLength(2);
    expect([mats(a, ALDER.id), mats(a, BIRCH.id)]).toEqual([2, 2]);
  });
  it('counts the day as a finished scene once, and the first landing ever as a first try', async () => {
    a.land(); await until(a);
    a.land(); a.land(); await until(a);
    const calls = a.kit.port.of('grantKey').map(([key, source]) => `${String(key)} ${String(source)}`);
    expect(calls.filter((c) => c.startsWith('quest.scene'))).toHaveLength(1);
    expect(calls.filter((c) => c.startsWith('first.try'))).toEqual(['first.try rpg-fishing']);
  });
  it('settled crates go after a week, open ones and the partner\'s stay', async () => {
    a.land(); b.land();
    await until(a);
    shift = 7;
    await until(a);
    expect(server.docs(CRATES)).toHaveLength(2);
    shift = 8;
    await until(a);
    expect(server.docs(CRATES).map((d) => d.id.split('.')[1])).toEqual([BIRCH.id]);
  });
});

describe('two hooks, one fish', () => {
  it('each phone claims its own half, once per spot', async () => {
    a.land(); await until(a);
    expect(a.kit.port.of('pairHalf')).toHaveLength(0);
    b.land(); await settle();
    await until(b); await until(a); await until(b);
    a.land('harbor-dab'); b.land('harbor-dab');
    await settle(); await until(a); await until(b);
    expect(a.kit.port.of('pairHalf')).toHaveLength(1);
    expect(b.kit.port.of('pairHalf')).toHaveLength(1);
    expect(server.docs(COLLECTIONS.receipts).filter((d) => d.id.startsWith('joint.')).map((d) => d.id)).toEqual(['joint.fishing.bollard-end']);
    expect([a.joints, b.joints]).toEqual([['bollard-end'], ['bollard-end']]);
  });
  it('waits for a signal and never asks for an oddity', async () => {
    a.land('odd-sock'); b.land('odd-sock');
    await settle(); await until(a);
    expect(a.kit.port.of('pairHalf')).toHaveLength(0);
    a.land(); b.land(); await settle();
    a.kit.client.setOnline(false);
    await until(a);
    expect(a.marks.has('joint.bollard-end')).toBe(false);
    a.kit.client.setOnline(true);
    await settle(); await until(a);
    expect(a.marks.has('joint.bollard-end')).toBe(true);
  });
});

describe('two phones without a signal', () => {
  it('agree afterwards on who was first, and nothing is lost', async () => {
    a.kit.client.setOnline(false); b.kit.client.setOnline(false);
    b.land('lamp-whiting');
    server.clock.advance(1000);
    a.land('lamp-whiting'); a.land('ferry-mullet');
    a.kit.client.setOnline(true); b.kit.client.setOnline(true);
    await settle();
    const rows = (p: Phone): (string | number)[][] => readAll(p.kit.client.db.list(RECORDS), readRecord).map((r) => [r.species, r.by, r.n, r.firstAt]).toSorted();
    expect(rows(a)).toEqual(rows(b));
    expect(rows(a)).toHaveLength(3);
    expect(rows(a).every((r) => r[2] === 1)).toBe(true);
  });
  it('the codex is mended from my own records', async () => {
    a.land('lamp-whiting');
    expect(a.kit.read.codex('fish')).toEqual({});
    a.chores.repairCodex(); await settle();
    expect(Object.keys(a.kit.read.codex('fish'))).toEqual(['lamp-whiting']);
    a.chores.repairCodex(); await settle();
    expect(a.kit.read.codex('fish')['lamp-whiting']).toMatchObject({ count: 1 });
  });
});
