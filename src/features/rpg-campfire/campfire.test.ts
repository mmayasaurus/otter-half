// Two phones, one fire: every rule about who writes what, once.
import { beforeEach, describe, expect, it } from 'vitest';
import { ApiError, OfflineError } from '@/core/sdk';
import { ALDER, BIRCH, createFakeServer, seedCampaign, settle } from '@/kits/rpg-save/testing';
import type { FakeServer, TestKit } from '@/kits/rpg-save/testing';
import type { ExpeditionDoc, RunDoc, YarnDoc } from '@/kits/rpg-save';
import { createCampfire } from './campfire';
import type { Campfire } from './campfire';
import { SPARKS } from './content/sparks';
import { EMBERS } from './content/embers';
import { FALLBACK_CAMP } from './content/lines';
import type { DealInput } from './deal';
import { sayNames } from './say';
import { ANSWERS, DRAFTS, NIGHTS } from './types';
import type { AnswerDoc, NightDoc, Stance } from './types';

const RUN = 'run-1';
const EXP = 'x-ch-fx-0';
const seats = { a: ALDER.id, b: BIRCH.id };
const stances: Record<'a' | 'b', Stance> = { a: 'steady', b: 'bold' };
const hasBuff = (): boolean => true;

let s: FakeServer;
let a: TestKit;
let b: TestKit;
let fa: Campfire;
let fb: Campfire;

const fire = (k: TestKit): Campfire => createCampfire({
  db: k.env.db, now: k.env.now, newId: k.env.newId, me: () => k.client.member.id, rpg: k.rpg, moments: k.rpgMoments,
});
const deal = (f: () => Campfire, runId = RUN) => (): DealInput => ({
  seed: 'c-seeded', runId, kind: 'camp', now: s.clock.now(), chapterId: 'ch-fx', regionId: 'pebble-harbor',
  camp: { ...FALLBACK_CAMP, banter: [{ id: 'q', temps: {}, lines: [{ who: 'a', text: 'Quiet, {b}.' }] }] },
  heroes: { a: { name: 'Alder', temps: [] }, b: { name: 'Birch', temps: [] } }, fray: null, frayBanter: [],
  past: f().nights().filter((n) => n.runId !== runId), answers: f().answers(), depth: 'embers', flag: () => undefined, lodgers: [], prompts: [...SPARKS, ...EMBERS], say: sayNames,
});
const run = (): RunDoc => a.env.db.get<RunDoc>('rpg-save.runs', RUN)!.data;
const exp = (): ExpeditionDoc => s.docs('rpg-save.expeditions')[0]!.data as ExpeditionDoc;
const night = (id = RUN): NightDoc => s.docs(NIGHTS).find((d) => d.id === id)!.data as NightDoc;
const answers = (): AnswerDoc[] => s.docs(ANSWERS).map((d) => d.data as AnswerDoc);
const yarn = (kind: string): YarnDoc[] => s.docs('rpg-save.yarn').map((d) => d.data as YarnDoc).filter((y) => y.kind === kind);
const words = (text: string) => ({ text, extra: null, choice: null });

/** A camp on the path, open for both. */
function camp(id = RUN): void {
  const e = exp();
  const nodeId = e.map.nodes[0]!.id;
  s.put('rpg-save.runs', id, {
    v: 1, id, kind: 'camp', defId: 'fx-camp', level: 1, seedKey: `c-seeded|run:${id}`, origin: { expeditionId: EXP, nodeId }, returnTo: '/f/rpg-expedition',
    status: 'open', together: false, openedBy: ALDER.id, openedAt: s.clock.now(), xpPct: 100,
  } satisfies RunDoc);
  s.put('rpg-save.expeditions', EXP, { ...e, openRunId: id, openNodeId: nodeId, paws: 1 });
}
async function dealt(): Promise<NightDoc> {
  const n = await fa.ensureNight(RUN, deal(() => fa));
  await settle();
  return n;
}
async function bothSealed(): Promise<void> {
  const n = await dealt();
  await fa.seal(n, words('from Alder'));
  await fb.seal(n, words('from Birch'));
  await settle();
}

beforeEach(() => {
  s = createFakeServer();
  ({ a, b } = seedCampaign(s, { expedition: true }));
  fa = fire(a);
  fb = fire(b);
  camp();
});

describe('the night', () => {
  it('two phones at once make one', async () => {
    const [x, y] = await Promise.all([fa.ensureNight(RUN, deal(() => fa)), fb.ensureNight(RUN, deal(() => fb))]);
    await settle();
    expect(x).toEqual(y);
    expect(s.docs(NIGHTS)).toHaveLength(1);
    s.clock.advance(1000);
    expect(await fb.ensureNight(RUN, () => { throw new Error('dealt twice'); })).toEqual(night());
  });

  it('cannot be dealt out of range, and says so', async () => {
    a.client.setOnline(false);
    await expect(fa.ensureNight(RUN, deal(() => fa))).rejects.toBeInstanceOf(OfflineError);
    a.client.setOnline(true);
    await fa.ensureNight(RUN, deal(() => fa));
    expect(s.docs(NIGHTS)).toHaveLength(1);
  });

  it('settles once, whoever writes first; a filled-in side changes once', async () => {
    await dealt();
    await Promise.all([
      fa.settle(RUN, { picks: { a: 'cook' }, stances }),
      fb.settle(RUN, { picks: { a: 'cook', b: 'tale' }, stances }),
    ]);
    await settle();
    const first = night().camp!;
    expect(first.a).toEqual({ action: 'cook', by: 'self' });
    await fb.settle(RUN, { picks: { b: 'mend' }, stances });
    expect(night().camp).toEqual(first);
    // Alder's went in first, so Birch's side is the usual job and can still be spoken for
    expect(first.b.by).toBe('stance');
    await fb.speakUp(RUN, 'b', 'tale');
    await fb.speakUp(RUN, 'b', 'mend');
    await fa.speakUp(RUN, 'a', 'mend');
    await settle();
    expect(night().camp).toMatchObject({ a: { action: 'cook' }, b: { action: 'tale', by: 'self' }, comboId: 'cook+tale' });
  });

  it('a night from a newer build is left alone', async () => {
    await dealt();
    s.put(NIGHTS, RUN, { ...night(), v: 2 });
    await fa.settle(RUN, { picks: { a: 'cook' }, stances });
    await fa.swap(RUN, deal(() => fa));
    expect(night().camp).toBeUndefined();
    expect(night().setAside).toEqual([]);
  });
});

describe('the Kettle', () => {
  it('changes its mind twice at most, for both phones, and never after an answer', async () => {
    const first = (await dealt()).prompt.id;
    await fa.swap(RUN, deal(() => fa));
    await settle();
    await fb.swap(RUN, deal(() => fb));
    await settle();
    await fa.swap(RUN, deal(() => fa));
    expect(night().setAside).toHaveLength(2);
    expect(new Set([first, ...night().setAside, night().prompt.id]).size).toBe(3);

    s.put(NIGHTS, 'run-2', { ...night(), runId: 'run-2', setAside: [] });
    await fb.seal(night('run-2'), words('in already'));
    await settle();
    await fa.swap('run-2', deal(() => fa, 'run-2'));
    expect(night('run-2').setAside).toEqual([]);
  });

  it('a draft is private, survives, and goes when the answer is in', async () => {
    const n = await dealt();
    await fa.saveDraft(RUN, { promptId: n.prompt.id, text: 'half a' });
    await fa.saveDraft(RUN, { promptId: n.prompt.id, text: 'half a thought' });
    await settle();
    expect(s.docs(DRAFTS)).toHaveLength(1);
    expect(fa.draftOf(RUN)?.text).toBe('half a thought');
    expect(fb.draftOf(RUN)).toBeUndefined();
    expect(b.env.db.list(DRAFTS)).toHaveLength(0);
    await fa.seal(n, words('a thought'));
    expect(fa.draftOf(RUN)).toBeUndefined();
  });

  it('takes an answer back until the other one is in', async () => {
    const n = await dealt();
    await fa.seal(n, words('mine'));
    await settle();
    expect(await fa.unseal(RUN, { promptId: n.prompt.id, text: 'mine' })).toBe(true);
    await settle();
    expect(answers()).toEqual([]);
    expect(fa.draftOf(RUN)?.text).toBe('mine');
    await fa.seal(n, words('mine, again'));
    await fb.seal(n, words('theirs'));
    await settle();
    expect(await fa.unseal(RUN, { promptId: n.prompt.id, text: '' })).toBe(false);
    expect(answers()).toHaveLength(2);
  });

  it('an answer written out of range arrives later', async () => {
    const n = await dealt();
    a.client.setOnline(false);
    await fa.seal(n, words('from the tunnel'));
    expect(fa.pair(RUN).mine?.text).toBe('from the tunnel');
    expect(answers()).toEqual([]);
    a.client.setOnline(true);
    await settle();
    expect(answers().map((x) => x.text)).toEqual(['from the tunnel']);
  });

  it('lifts once: one phone counts, one line in the Yarn, half a Pearl each', async () => {
    await bothSealed();
    const won = await Promise.all([fa.liftLid(RUN), fb.liftLid(RUN)]);
    await settle();
    expect(won.filter(Boolean)).toHaveLength(1);
    expect(night().lidAt).toBe(s.clock.now());
    expect(await fb.liftLid(RUN)).toBe(false);
    expect(yarn('kettle.answered')).toHaveLength(1);
    expect(yarn('kettle.answered')[0]).toMatchObject({ by: 'both', data: { runId: RUN, prompt: night().prompt.id } });
    const counted = [...a.port.of('mirrorStat'), ...b.port.of('mirrorStat')].filter(([id]) => id === 'rpg.kettle');
    expect(counted).toHaveLength(1);

    // the reward half belongs to the finished stop
    s.put('rpg-save.runs', RUN, { ...run(), status: 'done', doneAt: s.clock.now() });
    await fa.look(RUN);
    await fa.look(RUN);
    await fb.look(RUN);
    for (const k of [a, b]) {
      const pairs = k.port.of('pairHalf').map(([id]) => id);
      expect(new Set(pairs).size).toBe(1);
      expect(String(pairs[0])).toContain(`run.${RUN}`);
    }
    expect(answers().every((x) => x.seenAt !== undefined)).toBe(true);
  });

  it('burning: both have read it, then my words go; keeping: only both', async () => {
    await bothSealed();
    await fa.look(RUN);
    await fa.keep(RUN, 'burn');
    await settle();
    await fa.tidy();
    expect(answers().find((x) => x.memberId === ALDER.id)!.text).toBe('from Alder');
    await fb.look(RUN);
    await fb.keep(RUN, 'keep');
    await settle();
    await fb.tidy();
    expect(answers().find((x) => x.memberId === ALDER.id)!.text).toBe('from Alder');
    await fa.tidy();
    await settle();
    expect(answers().map((x) => x.text).sort()).toEqual(['', 'from Birch']);
    await fa.keep(RUN, 'keep');
    expect(answers().find((x) => x.memberId === ALDER.id)!.keep).toBe('burn');
  });

  it('tells once, only when asked', async () => {
    const n = await dealt();
    await fa.tell(RUN);
    await fa.seal(n, words('hello'));
    await fa.liftLid(RUN);
    expect(a.port.of('notice')).toHaveLength(0);
    await fa.tell(RUN);
    await fa.tell(RUN);
    expect(a.port.of('notice')).toHaveLength(1);
    expect(JSON.stringify(a.port.of('notice'))).toContain(`/f/rpg-campfire/r/${RUN}`);
    expect(JSON.stringify(a.port.of('notice'))).not.toContain('hello');
  });
});

describe('banking', () => {
  it('two phones: one grant, one log line, Paws back', async () => {
    await dealt();
    await fa.settle(RUN, { picks: { a: 'cook', b: 'tale' }, stances });
    await settle();
    const [x, y] = await Promise.all([fa.bank(run(), seats, { picks: {}, stances, hasBuff }), fb.bank(run(), seats, { picks: {}, stances, hasBuff })]);
    await settle();
    expect([x.receipt.duplicate, y.receipt.duplicate].sort()).toEqual([false, true]);
    expect(x.receipt.joint && y.receipt.joint).toBe(true);
    expect(exp()).toMatchObject({ paws: 3, tether: 2, buffs: ['warm-supper'], openRunId: null });
    expect(yarn('run.camp')).toHaveLength(1);
    expect(yarn('run.camp')[0]!.data).toMatchObject({ combo: 'cook+tale', runId: RUN });
    expect(run().status).toBe('done');
    await fa.collect(RUN, x.receipt);
    await fb.collect(RUN, y.receipt);
    await fb.collect(RUN, y.receipt);
    for (const k of [a, b]) expect(new Set(k.port.of('pairHalf').map(([id]) => id)).size).toBe(1);
  });

  it('a lid that lifted before the fire is banked never stands in its way, and each half is still paid once', async () => {
    await bothSealed();
    await fa.settle(RUN, { picks: { a: 'cook', b: 'tale' }, stances });
    await settle();
    await fa.liftLid(RUN);
    expect(await fa.look(RUN)).toBeNull();
    expect(await fb.look(RUN)).toBeNull();
    await settle();
    const { receipt } = await fa.bank(run(), seats, { picks: {}, stances, hasBuff });
    await settle();
    expect(receipt).toMatchObject({ joint: true, duplicate: false });
    expect(run().status).toBe('done');
    for (const [f, k] of [[fa, a], [fb, b]] as const) {
      await f.collect(RUN, receipt);
      await f.look(RUN);
      expect(new Set(k.port.of('pairHalf').map(([id]) => id))).toEqual(new Set([`run.${RUN}`]));
    }
  });

  it('two answers make an evening of two even when one of them did the camp alone', async () => {
    await bothSealed();
    const { receipt } = await fa.bank(run(), seats, { picks: {}, stances, hasBuff });
    await settle();
    expect(receipt.joint).toBe(false);
    await fa.collect(RUN, receipt);
    await fb.collect(RUN, receipt);
    for (const k of [a, b]) expect(k.port.of('pairHalf').length).toBeGreaterThan(0);
  });

  it('nobody chose: the usual jobs, still paid, and only the one who banked took part', async () => {
    await dealt();
    const { receipt, gains } = await fa.bank(run(), seats, { picks: {}, stances, hasBuff });
    expect(receipt).toMatchObject({ joint: false, took: [ALDER.id] });
    expect(night().camp).toMatchObject({ a: { by: 'stance' }, b: { by: 'stance' } });
    expect(gains.at(-1)).toEqual({ k: 'paws', n: 3 });
    expect(exp().at).not.toBeNull();
  });

  it('without a night only the Paws come back', async () => {
    const { gains } = await fa.bank(run(), seats, { picks: {}, stances, hasBuff });
    expect(gains).toEqual([{ k: 'paws', n: 3 }]);
    expect(exp()).toMatchObject({ paws: 3, tether: 0, buffs: [] });
  });

  it('the other phone banks between my look and my write', async () => {
    await dealt();
    s.intercept((ops, by) => {
      if (by !== BIRCH.id || !ops.some((o) => o.coll === 'rpg-save.runs')) return;
      s.intercept(null);
      s.put('rpg-save.expeditions', EXP, { ...exp(), tether: 5 });
    });
    const { receipt } = await fb.bank(run(), seats, { picks: { b: 'tale' }, stances, hasBuff });
    await settle();
    expect(receipt.duplicate).toBe(false);
    expect(run().status).toBe('done');
    expect(exp().tether).toBeLessThanOrEqual(5);
  });

  it('out of range nothing is half done', async () => {
    await dealt();
    a.client.setOnline(false);
    await expect(fa.bank(run(), seats, { picks: { a: 'cook' }, stances, hasBuff })).rejects.toThrow();
    a.client.setOnline(true);
    await settle();
    expect(run().status).toBe('open');
    await fa.bank(run(), seats, { picks: { a: 'cook' }, stances, hasBuff });
    expect(run().status).toBe('done');
  });

  it('a run nobody knows is refused with a reason', async () => {
    await expect(fa.bank({ ...run(), id: 'gone' }, seats, { picks: {}, stances, hasBuff })).rejects.toMatchObject({ reason: 'not-found' });
    expect(ApiError).toBeDefined();
  });

  it('the Kettle goes on after the bank, and the Pearl half is the same one', async () => {
    const n = await dealt();
    await fa.settle(RUN, { picks: { a: 'cook', b: 'tale' }, stances });
    const { receipt } = await fa.bank(run(), seats, { picks: {}, stances, hasBuff });
    await fa.collect(RUN, receipt);
    const before = a.port.of('pairHalf').map(([id]) => id);
    await fa.seal(n, words('later'));
    await settle();
    await fb.seal(n, words('later still'));
    await settle();
    expect(await fb.liftLid(RUN)).toBe(true);
    await fa.look(RUN);
    expect(new Set([...before, ...a.port.of('pairHalf').map(([id]) => id)]).size).toBe(1);
  });
});
