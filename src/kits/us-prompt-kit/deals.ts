// How two phones agree on a deal (spec section 4.9): a deal is a small set of write-once documents in a
// monthly shard, and the current state is resolveDeal(docs), a pure function. No compare-and-set anywhere.
import { monthOf } from './days';
import type { AnswerForm, DealRef, DealtCardData, Depth, PackKind, Setting } from './types';

export const DEALS_PREFIX = 'us-prompt-kit.deals.';
export const MAX_CHAIN = 12;            // swaps per index before a card is veiled instead of swapped
export const MANUAL_SWAPS = 3;          // visible swaps per index
const SLOT_RE = /^[A-Za-z0-9._-]{1,44}$/;

/** What a swap needs to know about the options of the deal, so that either phone can replace a card. */
export interface MadeWith {
  kind?: PackKind; packs?: string[]; minutes?: number; setting: Setting; dive?: boolean;
  forms?: AnswerForm[]; vars?: { memory?: string }; exclude?: string[];
  /** Cards count as shown one by one, when a screen reports them. Stored, so that both phones keep to it. */
  markLater?: true;
}

/** A hold that is over. It stays on record: a swap made while the card was held never counts, not even afterwards. */
export interface HoldSpan { promptId: string; from: number; to: number }

export type DealDoc =
  | { k: 'base'; slot: string; at: number; seed: string; cap: Depth; recycled: boolean; cards: DealtCardData[]; madeWith: MadeWith }
  | { k: 'swap'; slot: string; index: number; at: number; replaces: string; card: DealtCardData }
  | { k: 'hold'; slot: string; index: number; at: number; promptId: string; was?: HoldSpan[] }
  | { k: 'released'; slot: string; index: number; at: number; was: HoldSpan[] }
  | { k: 'pact'; slot: string; at: number; both?: true };

export type BaseDoc = Extract<DealDoc, { k: 'base' }>;
export type SwapDoc = Extract<DealDoc, { k: 'swap' }>;
export type HoldDoc = Extract<DealDoc, { k: 'hold' }>;
export type ReleasedDoc = Extract<DealDoc, { k: 'released' }>;
export type PactDoc = Extract<DealDoc, { k: 'pact' }>;

export type MemberTag = 'a' | 'b';

/** slot id = `${scope}.${day}` + (n ? `.${n}` : ''); [A-Za-z0-9._-], at most 44 characters. */
export function slotOf(ref: DealRef): string {
  const slot = `${ref.scope}.${ref.day}${ref.n ? `.${ref.n}` : ''}`;
  if (!SLOT_RE.test(slot)) {
    throw new Error(`us-prompt-kit: slot "${slot}" must be 1-44 characters of [A-Za-z0-9._-]`);
  }
  return slot;
}

export function shardOf(ref: Pick<DealRef, 'day'>): string {
  return `${DEALS_PREFIX}${monthOf(ref.day)}`;
}

/** 'a' for the member who joined first (ties: the smaller id), 'b' for the other. */
export function memberTag(meId: string, members: readonly { id: string; joinedAt: number }[]): MemberTag {
  const sorted = members.slice().sort((x, y) => (x.joinedAt - y.joinedAt) || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  return sorted.length > 1 && sorted[1]!.id === meId ? 'b' : 'a';
}

export const baseId = (slot: string, tag: MemberTag) => `${slot}.b.${tag}`;
export const swapId = (slot: string, index: number, gen: number, tag: MemberTag) => `${slot}.s${index}.${gen}.${tag}`;
export const holdId = (slot: string, index: number, tag: MemberTag) => `${slot}.h${index}.${tag}`;
export const pactId = (slot: string, tag: MemberTag) => `${slot}.p.${tag}`;

export interface ResolvedCard {
  index: number;
  card: DealtCardData;
  at: number;                 // when this card became current
  held: boolean;
  holdTags: MemberTag[];      // who holds it (used only to know whether MY hold exists)
  chain: number;              // swaps applied to this index
  swapsLeft: number;          // max(0, 3 - chain)
  passed: DealtCardData[];    // earlier cards of this index, oldest first
  passedAt: number[];         // when each of them was replaced
}

export interface Resolved {
  slot: string;
  baseId: string | null;
  base: BaseDoc | null;
  cards: ResolvedCard[];
  cap: Depth;
  recycled: boolean;
  passed: string[];           // prompt ids replaced along the chosen base's chains
  everInSlot: string[];       // every prompt id that is or was in this slot, in any base or swap
  pact: { tags: MemberTag[]; both: boolean; agreed: boolean };
}

interface Entry<T> { id: string; data: T }

function tagOfId(id: string): MemberTag {
  return id.endsWith('.b') ? 'b' : 'a';
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

function validCard(c: unknown): c is DealtCardData {
  return isObj(c) && isObj(c.prompt) && typeof (c.prompt as { id?: unknown }).id === 'string'
    && typeof (c.prompt as { text?: unknown }).text === 'string';
}

function byAtThenId<T extends { at: number }>(a: Entry<T>, b: Entry<T>): number {
  return (a.data.at - b.data.at) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

interface Hold { index: number; tag: MemberTag; promptId: string; from: number; to: number }   // to: Infinity = still held

const isSpan = (s: unknown): s is HoldSpan =>
  isObj(s) && typeof s.promptId === 'string' && typeof s.from === 'number' && typeof s.to === 'number';

function holdsOf(id: string, d: HoldDoc | ReleasedDoc): Hold[] {
  const common = { index: d.index, tag: tagOfId(id) };
  const spans: Hold[] = (Array.isArray(d.was) ? d.was : []).filter(isSpan).map((s) => ({ ...common, ...s }));
  if (d.k === 'hold') spans.push({ ...common, promptId: d.promptId, from: d.at, to: Infinity });
  return spans;
}

const MAX_SPANS = 60;                                 // answering and taking back over and over stays a small document

/** What a hold document becomes when its author takes the answer back; undefined when there is nothing to take back. */
export function released(doc: DealDoc | undefined, at: number): ReleasedDoc | undefined {
  if (doc?.k !== 'hold') return undefined;
  const { slot, index } = doc;
  return { k: 'released', slot, index, at, was: [...(doc.was ?? []), { promptId: doc.promptId, from: doc.at, to: Math.max(doc.at, at) }].slice(-MAX_SPANS) };
}

function resolveBase(base: Entry<BaseDoc>, swaps: Entry<SwapDoc>[], holds: Hold[]): ResolvedCard[] {
  return base.data.cards.map((first, index) => {
    let cur = first;
    let curAt = base.data.at;
    const used = new Set<string>();
    const passed: DealtCardData[] = [];
    const passedAt: number[] = [];
    const mine = swaps.filter((s) => s.data.index === index);
    const myHolds = holds.filter((h) => h.index === index);
    let held = false;
    let holdTags: MemberTag[] = [];
    for (let step = 0; ; step++) {
      const matching = myHolds.filter((h) => h.promptId === cur.prompt.id);
      const active = matching.filter((h) => h.to === Infinity);
      held = active.length > 0;
      holdTags = active.map((h) => h.tag).sort();
      if (step >= MAX_CHAIN) break;
      const next = mine
        .filter((s) => !used.has(s.id) && s.data.replaces === cur.prompt.id && s.data.at >= curAt
          && !matching.some((h) => s.data.at >= h.from && s.data.at < h.to))
        .sort(byAtThenId)[0];
      if (!next) break;
      used.add(next.id);
      passed.push(cur);
      passedAt.push(next.data.at);
      cur = next.data.card;
      curAt = next.data.at;
    }
    const chain = passed.length;
    return {
      index, card: cur, at: curAt, held, holdTags, chain,
      swapsLeft: Math.max(0, MANUAL_SWAPS - chain), passed, passedAt,
    };
  });
}

/**
 * Resolve the documents of one slot. `docs` may be the whole monthly shard: documents of other slots, deleted
 * documents and malformed ones are ignored. Any order of arrival gives the same result.
 */
export function resolveDeal(slot: string, docs: readonly { id: string; data: unknown }[]): Resolved {
  const bases: Entry<BaseDoc>[] = [];
  const swaps: Entry<SwapDoc>[] = [];
  const holds: Hold[] = [];
  const pacts: Entry<PactDoc>[] = [];
  for (const doc of docs) {
    const d = doc.data;
    if (!isObj(d) || d.slot !== slot || typeof d.at !== 'number') continue;
    if (d.k === 'base' && Array.isArray(d.cards) && d.cards.every(validCard)) bases.push({ id: doc.id, data: d as unknown as BaseDoc });
    else if (d.k === 'swap' && typeof d.index === 'number' && typeof d.replaces === 'string' && validCard(d.card)) {
      swaps.push({ id: doc.id, data: d as unknown as SwapDoc });
    } else if (d.k === 'hold' && typeof d.index === 'number' && typeof d.promptId === 'string') {
      holds.push(...holdsOf(doc.id, d as unknown as HoldDoc));
    } else if (d.k === 'released' && typeof d.index === 'number') {
      holds.push(...holdsOf(doc.id, d as unknown as ReleasedDoc));
    } else if (d.k === 'pact') pacts.push({ id: doc.id, data: d as unknown as PactDoc });
  }

  const pactTags = [...new Set(pacts.map((p) => tagOfId(p.id)))].sort();
  const both = pacts.some((p) => p.data.both === true);
  const pact = { tags: pactTags, both, agreed: both || pactTags.length >= 2 };

  const ever = new Set<string>();
  for (const b of bases) for (const c of b.data.cards) ever.add(c.prompt.id);
  for (const s of swaps) { ever.add(s.data.card.prompt.id); ever.add(s.data.replaces); }
  const everInSlot = [...ever].sort();

  if (bases.length === 0) {
    return { slot, baseId: null, base: null, cards: [], cap: 1, recycled: false, passed: [], everInSlot, pact };
  }

  const candidates = bases.map((base) => {
    const cards = resolveBase(base, swaps, holds);
    const answered = holds.filter((h) => cards.some((c) => c.index === h.index && c.card.prompt.id === h.promptId));
    const active = answered.filter((h) => h.to === Infinity);
    const counting = active.length > 0 ? active : answered;
    return {
      base, cards, rank: active.length > 0 ? 0 : answered.length > 0 ? 1 : 2,
      firstHold: counting.reduce((min, h) => Math.min(min, h.from), Infinity),
    };
  });
  // Held bases beat ones that were held once, and those beat untouched ones; then the earliest hold, base and id.
  candidates.sort((x, y) => (x.rank - y.rank) || (x.firstHold === y.firstHold ? 0 : x.firstHold - y.firstHold) || byAtThenId(x.base, y.base));
  const chosen = candidates[0]!;
  const passed: string[] = [];
  for (const c of chosen.cards) for (const p of c.passed) if (!passed.includes(p.prompt.id)) passed.push(p.prompt.id);
  const anyRecycled = chosen.base.data.recycled === true;
  return {
    slot, baseId: chosen.base.id, base: chosen.base.data, cards: chosen.cards,
    cap: chosen.base.data.cap, recycled: anyRecycled, passed, everInSlot, pact,
  };
}
