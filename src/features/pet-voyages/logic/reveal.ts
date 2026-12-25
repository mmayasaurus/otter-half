// Replies: when they open, what a stand-in says, and what goes on the postcard (spec 4.7, 4.8). Pure.
import { rng } from '@/core/gamekit';
import type { TraitId, Traits } from '@/kits/pet-otter-kit';
import { otterPicksReply } from '@/kits/pet-world-kit';
import type { Discovery } from '@/kits/pet-world-kit';
import { STANDIN_FILLERS } from '../content/standins';
import type { MemberId, PairKind, ReplyView, ServerTime, StandIn, VoyageDoc, VoyageId } from '../types';
import { VOYAGE } from './config';
import { crewIds } from './phase';

const TRAIT_ORDER: readonly TraitId[] = ['pluck', 'wonder', 'tenderness', 'mischief', 'stillness'];

export function pairOf(a: string, b: string): PairKind {
  return a === b ? 'match' : 'contrast';
}

/** The highest of the five; ties go to the first in the order above. */
export function dominantTrait(traits: Traits): TraitId {
  return TRAIT_ORDER.reduce((best, t) => (traits[t] > traits[best] ? t : best), TRAIT_ORDER[0] as TraitId);
}

export const standInSeed = (voyageId: VoyageId, memberId: MemberId): string => `${voyageId}|${memberId}`;

/** A line in an otter's own voice, for a blank its human left open. */
export function standInLine(traits: Traits, seed: string): string {
  return rng(`${seed}|line`).pick(STANDIN_FILLERS[dominantTrait(traits)]);
}

/** How an otter answers for its human: the world kit picks the reply, the line is ours. */
export function standInReply(discovery: Discovery, traits: Traits, seed: string): StandIn {
  return { replyId: otterPicksReply(discovery, traits, seed), line: standInLine(traits, seed) };
}

export function replyWindow(v: Pick<VoyageDoc, 'fast'>): number {
  return VOYAGE.replyWindowMs / (v.fast ? VOYAGE.fastDivisor : 1);
}

export type RevealDecision =
  | { mode: 'solo' }
  | { mode: 'both'; pair: PairKind }
  | { mode: 'standin'; pair: PairKind; standIns: Record<MemberId, StandIn> };

/** What this phone may open right now; null = keep waiting. A phone never stands in for its own member. */
export function revealDecision(
  v: VoyageDoc, replies: readonly ReplyView[], me: MemberId, at: ServerTime, standIn: (memberId: MemberId) => StandIn | null,
): RevealDecision | null {
  if (!v.story || v.reveal) return null;
  const crew = crewIds(v);
  if (!crew.includes(me)) return null;
  const mine = replies.find((r) => r.memberId === me);
  if (!mine || mine.replyId === undefined) return null;
  const other = crew.find((id) => id !== me);
  if (other === undefined) return { mode: 'solo' };
  const theirs = replies.find((r) => r.memberId === other);
  if (theirs) {
    return theirs.locked || theirs.replyId === undefined ? null : { mode: 'both', pair: pairOf(mine.replyId, theirs.replyId) };
  }
  if (at < mine.createdAt + replyWindow(v)) return null;
  const s = standIn(other);
  return s ? { mode: 'standin', standIns: { [other]: s }, pair: pairOf(mine.replyId, s.replyId) } : null;
}

/** The pair as it stands now: a late real reply counts instead of the stand-in. */
export function currentPair(v: VoyageDoc, replies: readonly ReplyView[]): PairKind | undefined {
  const ids = crewIds(v).map((id) => replies.find((r) => r.memberId === id && !r.locked)?.replyId ?? v.reveal?.standIns?.[id]?.replyId);
  return ids.length === 2 && ids[0] !== undefined && ids[1] !== undefined ? pairOf(ids[0], ids[1]) : undefined;
}

export interface PostcardLine { memberId: MemberId; text: string; by: 'self' | 'auto' | 'standin' }
const META_KEYS = 8;
const META_TEXT = 140;

/**
 * Who wrote what on the card. The inventory is shared, so a line that is still sealed to anyone is left out:
 * while a stand-in fills one seat, the one who really answered is not on the card yet.
 */
export function postcardLines(
  v: VoyageDoc, replies: readonly ReplyView[], textFor: (memberId: MemberId, answer: string) => string,
): PostcardLine[] {
  if (!v.reveal) return [];
  const crew = crewIds(v);
  const real = (id: MemberId): ReplyView | undefined => replies.find((r) => r.memberId === id && !r.locked && r.replyId !== undefined);
  const allIn = crew.every((id) => real(id));
  return crew.flatMap((id): PostcardLine[] => {
    const mine = real(id);
    if (mine && allIn) return [{ memberId: id, text: textFor(id, mine.line ?? ''), by: mine.auto ? 'auto' : 'self' }];
    const s = v.reveal?.standIns?.[id];
    return s && !allIn ? [{ memberId: id, text: textFor(id, s.line), by: 'standin' }] : [];
  });
}

/** Flat facts for the goods inventory: at most eight keys, all of them ones the Field Notes read. */
export function postcardMeta(id: VoyageId, v: Pick<VoyageDoc, 'story' | 'loot' | 'crew' | 'launchedBy'>, lines: readonly PostcardLine[]): Record<string, string> {
  const clip = (s: string): string => Array.from(s).slice(0, META_TEXT).join('');
  const all: [string, string][] = [
    ['voyageId', id],
    ['discoveryId', v.story?.discoveryId ?? ''],
    ['day', v.loot?.day ?? ''],
    ['crew', crewIds(v as VoyageDoc).join(',')],
    ...lines.flatMap((l): [string, string][] => [[`line.${l.memberId}`, clip(l.text)], [`by.${l.memberId}`, l.by]]),
  ];
  return Object.fromEntries(all.filter(([, value]) => value !== '').slice(0, META_KEYS));
}

// ---- what a viewer sees in the replies block -----------------------------------------------------------------------

export type ReplyFace =
  | { kind: 'real'; memberId: MemberId; replyId: string; line: string; auto: boolean }
  | { kind: 'sealed'; memberId: MemberId }
  | { kind: 'standin'; memberId: MemberId; replyId: string; line: string }
  | { kind: 'none'; memberId: MemberId };

export interface RepliesView {
  state: 'ask' | 'waiting' | 'theirs-sealed' | 'open' | 'open-standin' | 'standin-for-me' | 'outside-sealed' | 'outside-none';
  /** in crew order */
  faces: ReplyFace[];
  /** the guess an otter made before its human answered after all */
  footnotes: { memberId: MemberId; replyId: string; line: string }[];
}

export function repliesView(v: VoyageDoc, replies: readonly ReplyView[], me: MemberId | undefined): RepliesView {
  const crew = crewIds(v);
  const faces = crew.map((memberId): ReplyFace => {
    const r = replies.find((x) => x.memberId === memberId);
    if (r && !r.locked && r.replyId !== undefined) return { kind: 'real', memberId, replyId: r.replyId, line: r.line ?? '', auto: r.auto === true };
    if (r) return { kind: 'sealed', memberId };
    const s = v.reveal?.standIns?.[memberId];
    return s ? { kind: 'standin', memberId, ...s } : { kind: 'none', memberId };
  });
  const footnotes = faces.flatMap((f) => {
    const s = f.kind === 'real' ? v.reveal?.standIns?.[f.memberId] : undefined;
    return s ? [{ memberId: f.memberId, ...s }] : [];
  });
  const mine = faces.find((f) => f.memberId === me);
  const others = faces.filter((f) => f.memberId !== me);
  const state = ((): RepliesView['state'] => {
    if (!mine) return v.reveal ? (faces.some((f) => f.kind === 'standin') ? 'open-standin' : 'open') : faces.some((f) => f.kind !== 'none') ? 'outside-sealed' : 'outside-none';
    if (mine.kind === 'standin') return 'standin-for-me';
    if (mine.kind !== 'real') return others.some((f) => f.kind === 'sealed' || f.kind === 'real') ? 'theirs-sealed' : 'ask';
    if (others.every((f) => f.kind === 'real')) return 'open';
    return others.some((f) => f.kind === 'standin') ? 'open-standin' : 'waiting';
  })();
  return { state, faces, footnotes };
}
