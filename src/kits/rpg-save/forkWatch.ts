// Two picks can cross on the wire: each phone asks before the other's has arrived, and neither opens the way. While the
// Adventure is on screen, the first phone to see both picks opens it for the two of them. Compare-and-set lets one win.
import type { MemberId } from '@/kits/rpg-engine';
import type { CollectionKey } from './constants';
import type { Ctx } from './ctx';
import { reachable } from './route';
import { sealCtx } from './sealCtx';
import type { ExpeditionDoc, RouteVote, RpgApi, SealDoc } from './types';

const FOLLOWS: readonly CollectionKey[] = ['seals', 'expeditions', 'campaign', 'steps'];

export function createForkWatch(x: Pick<Ctx, 'env' | 'store' | 'read' | 'here'>, open: RpgApi['openNode']) {
  const { env, store, read, here } = x;
  let stops: (() => void)[] = [];
  let asking = 0;
  let queued = false;
  /** What the last try looked like: the same question is not asked twice. */
  let tried = '';

  const pick = (ctx: string, memberId: MemberId): RouteVote | undefined => {
    const seal = store.read<SealDoc<RouteVote>>('seals', `${ctx}.${memberId}`);
    return seal && !seal.pending && seal.data.locked ? seal.data.payload : undefined;
  };

  /** The way I tapped, at a fork where both picks are in and nothing has opened. */
  function due(expeditionId: string | null | undefined): { expeditionId: string; nodeId: string; key: string } | null {
    const e = expeditionId ? store.read<ExpeditionDoc>('expeditions', expeditionId) : undefined;
    const [me, partner] = [read.me(), read.partner()];
    if (!e || e.pending || e.data.openRunId || !me || !partner) return null;
    const fork = reachable(e.data).map((n) => n.id);
    if (fork.length < 2) return null;
    const ctx = sealCtx('route', e.id, e.data.at ?? 'start');
    const [mine, theirs] = [pick(ctx, me), pick(ctx, partner)];
    // a pick that was only left there (no `go`) counts, but asks for nothing by itself
    if (!mine?.go || !theirs || !fork.includes(mine.nodeId) || !fork.includes(theirs.nodeId)) return null;
    return {
      expeditionId: e.id, nodeId: mine.nodeId,
      key: [ctx, e.rev, mine.nodeId, theirs.nodeId, read.steps().banked, read.partnerHere()].join('|'),
    };
  }

  function check(): void {
    queued = false;
    if (!stops.length || asking || !env.online() || store.needsUpdate()) return;
    const camp = read.campaign();
    const next = due(camp?.expeditionId) ?? due(camp?.farExpeditionId);
    if (!next || next.key === tried) return;
    tried = next.key;
    // refused or out of reach: the next change, or the connection coming back, looks again
    openNode(next.expeditionId, next.nodeId).catch(() => { if (!env.online()) tried = ''; });
  }
  /** After everything that arrived together has been taken in. */
  function soon(): void {
    if (queued || !stops.length) return;
    queued = true;
    void Promise.resolve().then(check);
  }

  /** openNode as features call it: while one is on its way, this phone does not ask a second time. */
  const openNode: RpgApi['openNode'] = async (expeditionId, nodeId) => {
    asking += 1;
    try {
      return await open(expeditionId, nodeId);
    } finally {
      asking -= 1;
      soon();
    }
  };

  return {
    openNode,
    /** Watches while a gate is mounted. Returns the way out. */
    start(): () => void {
      stops = [store.subscribe(FOLLOWS, soon), here.subscribe(soon), env.onOnline(() => { tried = ''; soon(); })];
      soon();
      return () => {
        for (const stop of stops) stop();
        stops = [];
      };
    },
  };
}
