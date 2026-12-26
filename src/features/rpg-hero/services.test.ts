import { describe, expect, it, vi } from 'vitest';
import { defaultOrders, loadIndex } from '@/kits/rpg-content';
import { RpgError } from '@/kits/rpg-save';
import { ALDER, BIRCH, createFakeServer, makeKit, seedCampaign, settle, xpForLevel } from '@/kits/rpg-save/testing';
import type { TestKit } from '@/kits/rpg-save/testing';
import { newDraft, type HeroDraft } from './draft';
import { offerFor } from './pair';
import { goWithMine, openKnack } from './settle';
import { buildFaults, buildFrom, giveMemento, mementoKey, swearIn, type SaveDeps } from './swearIn';

// a campaign needs a first chapter; the kit's fixture chapter is enough here
const index = await loadIndex(['fx0']);
const draft = (me: { id: string }, over: Partial<HeroDraft> = {}): HeroDraft => ({
  ...newDraft({ id: me.id, color: '#4F9D8F' }, 'u1', 1), name: ' Mo ', origin: 'sorter', temperaments: ['wry', 'sunny'], calling: 'whipcord',
  traits: { brawn: 1, finesse: 2, wits: 1, heart: 0 }, ...over,
});
const deps = (kit: TestKit, level = 1): SaveDeps =>
  ({ rpg: kit.rpg, moments: kit.rpgMoments, index, me: kit.read.me()!, level, seed: () => kit.read.campaign()?.seed });
const heroOf = (kit: TestKit, id: string) => kit.read.hero(id);

describe('signing the register', () => {
  it('refuses to build a Tender that is not finished', () => {
    expect(() => buildFrom(draft(ALDER, { calling: undefined }), index, 1)).toThrow(RangeError);
    for (const level of [1, 3, 12, 30]) expect(buildFaults(buildFrom(draft(ALDER), index, level), index, level)).toEqual([]);
  });

  it('creates the campaign, the Tender, the Orders and the Memento, once', async () => {
    const server = createFakeServer();
    const a = makeKit(server.client(ALDER), { content: index });
    await swearIn(deps(a), draft(ALDER));
    await settle();
    const h = heroOf(a, 'm-a')!;
    expect(h).toMatchObject({ name: 'Mo', calling: 'whipcord', origin: 'sorter', temperaments: ['wry', 'sunny'] });
    expect(h.skillIds).toHaveLength(3);
    expect(a.read.orders('m-a')).toEqual(defaultOrders(index, 'whipcord', 1));
    const items = a.read.items({ ownerId: 'm-a' });
    expect(items).toHaveLength(1);
    expect(h.equip.memento).toBe(items[0]!.uid);
    // the same tap again, as after an answer that got lost on the way
    await swearIn(deps(a), draft(ALDER, { name: 'Somebody Else' }));
    await settle();
    expect(heroOf(a, 'm-a')!.name).toBe('Mo');
    expect(a.read.items({ ownerId: 'm-a' })).toHaveLength(1);
    expect(new Set(a.port.of('feed').map(([line]) => JSON.stringify(line))).size).toBe(1);
    expect(a.port.of('grantKey').filter(([key]) => key === 'first.try').every(([, source]) => source === 'rpg-hero')).toBe(true);
  });

  it('works for both at the same time', async () => {
    const server = createFakeServer();
    const a = makeKit(server.client(ALDER), { content: index });
    const b = makeKit(server.client(BIRCH), { content: index });
    await Promise.all([swearIn(deps(a), draft(ALDER)), swearIn(deps(b), draft(BIRCH, { calling: 'breakwater', origin: 'clerk', name: 'Juniper' }))]);
    await settle();
    const camp = a.read.campaign()!;
    expect(b.read.campaign()).toEqual(camp);
    expect([camp.seats.a, camp.seats.b].sort()).toEqual(['m-a', 'm-b']);
    for (const kit of [a, b]) for (const id of ['m-a', 'm-b']) expect(heroOf(kit, id)?.equip.memento).toBeTruthy();
  });

  it('joins a party that is already under way at its level', async () => {
    const server = createFakeServer();
    const { b } = seedCampaign(server, { level: 12, heroes: 1, content: index });
    await swearIn(deps(b, 12), draft(BIRCH));
    await settle();
    expect(heroOf(b, 'm-b')!.knownSkillIds).toHaveLength(8);
    expect(heroOf(b, 'm-b')!.skillIds).toHaveLength(4);
  });

  it('is not undone by an errand that fails, and the sheet finishes the Memento', async () => {
    const quiet = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const server = createFakeServer();
    const a = makeKit(server.client(ALDER), { content: index });
    const d = deps(a);
    await swearIn({ ...d, rpg: { ...d.rpg, grant: () => Promise.reject(new RpgError('offline')) } }, draft(ALDER));
    expect(heroOf(a, 'm-a')!.equip.memento).toBeUndefined();
    await giveMemento(d, 'sorter');
    await giveMemento(d, 'sorter');
    await settle();
    expect(a.read.items({ ownerId: 'm-a' })).toHaveLength(1);
    expect(heroOf(a, 'm-a')!.equip.memento).toBeTruthy();
    expect(mementoKey('m-a')).toBe('origin.m-a');
    quiet.mockRestore();
  });

  it('keeps the draft when the first write is refused', async () => {
    const d = deps(makeKit(createFakeServer().client(ALDER), { content: index }));
    await expect(swearIn({ ...d, rpg: { ...d.rpg, createHero: () => Promise.reject(new RpgError('offline')) } }, draft(ALDER)))
      .rejects.toMatchObject({ reason: 'offline' });
  });
});

describe('settling a Knack', () => {
  const start = () => {
    const server = createFakeServer();
    const { a, b } = seedCampaign(server, { level: 8, content: index });
    const [one, two] = offerFor(index, { id: 'm-a', calling: 'breakwater' }, { id: 'm-b', calling: 'whipcord' }, 1, a.read.campaign()!.seed);
    const knackDeps = (kit: TestKit) => ({ rpg: kit.rpg, moments: kit.rpgMoments, index });
    return { a, b, one, two, knackDeps };
  };

  it('ends the same on both phones, with one line in the feed and one shared reward', async () => {
    const { a, b, one, two, knackDeps } = start();
    const picks = { a: one, b: two };
    const got = await Promise.all([openKnack(knackDeps(a), a.read.campaign()!, 8, picks), openKnack(knackDeps(b), b.read.campaign()!, 8, picks)]);
    await settle();
    expect(got[0]).toEqual(got[1]);
    const camp = a.read.campaign()!;
    expect(b.read.campaign()).toEqual(camp);
    expect(got[0]).toMatchObject({ how: 'coin', winner: camp.knacks[0], swayTo: camp.swayHeldBy });
    const lines = [...a.port.of('feed'), ...b.port.of('feed')].filter((x) => JSON.stringify(x).includes('knack'));
    expect(new Set(lines.map((x) => JSON.stringify(x))).size).toBe(1);
    // and once more, as after a reload
    await openKnack(knackDeps(a), camp, 8, picks);
    await settle();
    expect(a.read.campaign()!.knacks).toHaveLength(1);
  });

  it('leaves Sway alone when both picked the same', async () => {
    const { a, one, knackDeps } = start();
    expect(await openKnack(knackDeps(a), a.read.campaign()!, 8, { a: one, b: one })).toEqual({ winner: one, how: 'in-sync' });
    await settle();
    expect(a.read.campaign()).toMatchObject({ knacks: [one], swayHeldBy: null });
  });

  it('lets one go ahead, and a second envelope that comes late changes nothing', async () => {
    const { a, b, one, two, knackDeps } = start();
    const before = b.read.campaign()!;
    await goWithMine(knackDeps(a), 8, one, 'm-b');
    await settle();
    expect(b.read.campaign()).toMatchObject({ knacks: [one], swayHeldBy: 'm-b' });
    const late = await openKnack(knackDeps(b), { ...before, swayHeldBy: 'm-b' }, 8, { a: one, b: two });
    await settle();
    expect(late).toBe('elsewhere');
    expect(b.read.campaign()).toMatchObject({ knacks: [one], swayHeldBy: 'm-b' });
  });

  it('waits for the server', async () => {
    const { a, one, two, knackDeps } = start();
    const x = knackDeps(a);
    await expect(openKnack({ ...x, rpg: { ...x.rpg, pickKnack: () => Promise.reject(new RpgError('offline')) } }, a.read.campaign()!, 8, { a: one, b: two }))
      .rejects.toMatchObject({ reason: 'offline' });
    expect(xpForLevel(8)).toBe(425);
  });
});
