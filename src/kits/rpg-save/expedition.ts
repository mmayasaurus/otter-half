// Setting out, choosing the way at a fork, and opening the next stop.
import type { BatchOp } from '@/core/sdk';
import { generateExpedition, pawsFor, rollInt, rollKey } from '@/kits/rpg-engine';
import type { ConditionDef, ContentIndex, Id, MemberId, NodeKind } from '@/kits/rpg-engine';
import { DOC_V, TOGETHER_WAIT_MS } from './constants';
import { canAfford, cleanCost, loadContent, matOps, myId, theCampaign, yarnOp } from './ctx';
import type { Ctx } from './ctx';
import { RpgError } from './errors';
import { isTogether } from './gate';
import { forkAfter, nodeOf, reachable, resolveRoute } from './route';
import type { RouteResult } from './route';
import { sealCtx } from './sealCtx';
import type { Seals } from './seals';
import { stepCost } from './steps';
import { checkKey } from './store';
import type { Campaign, ExpeditionDoc, ExpeditionPatch, OpenNodeResult, RouteVote, RpgApi, RunDoc, StepsDoc } from './types';

const clampInt = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, Math.trunc(Number.isFinite(n) ? n : lo)));

/** Applies a patch of absolute values, each inside its limits. */
export function patchedExpedition(e: ExpeditionDoc, p: ExpeditionPatch | null | undefined, pawsMax: number): ExpeditionDoc {
  if (!p) return e;
  const next = { ...e };
  if (p.tether !== undefined) next.tether = clampInt(p.tether, 0, 5);
  if (p.paws !== undefined) next.paws = clampInt(p.paws, 0, pawsMax);
  if (p.grit !== undefined) next.grit = clampInt(p.grit, 0, 3);
  if (p.buffs !== undefined) next.buffs = p.buffs.slice(0, 8);
  if (p.supplies !== undefined) {
    next.supplies = Object.fromEntries(Object.entries(p.supplies)
      .map(([id, n]) => [id, clampInt(n, 0, 999)] as const).filter(([, n]) => n > 0).slice(0, 12));
  }
  return next;
}

const SCOPES: Partial<Record<NodeKind, 'untangling' | 'check'>> =
  { untangle: 'untangling', knotty: 'untangling', snarl: 'untangling', scene: 'check', tieup: 'check' };
/**
 * The buffs left after a run that advanced: each one with a single charge for this kind of stop has done its work. `had` are
 * those aboard before the run, so one that the run itself handed out stays. A scene counts only when it rolled.
 */
export function withoutSpent(had: readonly Id[], now: readonly Id[], run: { kind: NodeKind; rolled: boolean }, c: ContentIndex): Id[] {
  const scope = SCOPES[run.kind];
  if (!scope || (scope === 'check' && !run.rolled)) return [...now];
  const spent = had.filter((id) => { const d = c.get<ConditionDef>('condition', id); return d?.charges === 1 && d.scope === scope; });
  return now.filter((id) => { const at = spent.indexOf(id); if (at < 0) return true; spent.splice(at, 1); return false; });
}

/** How many Paws an expedition can hold: 3, or 4 with the Knack or the item that says so. */
export const pawsMax = (x: Pick<Ctx, 'read'>, camp?: Campaign): number => pawsFor(x.read.heroes(camp).map((h) => h.stats));

/** The scenes these two have already played, so a new map prefers fresh ones. */
const playedScenes = (x: Ctx): Id[] => [...new Set(x.read.yarn({ limit: Infinity })
  .filter((e) => e.kind === 'run.scene').map((e) => String(e.data.defId ?? '')).filter(Boolean))];

type Part = Pick<RpgApi, 'startExpedition' | 'voteRoute' | 'openNode' | 'patchExpedition' | 'pack' | 'leaveExpedition'>;

export function expeditionApi(x: Ctx, seals: Seals): Part {
  const { store, env, read } = x;

  const routeCtx = (expeditionId: string, at: string | null): string => sealCtx('route', expeditionId, at ?? 'start');
  function theExpedition(id: string): { id: string; rev: number; data: ExpeditionDoc; pending: boolean } {
    const snap = store.read<ExpeditionDoc>('expeditions', id);
    if (!snap) throw new RpgError('not-found', `expedition ${id}`);
    return snap;
  }

  /** The state of an open run's gate as an openNode answer. */
  function answer(runId: string, nodeId: string, decidedBy: 'only' | 'agreed' | 'solo' | 'turn' | 'coin', resumed: boolean,
    run: Pick<RunDoc, 'together' | 'waitUntil'> | undefined): OpenNodeResult {
    const gate = run ? read.gateOf(run) : { state: 'open' as const, until: undefined };
    return gate.state === 'waiting' ? { blocked: 'waiting', runId, until: gate.until! } : { runId, nodeId, decidedBy, resumed };
  }

  return {
    async startExpedition({ chapterId, index, kind }) {
      const me = myId(x);
      const chapter = env.content.chapters.find((ch) => ch.id === chapterId);
      if (!chapter?.available) throw new RpgError('not-available', `chapter ${chapterId}`);
      const c = await loadContent(x, [chapterId]);
      return store.tx<string>({
        derive: () => {
          const camp = theCampaign(x);
          const far = kind === 'far';
          if (far && camp.data.farExpeditionId) return { ops: [], result: camp.data.farExpeditionId };
          const nth = far ? camp.data.farCount : index;
          const id = far ? `x-far-${nth}` : `x-${chapterId}-${index}`;
          if (store.read('expeditions', id)) return { ops: [], result: id };
          if (!far && (chapterId !== camp.data.chapterId || index !== (camp.data.expeditionsDone[chapterId] ?? 0))) {
            throw new RpgError('stale', 'another expedition is next');
          }
          if (!far && camp.data.expeditionId) throw new RpgError('stale', 'one expedition at a time');
          if (!read.realMembers(camp.data).length) throw new RpgError('not-available', 'a Tender first');
          const at = env.now();
          let map: ExpeditionDoc['map'];
          try {
            map = generateExpedition({
              seed: camp.data.seed, chapterId, index: nth, kind, rules: c.region(c.chapter(chapterId).regionId).rules,
              chartLevel: read.stationLevel('chart-table'), playedSceneIds: playedScenes(x),
            }, c);
          } catch (err) {
            throw new RpgError('not-available', err instanceof Error ? err.message : `no map for ${id}`);
          }
          const doc: ExpeditionDoc = {
            v: DOC_V.expeditions, id, kind, chapterId, index: nth, level: read.level(camp.data), map, at: null, path: [], forkSince: at,
            openRunId: null, openNodeId: null, paid: [], lastRouteWonBy: null, supplies: {}, paws: pawsMax(x, camp.data), grit: 0,
            tether: 0, buffs: [], status: 'active', startedBy: me, startedAt: at,
          };
          const next: Campaign = far
            ? { ...camp.data, farExpeditionId: id, farCount: camp.data.farCount + 1 }
            : { ...camp.data, expeditionId: id };
          return {
            ops: [
              store.cas('expeditions', id, doc, undefined), store.cas('campaign', 'main', next, camp),
              yarnOp(x, { by: me, kind: 'expedition.set-out', chapterId, data: { expeditionId: id, index: nth } }).op,
            ],
            result: id,
          };
        },
      });
    },

    async voteRoute(expeditionId, fromNodeId, nodeId) {
      await store.loadAll();
      const { data: e } = theExpedition(expeditionId);
      if (!forkAfter(e.map, fromNodeId).some((n) => n.id === nodeId)) throw new RpgError('invalid', 'not a way on from there');
      await seals.lock<RouteVote>(routeCtx(expeditionId, fromNodeId), { runId: expeditionId, rewrite: true }, { nodeId });
    },

    async openNode(expeditionId, nodeId) {
      const me = myId(x);
      await loadContent(x);
      /** `fork`: nothing opened, and this is where my pick belongs. */
      type Opened = { answer: OpenNodeResult; fork?: string };
      const look = (): Promise<Opened> => store.tx<Opened>({
        derive: () => {
          const e = theExpedition(expeditionId);
          const camp = theCampaign(x);
          if (e.data.status !== 'active') throw new RpgError('stale', 'this expedition is over');
          if (e.data.openRunId) {
            const run = read.run(e.data.openRunId);
            return { ops: [], result: { answer: answer(e.data.openRunId, e.data.openNodeId ?? nodeId, 'only', true, run) } };
          }
          if (!read.hero(me)) throw new RpgError('not-available', 'a Tender first');
          const fork = reachable(e.data);
          if (!fork.some((n) => n.id === nodeId)) throw new RpgError('stale', 'that way is not open');

          const at = env.now();
          const partner = read.partnerHasHero() ? read.partner() : null;
          const row = fork[0]!.row;
          const ctx = fork.length > 1 ? { fork: routeCtx(expeditionId, e.data.at ?? null) } : {};
          // a stop they regrouped at was chosen and paid for: trying it again asks nobody
          const again = fork.length > 1 && e.data.paid.includes(nodeId);
          const way: RouteResult = again ? { nodeId, decidedBy: 'solo' } : resolveRoute({
            fork: fork.map((n) => n.id), mine: nodeId, theirs: read.routePick(expeditionId, e.data.at ?? null, partner), me, partner,
            lastWonBy: e.data.lastRouteWonBy ?? null, forkSince: e.data.forkSince, now: at,
            coin: (): MemberId => {
              const a = camp.data.seats.a;
              const heads = rollInt(camp.data.seed, rollKey('exp', expeditionId, row, 'party', 'pick'), 2) === 0;
              return heads ? a : camp.data.seats.b ?? a;
            },
            waitsForPartner: read.waitsForPartner(camp.data), partnerOnline: x.here.partnerOnline(),
          });
          if ('blocked' in way) return { ops: [], result: { answer: way, ...ctx } };

          const node = nodeOf(e.data.map, way.nodeId)!;
          const together = isTogether(node);
          const paid = e.data.paid.includes(node.id);
          const cost = stepCost({ partnerHere: read.partnerHere(), together, far: e.data.kind === 'far', paid });
          const ops: BatchOp[] = [];
          if (cost > 0) {
            const was = store.read<StepsDoc>('steps', me);
            const mine = read.stepsDoc(me);
            if (mine.banked < cost) return { ops: [], result: { answer: { blocked: 'steps' }, ...ctx } };
            ops.push(store.cas('steps', me, { ...mine, banked: mine.banked - cost, spent: mine.spent + cost }, was));
          }
          const id = env.newId();
          // a stop they regrouped at before does not start a second day of waiting
          const waits = together && read.waitsForPartner(camp.data) && !paid;
          const run: RunDoc = {
            v: DOC_V.runs, id, kind: node.kind, defId: node.defId ?? node.kind, level: read.level(camp.data), seedKey: `${camp.data.seed}|run:${id}`,
            origin: { expeditionId, nodeId: node.id }, returnTo: x.links.expedition(expeditionId), status: 'open', together,
            openedBy: me, openedAt: at, xpPct: 100, ...(together ? { waitUntil: waits ? at + TOGETHER_WAIT_MS : at } : {}),
          };
          const next: ExpeditionDoc = {
            ...e.data, openRunId: id, openNodeId: node.id, paid: paid ? e.data.paid : [...e.data.paid, node.id],
            lastRouteWonBy: way.wonBy ?? e.data.lastRouteWonBy ?? null,
          };
          ops.push(store.cas('runs', id, run, undefined), store.cas('expeditions', expeditionId, next, e));
          if (ctx.fork) ops.push(seals.lockOp<RouteVote>(ctx.fork, { runId: expeditionId }, { nodeId, go: true }));
          const result = answer(id, node.id, way.decidedBy, false, run);
          return {
            ops, result: { answer: result },
            after: async () => {
              await x.moments.resolved(`route.${expeditionId}`);
              if ('blocked' in result && result.blocked === 'waiting') await x.moments.waiting('together', id, x.links.run(run));
            },
          };
        },
      });
      let opened = await look();
      if (opened.fork) {
        // my pick is left in the shell. Theirs may have come in while mine was on its way, so look once more
        await seals.lockNow<RouteVote>(opened.fork, { runId: expeditionId }, { nodeId, go: true });
        if ('blocked' in opened.answer && opened.answer.blocked === 'vote') opened = await look();
        if ('blocked' in opened.answer && opened.answer.blocked === 'vote') {
          void x.moments.waiting('vote', `route.${expeditionId}`, x.links.expedition(expeditionId)).catch(() => undefined);
        }
      }
      return opened.answer;
    },

    async patchExpedition(expeditionId, fn) {
      await loadContent(x);
      await store.tx<void>({
        derive: () => {
          const e = theExpedition(expeditionId);
          if (e.data.status !== 'active') throw new RpgError('stale', 'this expedition is over');
          const patch = fn(e.data);
          const next = patchedExpedition(e.data, patch, pawsMax(x));
          return { ops: patch && JSON.stringify(next) !== JSON.stringify(e.data) ? [store.cas('expeditions', expeditionId, next, e)] : [], result: undefined };
        },
      });
    },

    async pack(expeditionId, counts) {
      const me = myId(x);
      const price = cleanCost(counts);
      const key = checkKey(`pack.${expeditionId}.${me}`);
      await loadContent(x);
      return store.tx<boolean>({
        key, hit: () => true,
        derive: () => {
          const e = theExpedition(expeditionId);
          if (e.data.status !== 'active') throw new RpgError('stale', 'this expedition is over');
          if (!Object.keys(price).length) return { ops: [], result: true };
          if (!canAfford(x, me, price)) return { ops: [], result: false };
          const aboard = (id: Id): number => e.data.supplies[id] ?? 0;
          const supplies = { ...e.data.supplies, ...Object.fromEntries(Object.entries(price).map(([id, n]) => [id, aboard(id) + n])) };
          const next = patchedExpedition(e.data, { supplies }, pawsMax(x));
          // nothing may leave the Kitbag without arriving
          if (Object.keys(supplies).some((id) => (next.supplies[id] ?? 0) !== supplies[id])) throw new RpgError('invalid', 'that is more than fits aboard');
          return { ops: [store.cas('expeditions', expeditionId, next, e), store.receipt(key, 'spend'), ...matOps(x, me, price, -1)], result: true };
        },
      });
    },

    leaveExpedition(expeditionId) {
      return store.tx<void>({
        derive: () => {
          const e = theExpedition(expeditionId);
          const camp = theCampaign(x);
          if (e.data.kind !== 'far') throw new RpgError('invalid', 'the main path is resumed, never abandoned');
          if (e.data.status !== 'active') return { ops: [], result: undefined };
          const at = env.now();
          const ops: BatchOp[] = [store.cas('expeditions', expeditionId, { ...e.data, status: 'left', openRunId: null, openNodeId: null, doneAt: at }, e)];
          if (camp.data.farExpeditionId === expeditionId) ops.push(store.cas('campaign', 'main', { ...camp.data, farExpeditionId: null }, camp));
          const run = e.data.openRunId ? store.read<RunDoc>('runs', e.data.openRunId) : undefined;
          if (run?.data.status === 'open') ops.push(store.cas('runs', run.id, { ...run.data, status: 'done', doneAt: at }, run));
          return { ops, result: undefined, after: () => seals.sweepRun(expeditionId) };
        },
      });
    },
  };
}

/** The content a run belongs to: its expedition's chapter, the chapter it ties up, or the current one. */
export function chapterOf(x: Pick<Ctx, 'store'>, c: ContentIndex | undefined, camp: Campaign, run: Pick<RunDoc, 'origin' | 'defId'>): Id {
  if ('expeditionId' in run.origin) {
    const e = x.store.get<ExpeditionDoc>('expeditions', run.origin.expeditionId);
    if (e) return e.chapterId;
  }
  const ties = (c?.all('chapter') as { id: Id; tieupSceneId?: Id }[] | undefined)?.find((ch) => ch.tieupSceneId === run.defId);
  return ties?.id ?? camp.chapterId;
}
