// What this phone tidies up when the Adventure opens: once per app session, step by step, never in the way.
import type { BatchOp } from '@/core/sdk';
import { ENGINE_V } from '@/kits/rpg-engine';
import { resumeStory } from './campaign';
import { DAY_MS, DOC_V } from './constants';
import { loadContent, theCampaign } from './ctx';
import type { Ctx } from './ctx';
import type { PlayedMarks } from './device';
import type { Moments } from './moments';
import type { ExpeditionDoc, HeroDoc, ReceiptDoc, RunDoc, SealDoc, TimerDoc, YarnDoc } from './types';
import { YARN_COUNTED } from './yarnKinds';

const MAX_DELETES = 60;
const LEVEL_MARKS = [10, 20, 30];
const COUNTED: ReadonlySet<string> = new Set(YARN_COUNTED.map((k) => k.kind));

/** A receipt as it stays forever: enough to know that the key has been used. */
export const slimReceipt = (r: ReceiptDoc): ReceiptDoc => ({ v: r.v, key: r.key, kind: r.kind, at: r.at, slim: true } as ReceiptDoc);

export function createSync(x: Ctx, moments: Moments, played: PlayedMarks) {
  const { store, env, read } = x;
  let ran = false;
  let running: Promise<void> | null = null;

  const allowed = (): boolean => env.online() && !store.needsUpdate() && read.campaign() !== null;

  /** The versions this build brings, and the chapter that may have come with them. */
  async function raiseVersions(): Promise<void> {
    const { contentV } = env.content;
    await store.tx<void>({
      derive: () => {
        const camp = theCampaign(x);
        const onward = resumeStory(camp.data, env.content.chapters);
        if (!onward && camp.data.engineV >= ENGINE_V && camp.data.contentV >= contentV) return { ops: [], result: undefined };
        return {
          ops: [store.cas('campaign', 'main', {
            ...(onward ?? camp.data), engineV: Math.max(camp.data.engineV, ENGINE_V), contentV: Math.max(camp.data.contentV, contentV),
          }, camp)],
          result: undefined,
        };
      },
    });
    store.flushWriteBacks();
  }

  async function claimHalves(): Promise<void> {
    const me = read.me();
    for (const { data: r } of store.list<ReceiptDoc>('receipts')) {
      if (r.kind === 'joint' && me && r.joint?.members.includes(me) && r.joint.claimed[me] === undefined) await moments.claimJoint(r.key);
    }
  }

  async function claimMilestones(): Promise<void> {
    const me = read.me();
    const camp = read.campaign();
    if (!me || !camp || !read.hero(me)) return;
    const done = store.get<ReceiptDoc>('receipts', `claims.${me}`)?.done ?? {};
    const last = [...env.content.chapters].sort((a, b) => b.index - a.index)[0]?.id;
    const due: Parameters<Moments['claimMilestone']>[] = [
      ...camp.linesTied.map((id) => ['chapter', id, `chapter.${id}`] as Parameters<Moments['claimMilestone']>),
      ...LEVEL_MARKS.filter((n) => read.level(camp) >= n).map((n) => ['level', `level.${n}`, `level.${n}`] as Parameters<Moments['claimMilestone']>),
      ...(last && camp.linesTied.includes(last) ? [['finale', 'finale', 'finale'] as Parameters<Moments['claimMilestone']>] : []),
    ];
    for (const args of due) if (done[args[2]] === undefined) await moments.claimMilestone(...args);
  }

  /** What is old enough to go, and which receipts shrink to a stub. */
  function sweepOps(): { deletes: BatchOp[]; compacts: BatchOp[] } {
    const now = env.now();
    const older = (at: number | undefined, days: number): boolean => at !== undefined && now - at > days * DAY_MS;
    const active = new Set([read.campaign()?.expeditionId, read.campaign()?.farExpeditionId]);
    const deletes: BatchOp[] = [
      ...store.list<RunDoc>('runs').filter((r) => r.data.status === 'done' && older(r.data.doneAt, 30)).map((r) => store.del('runs', r.id)),
      ...store.list<TimerDoc>('timers').filter(({ id, data: t }) => (t.status === 'claimed' && older(t.claimed?.at, 7))
        || (t.kind === 'plot' && t.status === 'running' && store.get('receipts', `grant.plot.${id}`) !== undefined)).map((t) => store.del('timers', t.id)),
      ...store.list<ExpeditionDoc>('expeditions').filter(({ id, data: e }) => e.kind === 'far' && e.status !== 'active' && !active.has(id) && older(e.doneAt, 30))
        .map((e) => store.del('expeditions', e.id)),
      ...store.list<SealDoc>('seals').filter((s) => older(s.data.touchedAt, 30)).map((s) => store.del('seals', s.id)),
      // these two are safe without their note: the item is gone, and the economy pays a pair once by its id
      ...store.list<ReceiptDoc>('receipts').filter(({ data: r }) => older(r.at, 30) && (r.kind === 'break'
        || (r.kind === 'joint' && r.joint?.members.every((m) => r.joint?.claimed[m] !== undefined)))).map((r) => store.del('receipts', r.id)),
      // a stall and a box are noted to be counted, and nobody counts back this far
      ...store.list<YarnDoc>('yarn').filter(({ data: y }) => COUNTED.has(y.kind) && older(y.at, 30)).map((y) => store.del('yarn', y.id)),
    ].slice(0, MAX_DELETES);
    const compacts = store.list<ReceiptDoc>('receipts')
      .filter(({ data: r }) => r.receipt !== undefined && r.kind !== 'break' && older(r.at, 30)).slice(0, MAX_DELETES)
      .map((r) => store.set('receipts', r.id, slimReceipt(r.data)));
    return { deletes, compacts };
  }
  async function sweep(): Promise<void> {
    const { deletes, compacts } = sweepOps();
    if (deletes.length) await store.plain(deletes);
    if (compacts.length) await store.plain(compacts);
    played.prune((id) => store.get('runs', id) !== undefined);
  }

  /** Levels bring skills: my own hero knows them as soon as I am back. */
  async function keepHeroCurrent(): Promise<void> {
    const me = read.me();
    if (!me || !read.hero(me)) return;
    const c = await loadContent(x);
    await store.tx<void>({
      derive: () => {
        const h = store.read<HeroDoc>('heroes', me);
        if (!h || !c.has('calling', h.data.calling)) return { ops: [], result: undefined };
        const known = env.content.knownSkillsAt(c, h.data.calling, read.level(), h.data.path);
        if (known.length === h.data.knownSkillIds.length && known.every((id) => h.data.knownSkillIds.includes(id))) return { ops: [], result: undefined };
        return { ops: [store.cas('heroes', me, { ...h.data, knownSkillIds: known }, h)], result: undefined };
      },
    });
  }

  async function all(): Promise<void> {
    await store.loadAll();
    for (const step of [raiseVersions, moments.clearSpent, claimHalves, claimMilestones, sweep, keepHeroCurrent]) {
      if (!allowed()) return;
      try {
        await step();
      } catch (err) {
        console.warn('[rpg-save] a background step waits for the next session', err);
      }
    }
    ran = true;
  }

  return {
    /** Runs the steps unless they already ran this session. Safe to call from every mounted gate. */
    run(): Promise<void> {
      if (ran) return Promise.resolve();
      running ??= all().finally(() => { running = null; });
      return running;
    },
    sweepOps,
    /** Tests start a new "app session" with this. */
    reset(): void { ran = false; },
  };
}
