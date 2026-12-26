// Runs: every stop anybody plays. finishRun is the only way one pays out, and it pays once.
import type { BatchOp } from '@/core/sdk';
import { XP_REWARD } from '@/kits/rpg-engine';
import type { MemberId } from '@/kits/rpg-engine';
import { applyTie, afterTie, tieOps } from './campaign';
import { DOC_V, TOGETHER_WAIT_MS, TOGETHER_XP_PCT } from './constants';
import { celebrate, deriveGrant, fromReceipt } from './bundle';
import type { GrantInput } from './bundle';
import { counterOps, loadContent, myId, theCampaign, yarnOp } from './ctx';
import type { Ctx } from './ctx';
import { RpgError } from './errors';
import { chapterOf, patchedExpedition, pawsMax, withoutSpent } from './expedition';
import { buildOf } from './party';
import { sealCtx } from './sealCtx';
import type { Seals } from './seals';
import { offPathPct, offPathToday } from './steps';
import { checkKey } from './store';
import type { Campaign, Counter, ExpeditionDoc, GrantReceipt, QuestDoc, RpgApi, RunDoc, RunScene, SealDoc } from './types';
import { runYarnData, YARN_RUN_KINDS } from './yarnKinds';

const HISTORY_MAX = 40;
const BATTLE_KINDS: ReadonlySet<string> = new Set(['untangle', 'knotty', 'snarl']);
export const isBattle = (run: Pick<RunDoc, 'kind'>): boolean => BATTLE_KINDS.has(run.kind);

/** The members a grant pays, with the builds loot rolls lean on. */
export const recipients = (x: Pick<Ctx, 'read'>, camp: Campaign, to: 'each' | MemberId = 'each'): GrantInput['to'] =>
  x.read.realMembers(camp).filter((id) => to === 'each' || id === to).map((memberId) => ({ memberId, build: buildOf(x.read.hero(memberId)!) }));

/** Whole XP, floored twice: once for playing together, once for a long day off the path. */
export const runXp = (base: number, joint: boolean, xpPct: number): number =>
  Math.floor((Math.floor((Math.max(0, base) * (joint ? TOGETHER_XP_PCT : 100)) / 100) * xpPct) / 100);

const cleanScene = (scene: RunScene | undefined): RunScene | undefined =>
  (scene ? { at: scene.at, history: scene.history.slice(-HISTORY_MAX) } : undefined);

type Part = Pick<RpgApi, 'openRun' | 'patchRun' | 'finishRun'>;

export function runsApi(x: Ctx, seals: Seals): Part {
  const { store, env, read } = x;

  return {
    async openRun(i) {
      const me = myId(x);
      const then = 'expeditionId' in i.origin ? i.origin : null;
      if (then && !then.then) throw new RpgError('invalid', 'expedition stops open through openNode');
      const questId = 'questId' in i.origin ? i.origin.questId : null;
      const key = i.key === undefined ? undefined : checkKey(`open.${i.key}`);
      return store.tx<string>({
        ...(key ? { key, hit: (r) => r.runId ?? '' } : {}),
        derive: () => {
          const camp = theCampaign(x);
          if (!read.hero(me)) throw new RpgError('not-available', 'a Tender first');
          const quest = questId ? store.read<QuestDoc>('quests', questId) : undefined;
          const open = quest?.data.runId ? read.run(quest.data.runId) : undefined;
          if (open?.status === 'open') return { ops: [], result: open.id };
          if (then) {
            const e = read.expedition(then.expeditionId);
            if (!e) throw new RpgError('not-found', `expedition ${then.expeditionId}`);
            if (!e.path.includes(then.nodeId)) throw new RpgError('invalid', 'they have not passed that stop');
            const going = read.openRuns().find((r) => r.defId === i.defId && 'then' in r.origin && r.origin.then
              && r.origin.expeditionId === then.expeditionId && r.origin.nodeId === then.nodeId);
            if (going) return { ops: [], result: going.id };
          }

          const at = env.now();
          const id = env.newId();
          const together = Boolean(i.together);
          const alone = !then && !together && !read.partnerHere();
          const ops: BatchOp[] = [];
          let xpPct: 50 | 100 = 100;
          if (alone) {
            const today = env.port.today();
            const mine = read.stepsDoc(me);
            const n = offPathToday(mine, today);
            xpPct = offPathPct(n);
            ops.push(store.cas('steps', me, { ...mine, offPathDay: today, offPathN: n + 1 }, store.read('steps', me)));
          }
          const run: RunDoc = {
            v: DOC_V.runs, id, kind: i.kind, defId: i.defId, level: read.level(camp.data), seedKey: `${camp.data.seed}|run:${id}`,
            origin: i.origin, returnTo: i.returnTo, status: 'open', together, openedBy: me, openedAt: at, xpPct,
            ...(together ? { waitUntil: read.waitsForPartner(camp.data) ? at + TOGETHER_WAIT_MS : at } : {}),
          };
          ops.push(store.cas('runs', id, run, undefined));
          if (questId) {
            const next: QuestDoc = { ...(quest?.data ?? { v: DOC_V.quests, questId, state: 'active', startedAt: at, steps: {} }), runId: id };
            ops.push(store.cas('quests', questId, next, quest));
          }
          if (key) ops.push(store.receipt(key, 'open', { runId: id }));
          return {
            ops, result: id,
            after: () => (read.gateOf(run).state === 'waiting' ? x.moments.waiting('together', id, x.links.run(run)) : undefined),
          };
        },
      });
    },

    patchRun(runId, fn) {
      return store.tx<void>({
        derive: () => {
          const run = store.read<RunDoc>('runs', runId);
          if (!run) throw new RpgError('not-found', `run ${runId}`);
          if (run.data.status !== 'open') throw new RpgError('stale', 'this one is finished');
          const patch = fn(run.data);
          if (!patch) return { ops: [], result: undefined };
          return { ops: [store.cas('runs', runId, { ...run.data, scene: cleanScene(patch.scene) }, run)], result: undefined };
        },
      });
    },

    async finishRun(runId, outcome) {
      const me = myId(x);
      const key = `run.${runId}`;
      const c = await loadContent(x);
      return store.tx<GrantReceipt>({
        key, hit: fromReceipt,
        derive: () => {
          const run = store.read<RunDoc>('runs', runId);
          if (!run) throw new RpgError('not-found', `run ${runId}`);
          const r = run.data;
          if (r.status === 'done') throw new RpgError('stale', 'closed without a result');
          const camp = theCampaign(x);
          const real = read.realMembers(camp.data);
          const battle = isBattle(r) ? r.battle : undefined;
          if (isBattle(r) && (!battle || battle.phase !== 'done')) throw new RpgError('invalid', 'the untangling is not over');

          const result = battle ? battle.state.outcome ?? 'settled' : outcome.result;
          if (!result) throw new RpgError('invalid', 'a result');
          const wanted = battle ? battle.real : outcome.took ?? [me];
          const took = real.filter((id) => wanted.includes(id));
          const advances = result !== 'regroup' && result !== 'withdrew';
          const joint = took.length > 1;
          const by: MemberId | 'both' = joint ? 'both' : took[0] ?? r.openedBy;
          const chapterId = chapterOf(x, c, camp.data, r);
          const at = env.now();

          const kind = result === 'regroup' ? 'run.regroup' : `run.${r.kind}`;
          const line = YARN_RUN_KINDS.has(r.kind) ? yarnOp(x, {
            by, kind, chapterId,
            data: runYarnData(r, { result, fray: !joint, ...(battle ? { rounds: battle.round - 1 } : {}), ...(outcome.yarn ? { yarn: outcome.yarn } : {}) }),
          }) : null;

          const grant = deriveGrant(x, c, {
            key, bundle: outcome.bundle, camp: camp.data, to: recipients(x, camp.data), roll: { scope: 'run', id: runId },
            foundBy: r.openedBy, chapterId, xp: runXp(outcome.bundle.xp ?? (advances ? XP_REWARD[r.kind] : 0), joint, r.xpPct), took,
            ...(line ? { yarnId: line.id } : {}),
          });
          let next: Campaign = grant.camp;
          const ops: BatchOp[] = [...(line ? [line.op] : []), ...grant.ops];
          const after: (() => unknown)[] = [];

          if ('expeditionId' in r.origin) {
            const { expeditionId, nodeId, then } = r.origin;
            const e = store.read<ExpeditionDoc>('expeditions', expeditionId);
            const patch = advances && battle ? { tether: battle.state.tether, ...outcome.expedition } : outcome.expedition;
            const settledBy = (was: ExpeditionDoc): ExpeditionDoc => {
              const to = patchedExpedition(was, patch, pawsMax(x, camp.data));
              return advances ? { ...to, buffs: withoutSpent(was.buffs, to.buffs, { kind: r.kind, rolled: outcome.yarn?.band !== undefined }, c) } : to;
            };
            if (then) {
              // a second half brings home what it changed only while they still stand at that stop
              if (e && e.data.status === 'active' && !e.data.openRunId && e.data.at === nodeId) {
                const to = settledBy(e.data);
                if (JSON.stringify(to) !== JSON.stringify(e.data)) ops.push(store.cas('expeditions', expeditionId, to, e));
              }
            } else if (e && e.data.openRunId === runId) {
              // a run that is no longer the open one (a far trip left behind) still pays, but moves nothing
              let to = settledBy({ ...e.data, openRunId: null, openNodeId: null });
              if (advances) {
                to = { ...to, at: nodeId, path: [...to.path, nodeId], forkSince: at };
                if (nodeId === e.data.map.finale) {
                  to = { ...to, status: 'done', doneAt: at };
                  next = e.data.kind === 'far'
                    ? { ...next, farExpeditionId: next.farExpeditionId === expeditionId ? null : next.farExpeditionId }
                    : {
                      ...next, expeditionId: next.expeditionId === expeditionId ? null : next.expeditionId,
                      expeditionsDone: { ...next.expeditionsDone, [e.data.chapterId]: (next.expeditionsDone[e.data.chapterId] ?? 0) + 1 },
                    };
                  after.push(() => seals.sweepRun(expeditionId));
                }
              }
              ops.push(store.cas('expeditions', expeditionId, to, e));
              // back at the same fork: the old picks are done with, and both may choose afresh
              if (!advances) {
                const ctx = sealCtx('route', expeditionId, e.data.at ?? 'start');
                ops.push(...store.list<SealDoc>('seals').filter((seal) => seal.data.ctx === ctx).map((seal) => store.del('seals', seal.id)));
              }
            }
          } else if ('questId' in r.origin && store.get<QuestDoc>('quests', r.origin.questId)?.runId === runId) {
            ops.push(store.merge('quests', r.origin.questId, { runId: null }));
          }

          if (r.kind === 'tieup' && advances) {
            const tied = applyTie(next, chapterId, env.content.chapters);
            if (tied) {
              next = tied;
              ops.push(...tieOps(x, chapterId, by));
              after.push(() => afterTie(x, chapterId));
            }
          }

          const settled = battle ? battle.state.units.filter((u) => u.side === 'foe' && u.settled === true).length : 0;
          const counts: [Counter, number][] = [['rpg.nodes', advances ? 1 : 0], ['rpg.together', joint ? 1 : 0], ['rpg.settled', settled]];
          for (const [stat, n] of counts) ops.push(...counterOps(x, stat, n));

          // a screen that asked for its half first has already noted the pair
          if (joint && !store.get('receipts', `joint.${key}`)) {
            ops.push(store.receipt(`joint.${key}`, 'joint', {
              joint: { pairId: key, moduleId: x.links.parse(x.links.run(r))?.moduleId ?? 'rpg-hub', members: real, claimed: {} },
            }));
          }
          if (next !== camp.data) ops.push(store.cas('campaign', 'main', next, camp));
          ops.push(
            store.cas('runs', runId, { ...r, status: 'done', doneAt: at, outcome: { result, bundleKey: key } }, run),
            store.receipt(key, 'run', { receipt: grant.receipt, runId }),
          );
          return {
            ops, result: grant.receipt,
            after: [
              () => { for (const [stat, n] of counts) if (n > 0) env.port.mirrorStat(stat, n); },
              () => celebrate(x, grant.receipt), ...after,
              () => x.moments.resolved(runId),
              () => seals.sweepRun(runId),
            ],
          };
        },
      });
    },
  };
}

