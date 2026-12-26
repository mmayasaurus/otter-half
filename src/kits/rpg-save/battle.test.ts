import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ENGINE_V, isLegal, resolveVolley } from '@/kits/rpg-engine';
import type { Action } from '@/kits/rpg-engine';
import { COLLECTIONS, FRAY_ID, RESOLVE_YIELD_MS } from './constants';
import { playExchange } from './driver';
import type { DriverCore } from './driver';
import { RpgError } from './errors';
import { DEFAULT_ORDERS } from './party';
import { createFakeServer, seedCampaign, settle, testContent } from './testing';
import type { FakeServer, TestKit } from './testing';
import type { AssistsDoc, OrdersDoc, ReceiptDoc, RunDoc } from './types';

let s: FakeServer;
let a: TestKit;
let b: TestKit;
let da: DriverCore;
let db: DriverCore;
let runId = '';

const run = (): RunDoc => s.docs(COLLECTIONS.runs).find((d) => d.id === runId)!.data as RunDoc;
const guard = (seat: 'a' | 'b'): Action => ({ use: 'guard', targets: [seat] });
const basic = (): Action => ({ use: 'basic', targets: [run().battle!.state.units.find((u) => u.side === 'foe' && !u.settled)!.uid] });
const reason = (p: Promise<unknown>): Promise<string> => p.then(() => 'resolved', (e: unknown) => (e instanceof RpgError ? e.reason : String(e)));
const runWrites = (): { by: string; ok: boolean }[] =>
  s.log.filter((l) => l.ops.some((op) => op.coll === COLLECTIONS.runs)).map(({ by, ok }) => ({ by, ok }));

async function fight(o: { heroes?: 1 | 2; defId?: string; bDrives?: boolean; online?: boolean } = {}): Promise<void> {
  s = createFakeServer();
  ({ a, b } = seedCampaign(s, { heroes: o.heroes ?? 2 }));
  if (o.online === false) b.client.setOnline(false);
  runId = await a.rpg.openRun({ kind: 'untangle', defId: o.defId ?? 'fx-old-grudge', origin: { free: true }, returnTo: '/' });
  da = a.driver(runId);
  db = b.driver(runId);
  await settle();
  da.start();
  if (o.bDrives !== false) db.start();
  await settle();
  s.log.length = 0;
}
const both = (): void => { for (const k of [a, b]) k.enterRun(runId); };

describe('two phones, one fight', () => {
  beforeEach(() => fight());

  it('starts it once, whoever comes first', async () => {
    expect(run().battle).toMatchObject({ round: 1, phase: 'plan', exchanges: 0, real: [] });
    expect(da.view().status).toBe('plan');
    expect(db.view().run).toEqual(da.view().run);
  });

  it('live: both seal at once, one exchange is written, both phones read the same', async () => {
    both();
    expect(da.view()).toMatchObject({ tempo: 'live', maxActions: 1 });
    await Promise.all([da.lock({ actions: [basic()] }), db.lock({ actions: [guard('b')] })]);
    await settle();
    s.clock.advance(RESOLVE_YIELD_MS + 50);
    await settle();
    expect(run().battle).toMatchObject({ round: 2, exchanges: 1, tempo: 'live', real: ['m-a', 'm-b'] });
    expect(runWrites().filter((w) => w.ok)).toHaveLength(1);
    expect(runWrites().length).toBeLessThanOrEqual(2);
    expect(da.view().run).toEqual(db.view().run);
    expect(da.view().eventsToPlay).toEqual(run().battle!.lastEvents);
    expect(da.view().playingFrom).toBe(1);
    da.ackPlayed(2);
    expect(da.view().eventsToPlay).toEqual([]);
    expect(db.view().eventsToPlay).not.toEqual([]);
    s.clock.advance(10_000);
    await settle();
    expect(run().battle!.exchanges).toBe(1);
  });

  it('both phones try at the same moment: the refused one throws its result away', async () => {
    both();
    await da.lock({ actions: [basic()] });
    await db.lock({ actions: [guard('b')] });
    a.client.setOnline(false); // A learns of B's seal late, together with the end of its own wait
    await settle();
    a.client.setOnline(true);
    s.clock.advance(RESOLVE_YIELD_MS);
    await settle();
    expect(run().battle).toMatchObject({ round: 2, exchanges: 1 });
    expect(runWrites().filter((w) => w.ok)).toHaveLength(1);
    expect(da.view().run).toEqual(db.view().run);
  });

  it('relay: three and two actions play two rounds', async () => {
    expect(da.view()).toMatchObject({ tempo: 'relay', maxActions: 3 });
    await da.lock({ actions: [basic(), basic(), basic()] });
    expect(da.view().plan).toMatchObject({ status: 'mine-sealed', canUnlock: true });
    await settle();
    expect(db.view().plan).toMatchObject({ status: 'theirs-sealed', theirsLocked: true });
    expect(db.view().plan.theirs).toBeUndefined();
    await db.lock({ actions: [guard('b'), basic()] });
    await settle();
    expect(run().battle).toMatchObject({ round: 3, exchanges: 1, lastFrom: 1, tempo: 'relay' });
  });

  it('keeps going when the last one to seal has closed the app', async () => {
    db.stop();
    await da.lock({ actions: [guard('a')] });
    await b.seals.lock(`plan.${runId}`, { epoch: 1, runId }, { actions: [guard('b')] }, 'm-a').catch(() => undefined);
    const ctx = da.view().plan;
    expect(ctx.mine?.locked).toBe(true);
    const { sealCtx } = await import('./sealCtx');
    await b.seals.lock(sealCtx('plan', runId), { epoch: 1, runId }, { actions: [guard('b')] }, 'm-a');
    await settle();
    expect(run().battle!.exchanges).toBe(0);
    s.clock.advance(RESOLVE_YIELD_MS);
    await settle();
    expect(run().battle!.exchanges).toBe(1);
  });

  it('takes a plan back until the other one is in', async () => {
    await da.lock({ actions: [basic()] });
    await da.unlock();
    expect(da.view().plan.status).toBe('draft');
    expect(da.view().plan.mine).toMatchObject({ locked: false });
    expect(await reason(da.lock({ actions: [] }))).toBe('invalid');
    expect(await reason(da.lock({ actions: [guard('a'), guard('a'), guard('a'), guard('a')] }))).toBe('invalid');
  });

  it('says on both phones whose half is missing, for the round being played', async () => {
    expect([a.read.waitingOnMe(), b.read.waitingOnMe()]).toEqual([[], []]);
    await db.lock({ actions: [guard('b')] });
    await settle();
    expect(a.read.waitingOnMe()).toEqual([{ runId, ctx: `plan.${runId}` }]);
    expect(b.read.waitingOnMe()).toEqual([]);
    const { battle, ...rest } = run();
    s.put(COLLECTIONS.runs, runId, { ...rest, battle: { ...battle!, round: 2 } });
    await settle();
    expect(a.read.waitingOnMe()).toEqual([]); // that half was for a round that is over
  });

  it('goes on with a fight that was stored under the rules before these', async () => {
    const { battle, ...rest } = run();
    s.put(COLLECTIONS.runs, runId, { ...rest, battle: { ...battle!, engineV: ENGINE_V - 1 } });
    await settle();
    expect(a.read.campaignView().status).toBe('ready');
    await Promise.all([da.lock({ actions: [basic()] }), db.lock({ actions: [guard('b')] })]);
    await settle();
    s.clock.advance(RESOLVE_YIELD_MS + 50);
    await settle();
    expect(run().battle).toMatchObject({ engineV: ENGINE_V, exchanges: 1 });
    expect(run().battle!.round).toBeGreaterThan(1);
  });

  it('seals offline and resolves once it is back', async () => {
    await db.lock({ actions: [guard('b')] });
    await settle();
    a.client.setOnline(false);
    await da.lock({ actions: [basic()] });
    await settle();
    expect(da.view()).toMatchObject({ waitingOffline: true, status: 'plan' });
    expect(run().battle!.exchanges).toBe(0);
    a.client.setOnline(true);
    await settle();
    s.clock.advance(RESOLVE_YIELD_MS);
    await settle();
    expect(run().battle!.exchanges).toBe(1);
    expect(da.view().waitingOffline).toBe(false);
  });
});

describe('Fray holds the other end', () => {
  beforeEach(() => fight({ online: false, bDrives: false }));

  it('echo: plays by the Standing Orders as they are now', async () => {
    const orders = s.docs(COLLECTIONS.orders).find((d) => d.id === 'm-b')!.data as OrdersDoc;
    s.put(COLLECTIONS.orders, 'm-b', { ...orders, orders: { stance: 'steady', rules: [{ when: { k: 'always' }, use: 'guard', target: 'self' }] } });
    await settle();
    expect(da.view().canFray).toBe(true);
    expect(await reason(da.continueWithFray())).toBe('invalid');
    await da.lock({ actions: [basic()] });
    await da.continueWithFray();
    await settle();
    expect(run().battle).toMatchObject({ round: 2, exchanges: 1, tempo: 'echo', real: ['m-a'] });
    expect(a.read.waitingOnMe()).toEqual([]);
    expect(run().battle!.lastEvents.some((e) => JSON.stringify(e).includes('guard'))).toBe(true);
    expect(da.view().plan.status).toBe('draft');
    da.setFrayMode(true);
    expect(da.view().tempo).toBe('echo');
    await da.lock({ actions: [guard('a')] });
    await settle();
    expect(run().battle!.exchanges).toBe(2);
  });

  it('a real plan that is already there wins over Fray', async () => {
    b.client.setOnline(true);
    db.start();
    await settle();
    await db.lock({ actions: [guard('b')] });
    await settle();
    expect(da.view().canFray).toBe(false);
    await da.lock({ actions: [basic()] });
    await settle();
    s.clock.advance(RESOLVE_YIELD_MS);
    await settle();
    expect(run().battle).toMatchObject({ round: 2, exchanges: 1, real: ['m-a', 'm-b'] });
  });

  it('uses a Banked Assist once, and does without one that is not there', async () => {
    s.put(COLLECTIONS.assists, 'm-b', { v: 1, memberId: 'm-b', tokens: [{ id: 't1', skillId: 'fx-twirl', bankedAt: 1 }] } satisfies AssistsDoc);
    await settle();
    expect(da.view().partnerAssists).toEqual([{ id: 't1', skillId: 'fx-twirl' }]);
    const foe = basic().targets;
    expect(isLegal(run().battle!.state, 'b', { use: 'fx-twirl', targets: foe, assistOf: 'm-b' }, testContent())).toBe(true);
    await da.lock({ actions: [guard('a')], assist: { round: 0, tokenId: 't1', targets: foe } });
    await da.continueWithFray();
    await settle();
    expect(run().battle!.exchanges).toBe(1);
    expect((s.docs(COLLECTIONS.assists).find((d) => d.id === 'm-b')!.data as AssistsDoc).tokens).toEqual([]);
    await da.lock({ actions: [guard('a')], assist: { round: 0, tokenId: 'gone', targets: foe } });
    await da.continueWithFray();
    await settle();
    expect(run().battle!.exchanges).toBe(2);
  });

  it('banks only an equipped skill, and only as many as the Bunkroom sleeps', async () => {
    const skill = a.read.hero('m-a')!.skillIds[0]!;
    expect(await reason(da.bankAssist('fx-no'))).toBe('invalid');
    await da.bankAssist(skill);
    expect(await reason(da.bankAssist(skill))).toBe('full');
    const { tokens } = a.read.assists('m-a');
    await da.unbankAssist(tokens[0]!.id);
    await da.unbankAssist(tokens[0]!.id);
    expect(a.read.assists('m-a').tokens).toEqual([]);
  });
});

describe('a plan sealed offline with Fray on the other end', () => {
  const sealOffline = async (): Promise<void> => {
    a.client.setOnline(false);
    await da.lock({ actions: [basic()] });
    await settle();
    expect(da.view()).toMatchObject({ waitingOffline: true, status: 'plan', plan: { status: 'mine-sealed' } });
    expect(run().battle!.exchanges).toBe(0);
  };
  const played = async (n = 1): Promise<void> => {
    await settle();
    s.clock.advance(RESOLVE_YIELD_MS);
    await settle();
    expect(run().battle!.exchanges).toBe(n);
  };

  it('is played when the signal is back', async () => {
    await fight({ heroes: 1, bDrives: false });
    await sealOffline();
    a.client.setOnline(true);
    await played();
    expect(da.view().waitingOffline).toBe(false);
  });

  it('is played when the fight is opened again after the plan had been delivered', async () => {
    await fight({ heroes: 1, bDrives: false });
    await sealOffline();
    da.stop();
    a.client.setOnline(true);
    await settle();
    expect(run().battle!.exchanges).toBe(0);
    da.start();
    await played();
  });

  it('is played for two as well, while Fray stands in', async () => {
    await fight({ online: false, bDrives: false });
    da.setFrayMode(true);
    await sealOffline();
    a.client.setOnline(true);
    await played();
    expect(run().battle!.real).toEqual(['m-a']);
  });

  it('waits for the partner when nobody asked Fray', async () => {
    await fight({ online: false, bDrives: false });
    await da.lock({ actions: [basic()] });
    await played(0);
    da.setFrayMode(true);
    await played();
  });
});

describe('a fight this build does not know', () => {
  it('gives up after a few tries, says so once, and tries again when it is opened again', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await fight({ defId: 'nope', bDrives: false });
    for (let i = 0; i < 20; i++) { s.clock.advance(6000); await settle(); }
    expect(da.view().status).toBe('failed');
    expect(error).toHaveBeenCalledTimes(1);
    s.put(COLLECTIONS.runs, runId, { ...run(), defId: 'fx-old-grudge' });
    da.stop();
    da.start();
    await settle();
    expect(da.view().status).toBe('plan');
    error.mockRestore();
  });
});

describe('notices about a fight', () => {
  it('"yours opens it" goes when the round is played; an invitation stays until they come', async () => {
    await fight();
    const open = (): boolean | undefined => a.read.receipts({ kinds: ['notice'] }).length > 0
      ? (s.docs(COLLECTIONS.receipts).find((d) => d.id === `notice.${runId}`)!.data as ReceiptDoc).notice!.open : undefined;
    await a.rpgMoments.waiting('plan', runId, '/f/rpg-hub');
    await da.lock({ actions: [guard('a')] });
    await settle();
    await db.lock({ actions: [guard('b')] });
    await settle();
    expect(run().battle!.exchanges).toBe(1);
    expect(open()).toBe(false);
    expect([a.port.of('resolveNotice').length, b.port.of('resolveNotice').length]).toEqual([0, 1]);
    await a.rpgMoments.waiting('together', runId, '/f/rpg-hub');
    da.setFrayMode(true);
    await da.lock({ actions: [guard('a')] });
    await settle();
    expect(run().battle!.exchanges).toBe(2);
    expect(open()).toBe(true);
    b.enterRun(runId);
    await settle();
    expect(open()).toBe(false);
  });
});

describe('alone', () => {
  it('Fray always answers, and gets nothing out of it', async () => {
    await fight({ heroes: 1, bDrives: false });
    expect(da.view()).toMatchObject({ frayMode: true, tempo: 'echo', canFray: true });
    await da.lock({ actions: [basic(), basic(), basic()] });
    await settle();
    expect(run().battle).toMatchObject({ round: 4, exchanges: 1, real: ['m-a'] });
    expect(run().battle!.state.units.find((u) => u.uid === 'b')!.memberId).toBe(FRAY_ID);
  });

  it('plays a whole fight out, finishes it, and leaves no working seals behind', async () => {
    await fight({ heroes: 1, bDrives: false, defId: 'fx-two-threads' });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    for (let i = 0; i < 30 && run().battle!.phase === 'plan'; i++) {
      await da.lock({ actions: [basic(), basic(), basic()] });
      await settle();
    }
    const { battle } = run();
    expect(battle!.phase).toBe('done');
    expect(da.view().status).toBe('done');
    const r = await a.rpg.finishRun(runId, { result: 'ignored', bundle: { loot: [{ tableId: 'fx-loot-scraps', level: 1 }] } });
    await settle();
    expect(run().outcome!.result).toBe(battle!.state.outcome);
    expect(r).toMatchObject({ took: ['m-a'], joint: false });
    expect(s.docs(COLLECTIONS.seals)).toEqual([]);
    expect(await reason(da.lock({ actions: [guard('a')] }))).toBe('stale');
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('playExchange', () => {
  it('equals resolveVolley for two whole plans', async () => {
    await fight();
    const { battle, seedKey } = run();
    const plan = { a: [basic(), guard('a')], b: [guard('b'), basic()] };
    const out = playExchange({
      state: battle!.state, plans: { a: { actions: plan.a }, b: { actions: plan.b } }, memberOf: { a: 'm-a', b: 'm-b' },
      orders: { a: DEFAULT_ORDERS, b: DEFAULT_ORDERS }, tokens: { a: [], b: [] }, seedKey,
    }, testContent());
    const volley = resolveVolley(battle!.state, plan, testContent(), seedKey);
    expect(out.state).toEqual(volley.state);
    expect(out.events).toEqual(volley.events);
  });

  it('turns an action that cannot be done into a Guard and says so', async () => {
    await fight();
    const { battle, seedKey } = run();
    const out = playExchange({
      state: battle!.state, plans: { a: { actions: [{ use: 'fx-nothing', targets: ['zz'] }] }, b: { actions: [guard('b')] } },
      memberOf: { a: 'm-a', b: 'm-b' }, orders: { a: DEFAULT_ORDERS, b: DEFAULT_ORDERS }, tokens: { a: [], b: [] }, seedKey,
    }, testContent());
    expect(out.rounds).toBe(1);
    expect(out.swapped).toHaveLength(1);
  });
});
