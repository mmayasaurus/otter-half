// Two phones and the payouts between them, against the save kit's in-memory server.
import { beforeEach, describe, expect, it } from 'vitest';
import { loadIndex } from '@/kits/rpg-content';
import { RpgError } from '@/kits/rpg-save';
import { ALDER, BIRCH, createFakeServer, seedCampaign, settle } from '@/kits/rpg-save/testing';
import type { FakeServer, TestKit } from '@/kits/rpg-save/testing';
import { beginErrand, bring, chalkIn, closeVisit, fileAll, fileJob, handIn, pinPair, raiseFlags, refusalOf, stampPair, sumReceipts, swap, tickErrand } from './actions';
import type { Desk, Docs } from './actions';
import { drawPair, newBoard } from './draw';
import type { StepCtx } from './errands';
import { BOARD, PAIR } from './model';
import type { BoardDoc, Errand, PairDoc } from './model';
import { ctx, dayKey } from './testkit';

const content = await loadIndex(['ch0']);
let server: FakeServer;
let a: TestKit;
let b: TestKit;

/** `db.update` as the real one behaves: read, change, compare-and-set, up to five times. */
function docsOf(kit: TestKit): Docs {
  const { db } = kit.client;
  return {
    async update<T>(coll: string, id: string, fn: (cur: T | undefined) => T | undefined) {
      await db.load(coll);
      for (let tries = 0; ; tries++) {
        const cur = db.get<T>(coll, id);
        const next = fn(cur && structuredClone(cur.data));
        if (next === undefined) return cur;
        try {
          return await db.set(coll, id, next, { ifRev: cur?.rev ?? 0 });
        } catch (err) {
          if (tries >= 4 || (err as Error).name !== 'ConflictError') throw err;
        }
      }
    },
    merge: (coll, id, patch) => db.merge(coll, id, patch),
  };
}
const desk = (kit: TestKit): Desk => ({ rpg: kit.rpg, moments: kit.rpgMoments, links: kit.rpgLinks, docs: docsOf(kit), me: kit.client.member.id });
const doc = <T>(coll: string, id: string): T => server.docs(coll).find((d) => d.id === id)?.data as T;
const xp = (): number => a.read.campaign()!.partyXp;
const total = (kit: TestKit): number => Object.values(kit.read.materials()).reduce((n, x) => n + x, 0);

const errand: Errand = {
  id: 'ch0-q-x', chapterId: 'ch0', chapterIndex: 0, regionId: 'pebble-harbor', order: 0, title: 'Three Lines', blurb: '', requires: [], give: { xp: 15 },
  steps: [{ id: 'line', text: '', goal: { k: 'bring', materialId: 'spare-line', n: 3 } }, { id: 'scene', text: '', goal: { k: 'run', kind: 'scene', defId: 's1', who: 'either' } }],
};
const reads = (kit: TestKit): StepCtx => ({
  yarn: kit.read.yarn({ limit: 100 }), index: content, flagsOf: (id) => kit.read.flags(id), me: kit.client.member.id, partner: kit.read.partner(), waitsForPartner: true,
});

beforeEach(async () => {
  server = createFakeServer();
  ({ a, b } = seedCampaign(server, { content }));
  await settle();
});

describe('filing', () => {
  beforeEach(async () => {
    await chalkIn(desk(a), ctx(), 1);
    await settle();
  });
  it('pays five for the pair and the finds to whoever filed', async () => {
    const before = xp();
    const r = await fileJob(desk(a), 1, 1);
    await settle();
    expect(r).toMatchObject({ duplicate: false, xp: 5 });
    expect(xp()).toBe(before + 5);
    expect(total(a)).toBeGreaterThan(0);
    expect(total(b)).toBe(0);
    expect(doc<BoardDoc>(BOARD, ALDER.id)).toMatchObject({ filed: 1, seq: 4 });
    expect(doc<BoardDoc>(BOARD, ALDER.id).jobs.map((s) => s.seq)).toEqual([2, 3]);
    expect(b.read.campaign()!.partyXp).toBe(before + 5);
  });
  it('a double tap pays once', async () => {
    const before = xp();
    const both = await Promise.all([fileJob(desk(a), 1, 1), fileJob(desk(a), 1, 1)]);
    await settle();
    expect(both.filter((r) => !r.duplicate)).toHaveLength(1);
    expect(xp()).toBe(before + 5);
    expect(doc<BoardDoc>(BOARD, ALDER.id).filed).toBe(1);
  });
  it('an app closed after the payout finds the job, files it and pays nothing more', async () => {
    const before = xp();
    const cut: Desk = { ...desk(a), docs: { ...docsOf(a), update: () => Promise.reject(new Error('gone')) } };
    await expect(fileJob(cut, 2, 1)).rejects.toThrow('gone');
    expect(doc<BoardDoc>(BOARD, ALDER.id).jobs).toHaveLength(3);
    const again = await fileJob(desk(a), 2, 1);
    expect(again.duplicate).toBe(true);
    await settle();
    expect(xp()).toBe(before + 5);
    expect(doc<BoardDoc>(BOARD, ALDER.id).jobs.map((s) => s.seq)).toEqual([1, 3]);
  });
  it('stamps the lot, adds it up, and stops kindly without a signal', async () => {
    const before = xp();
    const pile = await fileAll(desk(a), [1, 2, 3], () => 1);
    await settle();
    expect(pile.receipts).toHaveLength(3);
    expect(sumReceipts(pile.receipts)).toMatchObject({ xp: 15, duplicate: false });
    expect(Object.values(sumReceipts(pile.receipts)!.mats[ALDER.id]!).reduce((n, x) => n + x, 0)).toBe(total(a));
    expect(xp()).toBe(before + 15);
    expect(sumReceipts([])).toBeNull();
    await chalkIn(desk(a), ctx(1), 1);
    a.client.setOnline(false);
    const none = await fileAll(desk(a), [4, 5], () => 1);
    expect(none.receipts).toEqual([]);
    expect(refusalOf(none.error)).toBe('offline');
    a.client.setOnline(true);
    await settle();
    expect(doc<BoardDoc>(BOARD, ALDER.id).jobs).toHaveLength(3);
  });
  it('the first job ever is a first', async () => {
    await fileJob(desk(a), 1, 1);
    await settle();
    expect(a.port.of('grantKey').map((c) => c[0])).toEqual(['first.try']);
    expect(a.port.of('notice')).toEqual([]);
    expect(a.port.of('feed')).toEqual([]);
  });
  it('two devices chalk in the same three', async () => {
    const was = doc<BoardDoc>(BOARD, ALDER.id);
    await chalkIn(desk(a), ctx(), 1);
    expect(doc(BOARD, ALDER.id)).toEqual(was);
    await Promise.all([chalkIn(desk(a), ctx(1), 1), chalkIn(desk(a), ctx(1), 1)]);
    expect(doc<BoardDoc>(BOARD, ALDER.id).jobs).toHaveLength(6);
  });
  it('swaps once', async () => {
    expect(await swap(desk(a), 1, ctx())).toBe(true);
    expect(await swap(desk(a), 2, ctx())).toBe(false);
    expect(doc<BoardDoc>(BOARD, ALDER.id).jobs.map((s) => s.seq)).toEqual([2, 3, 4]);
  });
});

describe('the pair form', () => {
  const form = drawPair(undefined, ctx())!;
  it('both pin it, both stamp it: one form, paid once to each', async () => {
    await Promise.all([pinPair(desk(a), form, dayKey(0)), pinPair(desk(b), form, dayKey(0))]);
    await settle();
    const before = xp();
    const i = { level: 1, today: dayKey(0), at: 5 };
    const got = await Promise.all([stampPair(desk(a), form, i), stampPair(desk(b), form, i)]);
    await settle();
    expect(got.filter((r) => !r.duplicate)).toHaveLength(1);
    expect(xp()).toBe(before + 5);
    expect(total(a)).toBeGreaterThan(0);
    expect(total(b)).toBeGreaterThan(0);
    expect(doc<PairDoc>(PAIR, 'now')).toMatchObject({ n: 1, filed: { day: dayKey(0) } });
    for (const kit of [a, b]) expect(new Set(kit.port.of('pairHalf').map((c) => c[0]))).toEqual(new Set(['job.1']));
  });
  it('the next one waits for a new day, and an open one is never replaced', async () => {
    await pinPair(desk(a), form, dayKey(0));
    const next = drawPair(form, ctx(1))!;
    await pinPair(desk(a), next, dayKey(1));
    expect(doc<PairDoc>(PAIR, 'now').n).toBe(1);
    await stampPair(desk(a), form, { level: 1, today: dayKey(0), at: 5 });
    await pinPair(desk(b), next, dayKey(0));
    expect(doc<PairDoc>(PAIR, 'now').n).toBe(1);
    await pinPair(desk(b), next, dayKey(1));
    await settle();
    expect(doc<PairDoc>(PAIR, 'now')).toMatchObject({ n: 2, filed: null });
  });
  it('a withdrawn form may go without a stamp', async () => {
    await pinPair(desk(a), form, dayKey(0));
    await pinPair(desk(a), drawPair(form, ctx())!, dayKey(0), true);
    expect(doc<PairDoc>(PAIR, 'now').n).toBe(2);
  });
});

describe('errands', () => {
  const rope = (kit: TestKit): number => kit.read.materials()['spare-line'] ?? 0;
  const quest = (kit: TestKit) => kit.read.quest(errand.id)!;
  beforeEach(async () => {
    for (const kit of [a, b]) await kit.rpg.grant({ mats: { 'spare-line': 4 } }, `seed-${kit.client.member.id}`, { to: kit.client.member.id });
    await beginErrand(desk(a), errand.id);
    await settle();
  });
  it('is open for both once either says yes', () => {
    expect(quest(b)).toMatchObject({ state: 'active', steps: { start: { by: ALDER.id } } });
  });
  it('two taps on a "bring" step take from one of the two', async () => {
    const got = await Promise.all([bring(desk(a), errand, 'line'), bring(desk(b), errand, 'line')]);
    await settle();
    expect(got).toEqual([true, true]);
    expect(rope(a) + rope(b)).toBe(5);
    expect(quest(a).steps['line']).toBeDefined();
  });
  it('says so when there is not enough', async () => {
    await a.rpg.spendMaterials({ 'spare-line': 3 }, 'elsewhere');
    expect(await bring(desk(a), errand, 'line')).toBe(false);
    expect(quest(a).steps['line']).toBeUndefined();
  });
  it('ticks from the Yarn, hands in once, and both find it settled', async () => {
    await bring(desk(b), errand, 'line');
    await settle();
    expect(await tickErrand(desk(a), errand, quest(a), reads(a), true)).toBeNull();
    server.clock.advance(1000);
    await a.rpg.say({ by: ALDER.id, kind: 'run.scene', chapterId: 'ch0', data: { defId: 's1', result: 'cleared' } });
    await settle();
    expect(await tickErrand(desk(b), errand, quest(b), reads(b), true)).toBe('scene');
    await settle();
    const before = xp();
    const got = await Promise.all([handIn(desk(a), errand, quest(a), (by) => `by ${by}`), handIn(desk(b), errand, quest(b), (by) => `by ${by}`)]);
    await settle();
    expect(got.filter((r) => !r.duplicate)).toHaveLength(1);
    expect(xp()).toBe(before + 15);
    expect(quest(a).state).toBe('done');
    expect([...a.port.of('feed'), ...b.port.of('feed')]).toEqual([[expect.objectContaining({ line: 'by both', dedupeKey: 'rpg.side.ch0-q-x', weight: 1 })]]);
    expect(b.read.yarn({ limit: 50 }).filter((y) => y.kind === 'errand')).toMatchObject([{ by: 'both', data: { questId: errand.id, title: 'Three Lines' } }]);
  });
  it('pays a step of its own before it ticks it, and only with a signal', async () => {
    const gift: Errand = { ...errand, id: 'ch0-q-gift', steps: [{ id: 'one', text: '', goal: { k: 'done' }, onDone: { mats: { 'sea-fennel': 2 } } }] };
    await beginErrand(desk(a), gift.id);
    const at = () => a.read.quest(gift.id)!;
    expect(await tickErrand(desk(a), gift, at(), reads(a), false)).toBeNull();
    expect(await tickErrand(desk(a), gift, at(), reads(a), true)).toBe('one');
    await settle();
    expect(b.read.materials()['sea-fennel']).toBe(2);
  });
});

describe('flags', () => {
  const ids = ['tend.pebble-harbor.ch0-t-ladder.1', 'tend.greenhush.ch1-t-year-ten.1'];
  it('two phones raise the same two, with one quiet line for each partner at most', async () => {
    await Promise.all([raiseFlags(desk(a), ids, () => 'x'), raiseFlags(desk(b), ids, () => 'x')]);
    await settle();
    expect(a.read.quests().map((q) => q.questId).toSorted()).toEqual(ids.toSorted());
    for (const kit of [a, b]) expect(kit.port.of('notice').length).toBeLessThanOrEqual(1);
    await raiseFlags(desk(a), [], () => 'x');
    expect(a.port.of('notice').length).toBeLessThanOrEqual(1);
  });
  it('a visit clears it for both and pays both, unless the scene already did', async () => {
    await raiseFlags(desk(a), ids, () => 'x');
    await settle();
    const [one, two] = ids.map((id) => b.read.quest(id)!);
    const entry = { id: 'y', at: 1, by: BIRCH.id, kind: 'run.scene', chapterId: 'ch0', data: {} };
    const empty = await b.rpg.grant({ xp: 8 }, 'scene-1');
    expect(await closeVisit(desk(b), one!, entry, empty, 1)).toMatchObject({ duplicate: false });
    await settle();
    expect(a.read.quest(ids[0]!)!.state).toBe('done');
    expect(total(a)).toBeGreaterThan(0);
    expect(total(b)).toBeGreaterThan(0);
    const rich = await b.rpg.grant({ mats: { 'spare-line': 1 } }, 'scene-2');
    expect(await closeVisit(desk(b), two!, entry, rich, 1)).toBeNull();
    expect(await closeVisit(desk(a), two!, entry, null, 1)).toBeNull();
    expect(b.read.quest(ids[1]!)!.state).toBe('done');
  });
});

it('names a refusal and throws on a fault', () => {
  expect(refusalOf(new RpgError('stale'))).toBe('stale');
  expect(() => refusalOf(new TypeError('x'))).toThrow('x');
  expect(newBoard('m', dayKey(0))).toMatchObject({ seq: 1 });
});
