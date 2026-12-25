// The order of a live set (spec 4.7). Pure.
import type { PartyLaunch } from '@/kits/party-play-kit';
import { SET_DEFAULT, SET_IDLE_MS } from '../config';
import type { LiveSet, MemberId, RoundView } from './types';

/** Moonpath may ask for any number; both partners always draw equally often. */
export function launchRounds(rounds?: number): number {
  const n = Number.isFinite(rounds) ? Math.round(rounds!) : SET_DEFAULT;
  const clamped = Math.min(6, Math.max(1, n));
  return clamped + (clamped % 2);
}

export function newSet(p: { first: MemberId; second: MemberId; createdBy: MemberId; rounds: number; now: number; launch?: PartyLaunch }): LiveSet {
  return {
    v: 1, createdBy: p.createdBy, createdAt: p.now, updatedAt: p.now, rounds: p.rounds,
    drawers: Array.from({ length: p.rounds }, (_, i) => (i % 2 === 0 ? p.first : p.second)),
    roundIds: Array.from({ length: p.rounds }, () => null),
    cursor: 0, joined: {}, status: 'open',
    ...(p.launch ? { launch: p.launch } : {}),
  };
}

export const isIdle = (s: LiveSet, now: number): boolean => s.status === 'open' && now - s.updatedAt > SET_IDLE_MS;
export const isOpen = (s: LiveSet, now: number): boolean => s.status === 'open' && s.cursor < s.rounds && !isIdle(s, now);

export type SetViewName = 'gather' | 'choose' | 'picking' | 'play' | 'between' | 'summary';

export function setView(s: LiveSet, rounds: ReadonlyMap<string, Pick<RoundView, 'status'>>, me: MemberId, now: number): SetViewName {
  if (!isOpen(s, now)) return 'summary';
  if (new Set(s.drawers).size > Object.keys(s.joined).length) return 'gather';
  const id = s.roundIds[s.cursor];
  if (!id) return s.drawers[s.cursor] === me ? 'choose' : 'picking';
  const round = rounds.get(id);
  return round && round.status !== 'active' ? 'between' : 'play';
}

/** "Next" on either phone. The second tap changes nothing. */
export function advance(s: LiveSet, index: number, now: number): LiveSet {
  if (s.cursor !== index || s.status === 'done') return s;
  return { ...s, cursor: index + 1, status: index + 1 >= s.rounds ? 'done' : 'open', updatedAt: now };
}

export function withRound(s: LiveSet, index: number, roundId: string, now: number): LiveSet {
  return { ...s, roundIds: s.roundIds.map((id, i) => (i === index ? roundId : id)), updatedAt: now };
}

export const endEarly = (s: LiveSet, now: number): LiveSet =>
  s.status === 'done' ? s : { ...s, status: 'done', endedEarly: true, updatedAt: now };
