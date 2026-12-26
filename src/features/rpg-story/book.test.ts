import { describe, expect, it } from 'vitest';
import { loadIndex, manifest } from '@/kits/rpg-content';
import { COLLECTIONS } from '@/kits/rpg-save';
import type { Campaign, ExpeditionDoc, RunDoc } from '@/kits/rpg-save';
import { settle } from '@/kits/rpg-save/testing';
import type { FakeServer } from '@/kits/rpg-save/testing';
import type { SBeatOf } from './script';
import { checkBonus } from '@/kits/rpg-engine';
import { allBeats, resolvePull } from './script';
import type { Ref } from './book';
import { FESTIVALS, pagesOf } from './book';
import { finishStep, frayFinishes, freshPull, takeEnd } from './rules/pull';
import { castOf } from './rules/outcome';
import { settleVotes, crossMark } from './rules/vote';
import { walk } from './rules/walk';
import { CAST, SOLO, contextOf, page, scriptOf } from './testkit';
import { faultAt, phone, twoPhones } from './testing';
import type { Phone } from './testing';
import { FRAY } from './types';
import type { PageDoc } from './types';

const A = 'm-a';
const B = 'm-b';
const index = await loadIndex([...manifest.chapters.map((c) => c.id), 'fx0']);
const lookup = { get: <T,>(kind: string, id: string): T | undefined => index.get<T>(kind as 'scene', id), all: index.all };
const data = <T,>(server: FakeServer, coll: string, id: string): T => server.docs(coll).find((d) => d.id === id)!.data as T;
const campaign = (server: FakeServer): Campaign => data<Campaign>(server, COLLECTIONS.campaign, 'main');

async function start(p: Phone, sceneId: string, chapterId: string, kind: 'scene' | 'tieup' = 'scene', cast = CAST): Promise<Ref> {
  const runId = await p.kit.rpg.openRun({ kind, defId: sceneId, origin: { free: true }, returnTo: '/f/rpg-hub', together: kind === 'tieup' });
  await p.book.open({ chapterId, runId }, () => page({ runId, sceneId, chapterId, cast }));
  await settle();
  return { chapterId, runId };
}
const steps = (p: Phone, ref: Ref) => {
  const doc = p.book.page(ref)!;
  return walk(scriptOf(index, doc.sceneId), doc, contextOf(index, doc)).steps;
};
const fx = scriptOf(index, 'fx0-vote');
const ways = allBeats(fx).find((b) => b.id === 'ways') as SBeatOf<'crossroads'>;
const balance = allBeats(fx).find((b) => b.id === 'balance') as SBeatOf<'check'>;
const PIPS = { paws: 3, grit: 1, tether: 0 };

describe('a page', () => {
  it('names its heroes by their members, in seat order, and Fray by itself', () => {
    const ids = (heroes: 1 | 2): string[] | undefined => castOf(twoPhones(index, { heroes }).a.kit.read.snapshot(), checkBonus)?.map((h) => h.id);
    expect(ids(2)).toEqual([A, B]);
    expect(ids(1)).toEqual([A, FRAY]);
  });
  it('is made once, whoever opens it first', async () => {
    const { server, a, b } = twoPhones(index);
    const runId = await a.kit.rpg.openRun({ kind: 'scene', defId: 'fx0-fork', origin: { free: true }, returnTo: '/f/rpg-hub' });
    await settle();
    const ref = { chapterId: 'fx0', runId };
    await Promise.all([a.book.open(ref, () => page({ runId, openedBy: A })), b.book.open(ref, () => page({ runId, openedBy: B, facts: { f: 1 } }))]);
    await settle();
    expect(a.book.page(ref)).toEqual(b.book.page(ref));
    expect(server.docs(pagesOf('fx0'))).toHaveLength(1);
  });

  it('keeps the first of two picks, and tells the other phone it was not the one', async () => {
    const { a, b } = twoPhones(index);
    const ref = await start(a, 'fx0-fork', 'fx0');
    const pick = (id: string, by: string) => ({ beat: 'toll', visit: 0, pick: id, label: id, by, alternate: true });
    const [one, two] = await Promise.all([a.book.choose(ref, pick('pay', A)), b.book.choose(ref, pick('wait', B))]);
    await settle();
    expect([one.mine, two.mine].filter(Boolean)).toHaveLength(1);
    expect(a.book.page(ref)!.marks).toHaveLength(1);
    expect(b.book.page(ref)!.marks).toEqual(a.book.page(ref)!.marks);
    expect(a.book.lead()).toBe(a.book.page(ref)!.marks[0]!.k === 'choice' ? (one.mine ? A : B) : '');
  });

  it('refuses a page of a newer build', async () => {
    const { server, a } = twoPhones(index);
    const ref = await start(a, 'fx0-fork', 'fx0');
    server.put(pagesOf('fx0'), ref.runId, { ...a.book.page(ref)!, v: 2 });
    await settle();
    await expect(a.book.nod(ref, 'x', 0, A)).rejects.toMatchObject({ reason: 'needs-update' });
  });
});

describe('votes and dice', () => {
  const vote = (p: Phone, ref: Ref, one: string, two: string, current = false) => p.book.cross(ref, 'ways', 0, () => {
    const holder = p.book.campaign()!.swayHeldBy;
    const r = settleVotes({ pair: [A, B], picks: { [A]: one, [B]: two }, options: ways.options, holder, toss: 0, current });
    return r ? crossMark({ [A]: one, [B]: two }, ways.options, r) : undefined;
  });

  it('hands the Sway to the overruled one at once, and counts In Sync once', async () => {
    const { server, a, b } = twoPhones(index);
    const ref = await start(a, 'fx0-vote', 'fx0');
    const both = await Promise.all([vote(a, ref, 'high', 'low', true), vote(b, ref, 'high', 'low', true)]);
    await settle();
    expect(both.filter((w) => w.mine)).toHaveLength(1);
    expect(campaign(server).swayHeldBy).toBe(B);
    const next = await start(a, 'fx0-vote', 'fx0');
    await vote(b, next, 'high', 'low');
    await settle();
    expect(b.book.page(next)!.marks[0]).toMatchObject({ how: 'sway', plays: 'low', swayTo: A, swayDone: true });
    expect(campaign(server).swayHeldBy).toBe(A);
    const third = await start(a, 'fx0-vote', 'fx0');
    await Promise.all([vote(a, third, 'high', 'high'), vote(b, third, 'high', 'high')]);
    expect([...a.bumps, ...b.bumps]).toEqual(['rpg.insync']);
    expect(campaign(server).swayHeldBy).toBe(A);
  });

  it('makes one new round of two taps, and clears the nods', async () => {
    const { a, b } = twoPhones(index);
    const ref = await start(a, 'fx0-vote', 'fx0');
    await a.book.nod(ref, 'ways', 0, A);
    await settle();
    await Promise.all([a.book.talk(ref, 'ways', 0, 0, { [A]: 'high', [B]: 'low' }), b.book.talk(ref, 'ways', 0, 0, { [A]: 'high', [B]: 'low' })]);
    await settle();
    expect(b.book.page(ref)!.votes).toEqual({ 'ways#0': { round: 1, before: { [A]: 'high', [B]: 'low' } } });
  });

  it('rolls once, from the draft as it stands', async () => {
    const { a, b } = twoPhones(index);
    const ref = await start(a, 'fx0-vote', 'fx0');
    await Promise.all([a.book.volunteer(ref, { beat: 'balance', visit: 0, hero: A, by: A }), b.book.volunteer(ref, { beat: 'balance', visit: 0, hero: B, by: B })]);
    await settle();
    const hero = a.book.page(ref)!.draft!.hero;
    const helper = hero === A ? B : A;
    await b.book.editDraft(ref, 'balance', 0, (d) => ({ ...d, paw: helper }));
    const [one, two] = await Promise.all([a, b].map((p) => p.book.roll(ref, { beat: balance, visit: 0, pips: () => PIPS })));
    await settle();
    expect([one!.mine, two!.mine].filter(Boolean)).toHaveLength(1);
    const p = a.book.page(ref)!;
    expect([p.marks.length, p.draft]).toEqual([1, undefined]);
    expect(p.marks[0]).toMatchObject({ k: 'check', hero, paw: helper });
    expect((p.marks[0] as { dice: number[] }).dice).toHaveLength(3);
  });
});

/** Pulls both ends of a tie-up; `sway` also leaves a Sway to hand over. */
async function pulled(p: Phone, ref: Ref, o: { fray?: boolean } = {}): Promise<void> {
  const beat = allBeats(scriptOf(index, p.book.page(ref)!.sceneId)).find((b) => b.k === 'pull') as SBeatOf<'pull'>;
  const model = resolvePull(lookup, beat.pullId);
  const total = model.steps.length;
  const fresh = () => freshPull(beat.id, model, CAST);
  const at = 5;
  await p.book.editPull(ref, fresh, (x) => takeEnd(x, 0, A));
  if (!o.fray) await p.book.editPull(ref, fresh, (x) => takeEnd(x, 1, B));
  for (let step = 0; step < total; step++) {
    await p.book.editPull(ref, fresh, (x) => finishStep(x, 0, { me: A, step, picks: [], total, at }));
    if (!o.fray) await p.book.editPull(ref, fresh, (x) => finishStep(x, 1, { me: B, step, picks: [], total, at }));
  }
  if (o.fray) await p.book.editPull(ref, fresh, (x) => frayFinishes(x, 1, { total, at, partner: B }));
  await settle();
}

describe('finishing', () => {
  it('pays an ordinary scene once, however many phones finish it', async () => {
    const { server, a, b } = twoPhones(index);
    const ref = await start(a, 'fx0-hello', 'fx0');
    const [one, two] = await Promise.all([a, b].map((p) => p.book.finish(ref, { steps: steps(p, ref), present: [A, B] })));
    await settle();
    expect([one!.duplicate, two!.duplicate].sort()).toEqual([false, true]);
    expect(one!.xp).toBe(two!.xp);
    expect(data<RunDoc>(server, COLLECTIONS.runs, ref.runId)).toMatchObject({ status: 'done', outcome: { result: 'done' } });
    expect(a.book.page(ref)).toMatchObject({ took: [A, B] });
  });

  it('ties exactly one chapter at the knot, and pays both who pulled', async () => {
    const { server, a, b } = twoPhones(index);
    const ref = await start(a, 'ch0-tieup', 'ch0', 'tieup');
    await pulled(a, ref);
    const receipts = await Promise.all([a, b].map((p) => p.book.finish(ref, { steps: steps(p, ref), present: [A, B] })));
    await settle();
    expect(receipts[0]).toMatchObject({ took: [A, B], joint: true });
    expect(campaign(server)).toMatchObject({ linesTied: ['ch0'], chapterId: 'ch1' });
    expect(server.docs(COLLECTIONS.receipts).some((d) => d.id === `joint.run.${ref.runId}`)).toBe(true);
  });

  it('leaves the Sway with the partner Fray stood in for, and does not count that partner as present', async () => {
    const { server, a } = twoPhones(index);
    const ref = await start(a, 'ch0-tieup', 'ch0', 'tieup');
    await pulled(a, ref, { fray: true });
    const r = await a.book.finish(ref, { steps: steps(a, ref), present: [A] });
    await settle();
    expect(r).toMatchObject({ took: [A], joint: false });
    expect(campaign(server)).toMatchObject({ linesTied: ['ch0'], chapterId: 'ch1', swayHeldBy: B });
    expect(a.book.page(ref)!.pull!.swayDone).toBe(true);
  });

  it('withdraws when the chapter was tied from another run, and never ties the next one', async () => {
    const { server, a } = twoPhones(index);
    const one = await start(a, 'ch0-tieup', 'ch0', 'tieup');
    const two = await start(a, 'ch0-tieup', 'ch0', 'tieup');
    for (const ref of [one, two]) {
      await pulled(a, ref);
      await a.book.finish(ref, { steps: steps(a, ref), present: [A] });
      await settle();
    }
    expect(campaign(server)).toMatchObject({ linesTied: ['ch0'], chapterId: 'ch1' });
    expect(data<RunDoc>(server, COLLECTIONS.runs, two.runId).outcome?.result).toBe('withdrew');
  });

  it('writes the flags of an old scene into its own chapter', async () => {
    const { server, a } = twoPhones(index);
    const ref = await start(a, 'fx0-fork', 'fx0');
    const beat = allBeats(scriptOf(index, 'fx0-fork')).find((b) => b.id === 'toll') as SBeatOf<'choice'>;
    const option = beat.options.find((o) => o.set?.length)!;
    await a.book.choose(ref, { beat: 'toll', visit: 0, pick: option.id, label: option.label, by: A, alternate: true });
    await a.book.finish(ref, { steps: steps(a, ref), present: [A] });
    await settle();
    expect(data<{ flags: object }>(server, COLLECTIONS.flags, 'fx0').flags).toHaveProperty(option.set![0]!.flag);
    expect(server.docs(COLLECTIONS.flags).some((d) => d.id === 'ch0')).toBe(false);
  });

  it('can be closed between any two steps', async () => {
    const run = async (n: number, when: 'before' | 'after'): Promise<number> => {
      const { server, a, b } = twoPhones(index);
      const ref = await start(a, 'ch0-tieup', 'ch0', 'tieup');
      await pulled(a, ref, { fray: true });
      const fault = faultAt(n, when);
      const broken = phone(a.kit, fault.wrap);
      await broken.book.finish(ref, { steps: steps(broken, ref), present: [A] }).catch(() => undefined);
      await settle();
      const made = fault.calls();
      // the next to open it is the other phone
      await b.book.finish(ref, { steps: steps(b, ref), present: [B] });
      await settle();
      expect(campaign(server), `${when} call ${n}`).toMatchObject({ linesTied: ['ch0'], chapterId: 'ch1', swayHeldBy: B });
      expect(b.book.page(ref), `${when} call ${n}`).toMatchObject({ took: [A], pull: { swayDone: true } });
      expect(server.docs(COLLECTIONS.receipts).filter((d) => d.id === `run.${ref.runId}`)).toHaveLength(1);
      return made;
    };
    const calls = await run(99, 'before');
    expect(calls).toBeGreaterThanOrEqual(5);
    for (let n = 1; n <= calls; n++) for (const when of ['before', 'after'] as const) await run(n, when);
  }, 30_000);

  it('commits the pips of an expedition once', async () => {
    const { server, a, b } = twoPhones(index);
    const map = { finale: 'z', nodes: [{ id: 'n1', kind: 'scene', defId: 'fx0-vote', row: 0, lane: 0, next: [] }] };
    const e = {
      v: 1, id: 'x1', kind: 'story', chapterId: 'ch0', index: 0, level: 1, map, at: null, path: [], forkSince: 0, openRunId: 'r1', openNodeId: 'n1', paid: [],
      lastRouteWonBy: null, supplies: {}, paws: 3, grit: 1, tether: 2, buffs: ['straight-story'], status: 'active', startedBy: A, startedAt: 0,
    } as unknown as ExpeditionDoc;
    server.put(COLLECTIONS.expeditions, 'x1', e);
    server.put(COLLECTIONS.runs, 'r1', {
      v: 1, id: 'r1', kind: 'scene', defId: 'fx0-vote', level: 1, seedKey: 's', origin: { expeditionId: 'x1', nodeId: 'n1' }, returnTo: '/f/rpg-hub', status: 'open',
      together: false, openedBy: A, openedAt: 0, xpPct: 100,
    } satisfies RunDoc);
    await settle();
    const ref: Ref = { chapterId: 'ch0', runId: 'r1' };
    await a.book.open(ref, () => page({ runId: 'r1', sceneId: 'fx0-vote' }));
    await a.book.cross(ref, 'ways', 0, () => ({ k: 'cross', picks: { [A]: 'high', [B]: 'high' }, labels: { high: 'H' }, plays: 'high', how: 'in-sync' }));
    await a.book.volunteer(ref, { beat: 'balance', visit: 0, hero: A, by: A });
    await a.book.editDraft(ref, 'balance', 0, (d) => ({ ...d, paw: B, grit: 1 }));
    await a.book.roll(ref, { beat: balance, visit: 0, pips: () => ({ paws: 3, grit: 1, tether: 3 }) });
    await settle();
    const check = a.book.page(ref)!.marks[1] as Extract<PageDoc['marks'][number], { k: 'check' }>;
    expect(check).toMatchObject({ grit: 1, paw: B, bonus: 1 });
    await Promise.all([a, b].map((p) => p.book.finish(ref, { steps: steps(p, ref), present: [A, B] })));
    await b.book.finish(ref, { steps: steps(b, ref), present: [B] });
    await settle();
    expect(data<ExpeditionDoc>(server, COLLECTIONS.expeditions, 'x1')).toMatchObject({ paws: 2, tether: 3, grit: check.band === 'setback' ? 1 : 0, openRunId: null });
  });
});

describe('the party', () => {
  async function party(): Promise<{ server: FakeServer; a: Phone; b: Phone; ref: Ref }> {
    const two = twoPhones(index);
    const ref = await start(two.a, 'ch0-tieup', 'ch0', 'tieup');
    await pulled(two.a, ref);
    await two.a.book.finish(ref, { steps: steps(two.a, ref), present: [A, B] });
    await settle();
    return { ...two, ref };
  }

  it('keeps both toasts, also when they are written at the same moment', async () => {
    const { server, a, b, ref } = await party();
    await Promise.all([a.book.toast(ref, A, 'To Pim'), b.book.toast(ref, B, ' ')]);
    await settle();
    expect(data<{ toasts: object }>(server, FESTIVALS, 'ch0').toasts).toMatchObject({ [A]: { text: 'To Pim' }, [B]: { text: '' } });
  });

  it('names a star by offer, counter and yes; the chart has the last word', async () => {
    const { server, a, b, ref } = await party();
    await a.book.offerName(ref, null, A, 'Dry Socks');
    await settle();
    await b.book.offerName(ref, null, B, 'Wet Socks');
    await settle();
    expect(await a.book.settleName(ref, null, 'Wet Socks')).toBe('Wet Socks');
    await settle();
    expect(campaign(server).stars).toMatchObject([{ chapterId: 'ch0', name: 'Wet Socks' }]);
    // a late yes to another name finds that one already up
    expect(await b.book.settleName(ref, null, 'Dry Socks')).toBe('Wet Socks');
    expect(b.book.festival('ch0')!.star!.settled!.name).toBe('Wet Socks');
  });

  it('settles on the name that stands when the festival did not hear of it', async () => {
    const { a, b, ref } = await party();
    await b.kit.rpg.nameStar('ch0', 'From the Chart');
    await settle();
    await a.book.offerName(ref, null, A, 'Dry Socks');
    expect(await a.book.settleName(ref, null, 'Dry Socks')).toBe('From the Chart');
  });

  it('draws one name from the hat', async () => {
    const { a, b, ref } = await party();
    for (const [p, me, n] of [[a, A, 'One'], [b, B, 'Two'], [a, A, 'Three']] as const) { await p.book.offerName(ref, null, me, n); await settle(); }
    expect(['Two', 'Three']).toContain(await b.book.drawName(ref, null, CAST));
  });

  it('grants a parcel after the knot once for both', async () => {
    const { a, b, ref } = await party();
    const bundle = { mats: { 'spare-line': 2 } };
    const got = await Promise.all([a.book.parcelAfter(ref, 'gift', bundle), b.book.parcelAfter(ref, 'gift', bundle)]);
    expect(got.map((r) => r.duplicate).sort()).toEqual([false, true]);
    expect(Object.keys(got[0]!.mats).sort()).toEqual([A, B]);
  });
});

it('lets one Tender finish every fixture scene with Fray', async () => {
  const { server, a } = twoPhones(index, { heroes: 1 });
  const ref = await start(a, 'fx0-vote', 'fx0', 'scene', SOLO);
  await a.book.cross(ref, 'ways', 0, () => ({ k: 'cross', picks: { [A]: 'high' }, labels: { high: 'H' }, plays: 'high', how: 'solo' }));
  await a.book.volunteer(ref, { beat: 'balance', visit: 0, hero: 'fray', by: A });
  await a.book.roll(ref, { beat: balance, visit: 0, pips: () => ({ paws: 0, grit: 0, tether: 0 }) });
  const r = await a.book.finish(ref, { steps: steps(a, ref), present: [A] });
  expect(r.took).toEqual([A]);
  expect(campaign(server).swayHeldBy).toBeNull();
});
