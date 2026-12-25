// The Cove at a glance: what the scene draws and the one thing it offers (spec 4.17). Pure.
import type { OtterFace, OtterPose, PairScene } from '@/kits/pet-otter-kit';
import { WARMTH, POOL, WHERE_SCENE, fill } from '../content/copy';
import { COVE } from '../constants';
import type { TodayRow, Whereabouts } from '../types';
import { roundedTime } from './whereLogic';

export type PeekAction =
  | { kind: 'raft-up' } | { kind: 'paw'; row: TodayRow } | { kind: 'tick'; row: TodayRow } | { kind: 'squeeze' } | { kind: 'open' };

export function peekAction(i: { inWindow: boolean; held: boolean; rows: readonly TodayRow[]; resting: boolean; squeezed: boolean }): PeekAction {
  if (i.inWindow && !i.held) return { kind: 'raft-up' };
  const paw = i.rows.find((r) => r.awaitingMyPaw);
  if (paw) return { kind: 'paw', row: paw };
  const due = i.rows.find((r) => r.due);
  if (due) return { kind: 'tick', row: due };
  if (i.resting && !i.squeezed) return { kind: 'squeeze' };
  return { kind: 'open' };
}

const LOOK: Record<Whereabouts['state'], { pose: OtterPose; face: OtterFace }> = {
  home: { pose: 'float', face: 'content' },
  voyage: { pose: 'float', face: 'content' },
  resting: { pose: 'nap-blanket', face: 'sleepy' },
  asleep: { pose: 'sleep-kelp', face: 'sleepy' },
  sheltering: { pose: 'breathe', face: 'calm' },
};
export interface SceneOtter { id: string; name: string; where: Whereabouts }
export interface Scene {
  scene: PairScene;
  poses?: [OtterPose, OtterPose];
  faces?: [OtterFace, OtterFace];
  away: string[];
  label: string;
}
/** `otters` in drawing order. Tonight's raft shows both asleep, paws held. */
export function sceneFor(otters: readonly SceneOtter[], rafted: boolean, zone?: string): Scene {
  const away = otters.filter((o) => o.where.state === 'voyage').map((o) => o.id);
  if (rafted && away.length === 0 && otters.length === 2) return { scene: 'raft-up', away, label: `${WHERE_SCENE.rafted}.` };
  const [a, b] = [otters[0], otters[1]].map((o) => LOOK[o?.where.state ?? 'home']);
  const label = otters
    .map((o) => `${fill(WHERE_SCENE[o.where.state], { name: o.name, time: o.where.state === 'voyage' ? roundedTime(o.where.until, zone) : undefined })}.`)
    .join(' ');
  return { scene: 'float', poses: [a.pose, b.pose], faces: [a.face, b.face], away, label };
}

/** Four steps from a first curl of steam to as warm as it gets. */
export function warmthWords(now: number): string {
  const step = now >= COVE.warmthBank ? 3 : now >= COVE.loftSteps[1] ? 2 : now >= COVE.loftSteps[0] ? 1 : 0;
  return WARMTH.levels[step];
}

/** The pool in words, without numbers. */
export function poolWords(level: number, tiers: readonly [number, number, number]): string {
  if (level <= 0) return POOL.empty;
  const next = tiers.findIndex((t) => level < t);
  if (next === -1) return POOL.full;
  const from = next === 0 ? 0 : tiers[next - 1];
  const part = (level - from) / (tiers[next] - from);
  const how = POOL.how[part < 0.15 ? 0 : part < 0.4 ? 1 : part < 0.65 ? 2 : part < 0.88 ? 3 : 4];
  return fill([POOL.toFirst, POOL.pastFirst, POOL.pastSecond][next], { how });
}
