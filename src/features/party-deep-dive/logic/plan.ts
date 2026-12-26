// The documents of a dive and the small decisions made from them (spec 4.5, 4.7, 4.9, 4.10 and section 5). Pure.
import { rng } from '@/core/gamekit';
import { slotKind } from './arc';

export type MemberId = string;
export type Depth = 1 | 2 | 3 | 4;
export type Heat = 0 | 1 | 2 | 3;
export type Cap = 2 | 3 | 4;
export type Length = 2 | 3 | 5 | 8;
export type Source = 'deck' | 'ours';

export interface Slot {
  kind: 'prompt' | 'surfacing';
  cardId: string;
  depth: Depth;
  heat: Heat;
  src: 'pack' | 'custom' | 'ours';
  /** Bottles only; shown only after the reveal. */
  authorId?: MemberId;
  swapped?: true;
  drifted?: true;
  inter?: { cardId: string; done?: Record<MemberId, true> };
}

export interface Plan {
  v: 1;
  sessionId: string;
  length: Length;
  source: Source;
  arc: 'standard' | 'connect';
  /** null until both picks are unlocked */
  cap: Cap | null;
  tide?: 'deeper' | 'stay';
  surfaceNow?: true;
  /** key = String(index); absent = not dealt yet */
  slots: Record<string, Slot>;
  seen?: Record<MemberId, Record<string, true>>;
  closed?: Record<MemberId, true>;
}

export interface DepthPick { d: Cap }
export interface Tide { v: 'deeper' }
export interface Answer {
  sessionId: string;
  slot: number;
  cardId: string;
  depth: Depth;
  heat: Heat;
  kind: 'typed' | 'aloud';
  text?: string;
  keep?: true;
}
export interface Draft {
  text: string;
  /** The card it was written for: after a swap the old words must not turn up under the new card. */
  c?: string;
}
export interface WildState { since: number; due: number }

/** What the play kit carries: the turn structure. The words live in the answer documents. */
export type Cfg = { length: Length; source: Source };
export type Step = { i: number };
export type Entry = { k: 'typed' | 'aloud'; c: string };
export type Sum = { cards: number; hearts: number; stories: number };

export const AHEAD_MAX = 3;
export const ANSWER_MAX = 600;
export const COUNTER_FROM = 500;
export const SWAPS_PER_SLOT = 1;
export const DEALER_WAIT_MS = 2500;
export const HERE_BEAT_MS = 10_000;
export const HERE_TTL_MS = 25_000;
export const TYPING_THROTTLE_MS = 2000;
export const TYPING_TTL_MS = 4000;
export const DRAFT_DEBOUNCE_MS = 2000;
export const KEEP_WINDOW_MS = 24 * 3_600_000;
export const ORPHAN_TTL_MS = 45 * 24 * 3_600_000;
export const OURS_MIN = 3;
export const WILD_START: WildState = { since: 0, due: 7 };

export function newPlan(sessionId: string, length: Length, source: Source, slots: Record<string, Slot> = {}): Plan {
  return { v: 1, sessionId, length, source, arc: length === 2 ? 'connect' : 'standard', cap: null, slots };
}

export function withSlot(plan: Plan, i: number, slot: Slot): Plan {
  return { ...plan, slots: { ...plan.slots, [i]: slot } };
}

/** An entry as the play kit knows it: undefined = not sealed or not readable yet, null = skipped. */
export type SeenEntry = Entry | null | undefined;

/** Did this slot float past without an exchange? (spec 4.5) */
export function isDrifted(plan: Plan, i: number, mine: SeenEntry, theirs: SeenEntry): boolean {
  const slot = plan.slots[i];
  if (slot?.drifted) return true;
  if (mine !== undefined && theirs !== undefined) {
    if (mine === null || theirs === null) return true;
    return mine.c !== theirs.c || mine.c !== slot?.cardId;
  }
  return plan.surfaceNow === true && slotKind(plan.length, i) === 'prompt';
}

/** Slots I answered for a card that has since been swapped away: my words belong to no card any more. (spec 4.5) */
export function strandedSlots(plan: Plan, mine: Readonly<Record<number, SeenEntry>>): number[] {
  return Array.from({ length: plan.length }, (_, i) => i).filter((i) => {
    const slot = plan.slots[i];
    const c = mine[i]?.c;
    return slot !== undefined && !slot.drifted && c !== undefined && c !== slot.cardId;
  });
}

/**
 * Is there a card both of us have answered that I have not looked at yet? Goes by the ids of the answer documents
 * (`sid.slot.member`), so it knows before the session does. Its reveal comes before any new card.
 */
export function unopenedPair(plan: Plan, me: MemberId, answerIds: Iterable<string>): boolean {
  const who = new Map<number, Set<string>>();
  for (const id of answerIds) {
    const [sid, slot, member] = id.split('.');
    if (sid !== plan.sessionId || member === undefined) continue;
    const i = Number(slot);
    who.set(i, (who.get(i) ?? new Set<string>()).add(member));
  }
  return [...who].some(([i, members]) => members.size > 1 && members.has(me) && !plan.seen?.[me]?.[i] && !plan.slots[i]?.drifted);
}

/** Quiet sessions get generic notification wording. Decided by what was dealt, never by a pick. */
export function isQuiet(plan: Pick<Plan, 'slots'> | undefined): boolean {
  return Object.values(plan?.slots ?? {}).some((s) => s.depth === 4 || s.heat >= 2);
}

/** Exchanges that stay only when both ask for it. */
export function needsKeep(card: { depth: number; heat: number }): boolean {
  return card.depth === 4 || card.heat >= 2;
}

/** May a wildcard go in front of prompt slot `i`, about to be dealt at `depth`? (spec 4.9; drawing one can still fail) */
export function wildcardDue(plan: Plan, i: number, depth: Depth, state: WildState | undefined): boolean {
  const { since, due } = state ?? WILD_START;
  if (since < due || i <= 0 || plan.arc === 'connect') return false;
  if (slotKind(plan.length, i) === 'surfacing' || depth > 3) return false;
  const slots = Object.values(plan.slots);
  if (slots.some((s) => s.inter)) return false;
  for (let k = i - 1; k >= 0; k--) {
    const s = plan.slots[k];
    if (s?.kind === 'prompt') return s.depth <= 3;
  }
  return true;
}

export const nextWildDue = (sid: string, i: number): number => rng(`${sid}:${i}`).int(6, 8);

export interface OursCard { id: string; depth: Depth }

/**
 * Which shared heart to deal at depth `d`: exactly d if there is one, else the deepest below it; the one answered
 * longest ago first. null = none fits, deal from the deck. (spec 4.10)
 */
export function pickOurs(pool: readonly OursCard[], plan: Plan, d: Depth, lastAnswered: ReadonlyMap<string, number>): string | null {
  const used = new Set(Object.values(plan.slots).map((s) => s.cardId));
  const fits = pool.filter((c) => c.depth <= d && !used.has(c.id));
  if (fits.length === 0) return null;
  const depth = Math.max(...fits.map((c) => c.depth));
  const order = rng(plan.sessionId).shuffle(fits.filter((c) => c.depth === depth).sort((a, b) => (a.id < b.id ? -1 : 1)));
  let best = order[0]!;
  for (const c of order) if ((lastAnswered.get(c.id) ?? 0) < (lastAnswered.get(best.id) ?? 0)) best = c;
  return best.id;
}
