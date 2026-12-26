// The weekly window, what a round looks like from here, and when a sealed set opens (spec 4.4, 4.5). Pure.
import type { BatchOp, Json } from '@/core/sdk';
import { LIMITS } from '../types';
import type { KeptReply, LocalDay, Reply, ReplyRow, Round, RoundDocView, Things, TideSet } from '../types';
import { addDays, dayInWeek, nextRound, weekOf } from './weeks';

export const ROUNDS = 'pet-journal.rounds';
export const REPLIES = 'pet-journal.replies';
export const SEAL_MS = 24 * 60 * 60 * 1000;

export const setId = (round: Round, member: string): string => `${round}.${member}`;
export const ownId = (round: Round, member: string): string => `${round}.${member}.own`;
export const sealKey = (round: Round): string => `r.${round}`;
const SET_ID = /^(\d{4}-W\d{2})\.([^.]+)(\.own)?$/;
export function parseSetId(id: string): { round: Round; member: string; own: boolean } | null {
  const m = SET_ID.exec(id);
  return m ? { round: m[1], member: m[2], own: m[3] !== undefined } : null;
}

/** My window for a round: from day T inside that ISO week, seven days long. */
export function windowOf(round: Round, T: number): { from: LocalDay; to: LocalDay } {
  const from = dayInWeek(round, T);
  return { from, to: addDays(from, 6) };
}
export function currentRound(today: LocalDay, T: number): Round {
  const week = weekOf(today);
  return today >= dayInWeek(week, T) ? week : nextRound(week, -1);
}

export type Pick = { round: Round; why: 'mine' | 'join' };
/** The round that is open to me right now, or null. `mine` includes sets kept just for me. */
export function pickRound(i: { today: LocalDay; T: number; off: boolean; mine: Round[]; theirs: Round[] }): Pick | null {
  const current = currentRound(i.today, i.T);
  const free = (r: Round): boolean => !i.mine.some((m) => m >= r);
  const latest = weekOf(addDays(i.today, 1)); // a partner a time zone ahead may already be in the next week
  const ahead = i.theirs.filter((r) => r > current && r <= latest && free(r)).sort().at(-1);
  if (ahead) return { round: ahead, why: 'join' };
  if (!free(current)) return null;
  if (i.theirs.includes(current)) return { round: current, why: 'join' };
  return i.off ? null : { round: current, why: 'mine' };
}
/** The first day of my next window that is not covered by a set I already wrote. */
export function nextOpening(i: { today: LocalDay; T: number; mine: Round[] }): LocalDay {
  const last = i.mine.length ? [...i.mine].sort().at(-1) as Round : '';
  let r = nextRound(currentRound(i.today, i.T));
  while (r <= last || windowOf(r, i.T).from <= i.today) r = nextRound(r);
  return windowOf(r, i.T).from;
}

export type RoundState = 'none' | 'theirs-sealed' | 'theirs-open' | 'mine-sealed' | 'mine-open' | 'both-open' | 'settling' | 'own';
export function roundState(mine?: RoundDocView, theirs?: RoundDocView): RoundState {
  if (mine?.mode === 'own') return 'own';
  if (!mine) return !theirs ? 'none' : theirs.open ? 'theirs-open' : 'theirs-sealed';
  if (!theirs) return mine.open ? 'mine-open' : 'mine-sealed';
  return mine.open && theirs.open ? 'both-open' : 'settling';
}

/** Ids of my sealed sets that are due to open: a day has passed, or my partner's is open already. */
export function revealsDue(mine: RoundDocView[], theirs: RoundDocView[], now: number): string[] {
  return mine
    .filter((m) => m.mode === 'sealed' && !m.open && !m.pending)
    .filter((m) => now >= m.at + SEAL_MS || theirs.some((t) => t.round === m.round && t.open))
    .map((m) => m.id);
}

/** Trims, cuts to length and drops an empty "because". */
export function cleanThings(things: readonly { text: string; why?: string }[]): Things {
  return [0, 1, 2].map((i) => {
    const text = (things[i]?.text ?? '').trim().slice(0, LIMITS.tide);
    const why = (things[i]?.why ?? '').trim().slice(0, LIMITS.tide);
    return why && text ? { text, why } : { text };
  }) as Things;
}
export const canSeal = (t: readonly { text: string }[]): boolean => Boolean(t[2]?.text.trim() && (t[0]?.text.trim() || t[1]?.text.trim()));
export const canKeep = (t: readonly { text: string }[]): boolean => t.some((x) => x.text.trim());

/** What is worth keeping of the replies when something is taken back: the newest six, oldest first. */
export function foldReplies(kept: KeptReply[] | undefined, replies: readonly Reply[]): KeptReply[] {
  const fresh = replies.map((r): KeptReply => ({
    kind: r.kind, at: r.at,
    ...(r.paw ? { paw: r.paw } : {}), ...(r.askId ? { askId: r.askId } : {}), ...(r.text ? { text: r.text } : {}),
  }));
  return [...(kept ?? []), ...fresh].sort((a, b) => a.at - b.at).slice(-LIMITS.kept);
}

/** An opened set of mine goes home: the shared document is deleted, a private one takes its place, in one batch. */
export function planTakeBackSet(set: TideSet, me: string, replies: readonly ReplyRow[]): BatchOp[] {
  const id = setId(set.round, me);
  const kept = foldReplies(set.kept, replies.filter((r) => r.target === id));
  const own: TideSet = { ...set, mode: 'own', ...(kept.length ? { kept } : {}) };
  return [
    { op: 'del', coll: ROUNDS, id },
    { op: 'set', coll: ROUNDS, id: ownId(set.round, me), data: own as unknown as Json, opts: { private: true } },
    ...replies.filter((r) => r.target === id).map((r): BatchOp => ({ op: 'del', coll: REPLIES, id: r.id })),
  ];
}
