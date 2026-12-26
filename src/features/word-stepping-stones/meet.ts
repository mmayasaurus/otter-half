// Meet in the Middle (spec 4.10): two trails, no turns. Everything follows from the walkers' move documents.
import type { MemberId, Word } from '@/kits/word-kit';
import { isLadderStep } from '@/kits/word-puzzle-kit';
import { MEET_SIDE_MAX } from './rules';
import type { Crossing } from './rules';

export type Side = 'n' | 'f';
/** One move of a walker: a stone laid or a step back; `e` when the ears were on. */
export interface TrailDoc { w?: Word; b?: 1; e?: 1 }
export interface Trail { path: Word[]; steps: number; backs: number; ears: boolean }
export interface MeetDone {
  kind: 'met' | 'spent' | 'swam';
  /** How many moves of each side were counted. Later ones do not exist. */
  n: number;
  f: number;
  total: number;
  nearPath: Word[];
  farPath: Word[];
  ears: boolean;
  at: number;
  by: MemberId;
}
export interface Meet {
  v: 1;
  x: Crossing;
  near: MemberId;
  far: MemberId;
  by: MemberId;
  createdAt: number;
  done?: MeetDone;
}

export const trailId = (meetId: string, side: Side, n: number): string => `${meetId}.${side}.${String(n).padStart(2, '0')}`;

/** A walker's moves in order, up to the first one that has not arrived yet. */
export function trailOf(docs: ReadonlyMap<string, TrailDoc>, meetId: string, side: Side): TrailDoc[] {
  const out: TrailDoc[] = [];
  for (let n = 0; n < MEET_SIDE_MAX; n++) {
    const doc = docs.get(trailId(meetId, side, n));
    if (!doc) break;
    out.push(doc);
  }
  return out;
}

export function foldTrail(docs: readonly TrailDoc[]): Trail {
  const path: Word[] = [];
  let backs = 0;
  for (const d of docs) {
    if (d.w) path.push(d.w);
    else if (d.b) {
      path.pop();
      backs += 1;
    }
  }
  return { path, steps: docs.length, backs, ears: docs.some((d) => d.e === 1) };
}

export interface MeetState { nearTip: Word; farTip: Word; met: boolean; spent: boolean; total: number }

export function meetState(x: Crossing, near: readonly TrailDoc[], far: readonly TrailDoc[]): MeetState {
  const a = foldTrail(near);
  const b = foldTrail(far);
  const nearTip = a.path[a.path.length - 1] ?? x.start;
  const farTip = b.path[b.path.length - 1] ?? x.target;
  const met = a.path.length > 0 && b.path.length > 0 && (nearTip === farTip || isLadderStep(nearTip, farTip));
  return {
    nearTip, farTip, met,
    spent: !met && near.length >= MEET_SIDE_MAX && far.length >= MEET_SIDE_MAX,
    total: a.steps + b.steps + (met && nearTip !== farTip ? 1 : 0),
  };
}

/** What ends the crossing, or null while it goes on. `swam` when a walker gives up. */
export function doneFor(x: Crossing, near: readonly TrailDoc[], far: readonly TrailDoc[], at: number, by: MemberId, swam = false): MeetDone | null {
  const s = meetState(x, near, far);
  const kind = swam ? 'swam' : s.met ? 'met' : s.spent ? 'spent' : null;
  if (!kind) return null;
  const a = foldTrail(near);
  const b = foldTrail(far);
  return { kind, n: near.length, f: far.length, total: s.total, nearPath: a.path, farPath: b.path, ears: a.ears || b.ears, at, by };
}

/** The finished crossing as one chain from the near bank: the far trail turned round, the shared stone once. */
export function joinedPath(x: Crossing, done: Pick<MeetDone, 'nearPath' | 'farPath'>): Word[] {
  const back = [...done.farPath].reverse();
  if (back[0] === done.nearPath[done.nearPath.length - 1]) back.shift();
  return [...done.nearPath, ...back, x.target];
}

/** Why I may not lay `w` here; null when I may. The dictionary has its own say, elsewhere. */
export function meetProblem(w: Word, i: { myBank: Word; theirBank: Word; myPath: readonly Word[] }): 'step' | 'repeat' | 'their-bank' | null {
  if (w === i.theirBank) return 'their-bank';
  if (w === i.myBank || i.myPath.includes(w)) return 'repeat';
  return isLadderStep(i.myPath[i.myPath.length - 1] ?? i.myBank, w) ? null : 'step';
}
