// Which screen, which dock, which button. The only place that knows every state of the road; pure, and tested row by row.
import type { ChapterDef, Id, MapNode, MemberId, NodeKind } from '@/kits/rpg-engine';
import type { ExpeditionDoc, RunDoc, TogetherGateView } from '@/kits/rpg-save';
import { nodeOf } from './map';
import type { TripDoc } from './types';

// ------------------------------------------------------------------------------------------------ which expedition

const UNREAD_FOR = 14 * 24 * 60 * 60 * 1000;
type ExpLite = Pick<ExpeditionDoc, 'id' | 'kind' | 'status' | 'startedAt' | 'doneAt'>;
export type Entry = { show: 'expedition' | 'summary'; id: string } | { show: 'none' };

export function resolveEntry<E extends ExpLite>(
  exps: readonly E[], trips: Readonly<Record<string, Pick<TripDoc, 'read'> | undefined>>, me: MemberId, now: number, hasPending: (e: E) => boolean,
): Entry {
  const active = exps.filter((e) => e.status === 'active').sort((a, b) => b.startedAt - a.startedAt);
  const done = exps.filter((e) => e.status === 'done').sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  const story = active.find((e) => e.kind !== 'far');
  if (story) return { show: 'expedition', id: story.id };
  const owed = done.find(hasPending);
  if (owed) return { show: 'expedition', id: owed.id };
  const newest = done[0];
  if (newest && !trips[newest.id]?.read[me] && now - (newest.doneAt ?? 0) < UNREAD_FOR) return { show: 'summary', id: newest.id };
  const far = active[0];
  return far ? { show: 'expedition', id: far.id } : { show: 'none' };
}

// ------------------------------------------------------------------------------------------------ forks

export interface Picks { mine?: string; theirs?: string; theirsByFray: boolean; bothLocked: boolean }
/** Both of us, unasked, the same way at a real fork. */
export const syncOf = (p: Picks, nodeId: string | null, forkSize: number): boolean =>
  forkSize > 1 && p.bothLocked && !p.theirsByFray && nodeId !== null && p.mine === nodeId && p.theirs === nodeId;

export type ForkOutcome = { k: 'agreed'; row: number } | { k: 'split'; row: number; winner: MemberId; other: MemberId };
/** How the fork of the open stop was decided, when two picks decided it. null for a way one of us simply took. */
export function forkOutcome(p: Picks, node: Pick<MapNode, 'id' | 'row'> | undefined, forkSize: number, me: MemberId, partner: MemberId | null): ForkOutcome | null {
  if (!node || !partner || forkSize < 2 || !p.bothLocked || p.theirsByFray) return null;
  if (p.mine === node.id && p.theirs === node.id) return { k: 'agreed', row: node.row };
  if (p.mine === node.id) return { k: 'split', row: node.row, winner: me, other: partner };
  return p.theirs === node.id ? { k: 'split', row: node.row, winner: partner, other: me } : null;
}
/** The first split of an expedition is a coin; every later one takes turns. */
export const isCoin = (claims: Readonly<Record<string, 1>>, row: number): boolean =>
  !Object.keys(claims).some((k) => { const m = /^split\.(\d+)\./.exec(k); return m !== null && Number(m[1]) < row; });

/** The nodes that can be opened next. */
export function waysOf(e: Pick<ExpeditionDoc, 'map' | 'at' | 'status'>): MapNode[] {
  if (e.status !== 'active') return [];
  return forkFrom(e);
}
/** The fork the party stands at, whatever the expedition's status. */
export function forkFrom(e: Pick<ExpeditionDoc, 'map' | 'at'>): MapNode[] {
  const ids = e.at ? nodeOf(e.map, e.at)?.next ?? [] : e.map.start;
  return ids.flatMap((id) => nodeOf(e.map, id) ?? []);
}

// ------------------------------------------------------------------------------------------------ the dock

export type DockKind = 'reveal' | 'together' | 'resume' | 'follow-up' | 'finished' | 'regrouped' | 'sealed' | 'resting' | 'go' | 'fork';
export interface DockInput {
  reveal: boolean;
  run?: { together: boolean; gate: TogetherGateView['state'] };
  followUp: boolean;
  status: ExpeditionDoc['status'];
  regrouped: boolean;
  /** My pick is in and still waits for another. */
  sealed: boolean;
  ways: number;
  /** What the only way would cost, and what I have. */
  cost: 0 | 1; banked: number;
}
export function dockState(i: DockInput): DockKind {
  if (i.reveal && i.run) return 'reveal';
  if (i.run) return i.run.together && (i.run.gate === 'waiting' || i.run.gate === 'released') ? 'together' : 'resume';
  if (i.followUp) return 'follow-up';
  if (i.status !== 'active') return 'finished';
  if (i.regrouped) return 'regrouped';
  if (i.sealed) return 'sealed';
  if (i.ways <= 1) return i.cost > i.banked ? 'resting' : 'go';
  return 'fork';
}

/** What opening this stop would cost me now. */
export const costOf = (i: { partnerHere: boolean; together: boolean; far: boolean; paid: boolean }): 0 | 1 =>
  (i.partnerHere || i.together || i.far || i.paid ? 0 : 1);

// ------------------------------------------------------------------------------------------------ the button on a node

export interface ButtonInput {
  nodeId: string;
  ways: readonly string[];
  openNodeId: string | null;
  /** The open run was opened by the partner, who is here now. */
  joinPartner: boolean;
  myVote?: string;
  partnerVoted: boolean;
  /** My pick still waits until then. */
  resolvesAt?: number;
  /** The partner is in the app, can still pick, and the two hours are not over. */
  partnerMayPick: boolean;
  cost: 0 | 1; banked: number; freeNow: boolean;
}
export type ButtonKey = 'go' | 'seal' | 'seal-see' | 'take' | 'sealed' | 'change' | 'vote' | 'back-in' | 'join';
export type CaptionKey = 'free' | 'no-step' | 'uses-step' | 'both-open' | 'theirs-in' | 'waits' | 'elsewhere' | 'resting' | 'vote-counts';
export interface NodeButton {
  button: ButtonKey | null;
  caption: CaptionKey | null;
  act: 'open' | 'vote' | 'enter' | null;
}
/** null: this node cannot be reached from here. */
export function buttonFor(i: ButtonInput): NodeButton | null {
  if (i.openNodeId === i.nodeId) return { button: i.joinPartner ? 'join' : 'back-in', caption: null, act: 'enter' };
  if (!i.ways.includes(i.nodeId)) return null;
  if (i.openNodeId) return { button: null, caption: 'elsewhere', act: null };
  const step: CaptionKey = i.freeNow ? 'free' : i.cost === 0 ? 'no-step' : 'uses-step';
  const fork = i.ways.length > 1;
  const short = i.cost > i.banked;
  if (!fork) return short ? { button: null, caption: 'resting', act: null } : { button: 'go', caption: step, act: 'open' };
  const mine = i.myVote === i.nodeId;
  if (short) return mine ? { button: 'sealed', caption: 'vote-counts', act: null } : { button: 'vote', caption: 'vote-counts', act: 'vote' };
  if (i.myVote !== undefined && i.resolvesAt !== undefined) {
    return mine ? { button: 'sealed', caption: 'waits', act: null } : { button: 'change', caption: 'waits', act: 'open' };
  }
  if (i.partnerVoted) return { button: 'seal-see', caption: 'theirs-in', act: 'open' };
  if (i.myVote === undefined && i.partnerMayPick) return { button: 'seal', caption: 'both-open', act: 'open' };
  return { button: 'take', caption: step, act: 'open' };
}

// ------------------------------------------------------------------------------------------------ follow-ups

export interface FollowUp { kind: NodeKind; defId: Id }
export function followUpOf(node: Pick<MapNode, 'kind' | 'tags'>, chapter: Pick<ChapterDef, 'tieupSceneId'> | undefined): FollowUp | null {
  for (const tag of node.tags ?? []) {
    const m = /^then:([a-z]+):(.+)$/.exec(tag);
    if (m) return { kind: m[1] as NodeKind, defId: m[2]! };
  }
  return node.kind === 'snarl' && chapter?.tieupSceneId ? { kind: 'tieup', defId: chapter.tieupSceneId } : null;
}

type RunLite = Pick<RunDoc, 'id' | 'defId' | 'status' | 'returnTo' | 'openedAt' | 'origin' | 'outcome'>;
export interface PendingInput {
  exp: Pick<ExpeditionDoc, 'map' | 'path'>;
  chapter: Pick<ChapterDef, 'tieupSceneId'> | undefined;
  tied: boolean;
  follow: TripDoc['follow'];
  /** Every run still in the cache. */
  runs: readonly RunLite[];
  /** rpgLinks.expedition(expId): what a follow-up of this expedition returns to. */
  returnTo: string;
}
export interface Pending extends FollowUp {
  node: MapNode;
  /** Already open: both phones go into this one. */
  openRunId?: string;
  /** The last try ended back at the Kettle: the next one opens under its name. */
  retryOf?: string;
}
const ADVANCED = (r: RunLite): boolean => r.status === 'done' && r.outcome?.result !== 'regroup' && r.outcome?.result !== 'withdrew';

/** The newest stop on the path whose second half is still to be played. */
export function pending(i: PendingInput): Pending | null {
  for (const id of [...i.exp.path].reverse()) {
    const node = nodeOf(i.exp.map, id);
    const next = node && followUpOf(node, i.chapter);
    if (!node || !next || (next.kind === 'tieup' && i.tied)) continue;
    const first = i.follow[id];
    const runs = i.runs
      .filter((r) => r.id === first || ('free' in r.origin && r.defId === next.defId && r.returnTo === i.returnTo))
      .sort((a, b) => a.openedAt - b.openedAt);
    // a tie-up is over when the line is tied, and by nothing else
    if (next.kind !== 'tieup' && (runs.some(ADVANCED) || (first !== undefined && runs.length === 0))) continue;
    const open = runs.find((r) => r.status === 'open');
    const last = runs.at(-1);
    // a tie-up whose run was swept before the line was tied opens afresh, and not under its spent name
    const retry = last?.id ?? first;
    return { ...next, node, ...(open ? { openRunId: open.id } : retry ? { retryOf: retry } : {}) };
  }
  return null;
}
export const followKey = (expId: string, p: Pick<Pending, 'node' | 'retryOf'>): string =>
  (p.retryOf ? `again.${p.retryOf}` : `then.${expId}.${p.node.id}`);
