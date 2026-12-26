import type { Bundle, ContentIndex, ErrandDef, TimedTask } from './types';
import { rollShared } from './loot';
import { clamp, int, isObj, pct } from './util';

export function timedProgress(t: TimedTask, nowMs: number): { pct: number; msLeft: number } {
  const total = Math.max(0, int(t.durationMs));
  const gone = clamp(int(nowMs) - int(t.startedAt), 0, total);
  return { pct: total === 0 ? 100 : Math.floor((gone * 100) / total), msLeft: total - gone };
}

/** Whether a timer is done and, for errands, what it brings home. Nothing accrues past the end and nothing is ever lost. */
export function resolveTimed(t: TimedTask, nowMs: number, c: ContentIndex): { done: boolean; rewards?: Bundle } {
  if (!(int(nowMs) >= int(t.startedAt) + Math.max(0, int(t.durationMs)))) return { done: false };
  if (t.kind !== 'errand') return { done: true };
  const p = isObj(t.payload) ? t.payload : {};
  const def = typeof p.errandId === 'string' ? c.get<ErrandDef>('errand', p.errandId) : undefined;
  if (!def) return { done: true, rewards: {} };
  const base = Math.max(0, int(def.rolls));
  const rolls = base + (t.sendOff ? Math.max(1, pct(base, 20)) : 0) + clamp(int(p.bonusRolls), 0, 2);
  const rewards: Bundle = {};
  for (let i = 0; i < Math.min(rolls, 40); i++) {
    for (const d of rollShared(def.lootTableId, int(p.level, 1), t.seedKey, `errand|${i}`, c)) {
      if (d.k === 'material') {
        rewards.mats ??= {};
        rewards.mats[d.id] = (rewards.mats[d.id] ?? 0) + d.n;
      } else if (d.k === 'item') (rewards.items ??= []).push(d.item);
    }
  }
  return { done: true, rewards };
}
