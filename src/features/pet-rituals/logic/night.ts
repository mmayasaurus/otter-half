// Nights and the Raft Up scene. Pure apart from reading the device's time zone through Date.
import { day } from '@/core/services';
import type { RaftUpView } from '@/kits/pet-cove-kit';
import { nightKey } from '@/kits/pet-cove-kit';
import { LANTERN, RAFT } from '../constants';

/** The next local 05:00 strictly after `atMs`. */
function nextMorning(atMs: number): number {
  const d = new Date(atMs);
  d.setHours(LANTERN.nightEndHour, 0, 0, 0);
  if (d.getTime() <= atMs) d.setDate(d.getDate() + 1);
  return d.getTime();
}
/** An otter sleeps for eight hours or until morning, whichever is later. */
export const asleepUntil = (atMs: number): number => Math.max(atMs + RAFT.asleepMinMs, nextMorning(atMs));

export const lastNight = (atMs: number): string => day.add(nightKey(atMs), -1);

export type RaftKey = 'open' | 'theirs' | 'mine' | 'rafted';
export function raftKey(raft: Pick<RaftUpView, 'state' | 'mine'>): RaftKey {
  if (raft.state === 'rafted') return 'rafted';
  if (raft.mine) return 'mine';
  return raft.state === 'kelp-solo' ? 'theirs' : 'open';
}

export const minutesOfDay = (atMs: number): number => {
  const d = new Date(atMs);
  return d.getHours() * 60 + d.getMinutes();
};
/** Scene light from the local hour. */
export function timeOfDay(atMs: number): 'dawn' | 'day' | 'dusk' | 'night' {
  const h = new Date(atMs).getHours();
  return h >= 5 && h <= 7 ? 'dawn' : h >= 8 && h <= 16 ? 'day' : h >= 17 && h <= 19 ? 'dusk' : 'night';
}

/** The same line all night, another one tomorrow. */
export function pick<T>(list: readonly T[], seed: string): T {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return list[(h >>> 0) % list.length];
}
