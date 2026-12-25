// Growth stages: the table and the pure functions over cumulative tide days.
import { STAGE_TEXT } from './content';
import type { OtterStage } from './types';

export const STAGES: { id: OtterStage; name: string; fromTideDays: number; blurb: string }[] = [
  { id: 'fluff', fromTideDays: 0, ...STAGE_TEXT.fluff },
  { id: 'paddler', fromTideDays: 5, ...STAGE_TEXT.paddler },
  { id: 'pocketer', fromTideDays: 14, ...STAGE_TEXT.pocketer },
  { id: 'forager', fromTideDays: 30, ...STAGE_TEXT.forager },
  { id: 'raftmate', fromTideDays: 55, ...STAGE_TEXT.raftmate },
  { id: 'keystone', fromTideDays: 90, ...STAGE_TEXT.keystone },
];

/** Root scale, head scale, idle bob (rig units and seconds) for each stage (spec 4.4). */
export const STAGE_SHAPE: Record<OtterStage, { scale: number; head: number; bob: number; bobSec: number; pitch: number }> = {
  fluff: { scale: 0.72, head: 1.18, bob: 6, bobSec: 2.2, pitch: 3 },
  paddler: { scale: 0.82, head: 1.1, bob: 4.5, bobSec: 2.8, pitch: 1 },
  pocketer: { scale: 0.9, head: 1.04, bob: 3, bobSec: 3.6, pitch: 0 },
  forager: { scale: 0.96, head: 1, bob: 3, bobSec: 3.6, pitch: 0 },
  raftmate: { scale: 1, head: 1, bob: 3, bobSec: 3.6, pitch: 0 },
  keystone: { scale: 1, head: 1, bob: 3, bobSec: 3.6, pitch: 0 },
};

const days = (tideDays: number): number => (Number.isFinite(tideDays) ? Math.floor(tideDays) : -1);

/** Thresholds are inclusive (5 is Paddler); anything below 0 or not finite is Fluff. */
export function stageFor(tideDays: number): OtterStage {
  const n = days(tideDays);
  let stage: OtterStage = 'fluff';
  for (const s of STAGES) if (n >= s.fromTideDays) stage = s.id;
  return stage;
}

/** Next threshold minus floor(tideDays); null from Keystone up. */
export function daysToNextStage(tideDays: number): number | null {
  const n = Math.max(0, days(tideDays));
  const next = STAGES.find((s) => s.fromTideDays > n);
  return next ? next.fromTideDays - n : null;
}

/** 0..5; an unknown stage counts as Fluff. */
export function stageIndex(stage: OtterStage): number {
  return Math.max(0, STAGES.findIndex((s) => s.id === stage));
}

export const isStage = (v: unknown): v is OtterStage => typeof v === 'string' && STAGES.some((s) => s.id === v);

/** The later of two stages: a stage is never taken away. */
export function laterStage(a: OtterStage, b: OtterStage): OtterStage {
  return stageIndex(a) >= stageIndex(b) ? a : b;
}
