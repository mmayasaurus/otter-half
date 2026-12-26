// Forks: which nodes are open now, and whose pick a fork follows.
import type { ExpeditionMap, MapNode, MemberId } from '@/kits/rpg-engine';
import { ROUTE_WAIT_MS, ROUTE_WAIT_WHEN_PARTNER_OFFLINE } from './constants';
import type { ExpeditionDoc } from './types';

export const nodeOf = (map: ExpeditionMap, id: string | null | undefined): MapNode | undefined =>
  id ? map.nodes.find((n) => n.id === id) : undefined;

/** The nodes that follow `fromNodeId` (null: the trailhead). */
export function forkAfter(map: ExpeditionMap, fromNodeId: string | null): MapNode[] {
  const ids = fromNodeId === null ? map.start : nodeOf(map, fromNodeId)?.next ?? [];
  return ids.map((id) => nodeOf(map, id)).filter((n): n is MapNode => n !== undefined);
}

export const reachable = (e: Pick<ExpeditionDoc, 'map' | 'at' | 'status'>): MapNode[] =>
  (e.status === 'active' ? forkAfter(e.map, e.at ?? null) : []);

export interface RouteInput {
  /** Reachable node ids. */
  fork: readonly string[];
  mine: string;
  /** The partner's locked pick, if any. */
  theirs?: string;
  me: MemberId; partner: MemberId | null;
  lastWonBy: MemberId | null;
  /** Whose pick a tied fork takes: decided by a keyed roll. */
  coin: () => MemberId;
  forkSince: number; now: number;
  waitsForPartner: boolean; partnerOnline: boolean;
}
export type RouteResult =
  | { nodeId: string; decidedBy: 'only' | 'agreed' | 'solo' | 'turn' | 'coin'; wonBy?: MemberId }
  | { blocked: 'vote'; until: number };

export function resolveRoute(i: RouteInput): RouteResult {
  if (i.fork.length === 1) return { nodeId: i.fork[0]!, decidedBy: 'only' };
  // a pick left ahead of time for a node that is not in this fork does not count
  const theirs = i.partner && i.theirs !== undefined && i.fork.includes(i.theirs) ? i.theirs : undefined;
  if (theirs !== undefined && i.partner) {
    if (theirs === i.mine) return { nodeId: theirs, decidedBy: 'agreed' };
    const followed = i.lastWonBy === i.me ? i.partner : i.lastWonBy === i.partner ? i.me : null;
    const winner = followed ?? i.coin();
    return { nodeId: winner === i.me ? i.mine : theirs, decidedBy: followed ? 'turn' : 'coin', wonBy: winner };
  }
  const until = i.forkSince + ROUTE_WAIT_MS;
  const waits = i.waitsForPartner && i.now < until && (i.partnerOnline || ROUTE_WAIT_WHEN_PARTNER_OFFLINE);
  return waits ? { blocked: 'vote', until } : { nodeId: i.mine, decidedBy: 'solo' };
}
