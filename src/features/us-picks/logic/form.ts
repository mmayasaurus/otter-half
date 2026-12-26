// The start screen's form: a pool of chips, and what each way in fills it with (spec 3.2).
import {
  HANDFUL, OPTIONS_MAX, POOL_MAX, QUESTION_MAX, type Deck, type DeckCard, type Draft, type DraftChip, type LocalDay, type OpenMode,
  type Option, type Pick, type SavedSet, type Tool, type UsRef,
} from '../types';
import { dealHandful, type History } from './deal';
import { MODE_RANGE, addTitles, cleanTitle, defaultMode, defaultTool, isOpenMode, titleKey, toolFits } from './options';

export type Chip = DraftChip;
export const chipKey = (c: { title: string }): string => titleKey(c.title);
export const countOn = (pool: readonly Chip[]): number => pool.filter((c) => c.on).length;
export const chosen = (pool: readonly Chip[]): Chip[] => pool.filter((c) => c.on);

/** Adds what is new. Chips go in switched on while there is room for them. */
export function addChips(pool: readonly Chip[], more: readonly Omit<Chip, 'on'>[]): Chip[] {
  const known = new Set(pool.map(chipKey));
  let on = countOn(pool);
  const out = [...pool];
  for (const c of more) {
    const title = cleanTitle(c.title);
    const key = titleKey(title);
    if (!title || known.has(key) || out.length >= POOL_MAX) continue;
    known.add(key);
    out.push({ ...c, title, on: on < OPTIONS_MAX });
    on += 1;
  }
  return out;
}
export function addTyped(pool: readonly Chip[], text: string): { pool: Chip[]; added: number; repeats: number; full: boolean } {
  const { added, repeats } = addTitles(pool, text);
  const next = addChips(pool, added.map((title) => ({ title })));
  return { pool: next, added: next.length - pool.length, repeats, full: next.slice(pool.length).some((c) => !c.on) || next.length - pool.length < added.length };
}
/** null when a seventeenth would go in. */
export function toggleChip(pool: readonly Chip[], key: string): Chip[] | null {
  const chip = pool.find((c) => chipKey(c) === key);
  if (chip && !chip.on && countOn(pool) >= OPTIONS_MAX) return null;
  return pool.map((c) => (chipKey(c) === key ? { ...c, on: !c.on } : c));
}
export const removeChip = (pool: readonly Chip[], key: string): Chip[] => pool.filter((c) => chipKey(c) !== key);
/** Keeps the first `n` that are switched on. */
export function trimPool(pool: readonly Chip[], n: number): Chip[] {
  let on = 0;
  return pool.map((c) => (c.on && ++on > n ? { ...c, on: false } : c));
}
const cardChip = (c: DeckCard): Omit<Chip, 'on'> => ({ title: c.title, emoji: c.emoji, src: c.id });
/** A new handful in place of every deck card, ticked or not. What somebody typed stays. */
export const swapHandful = (pool: readonly Chip[], hand: readonly DeckCard[]): Chip[] => {
  const typed = pool.filter((c) => !c.src);
  const dealt = addChips([], hand.map(cardChip)).filter((c) => !typed.some((t) => chipKey(t) === chipKey(c)));
  let on = countOn(typed);
  return [...dealt.map((c) => ({ ...c, on: ++on <= OPTIONS_MAX })), ...typed];
};

export interface DealWorld { decks: readonly Deck[]; hidden: ReadonlySet<string>; history: History; today: LocalDay; apart: boolean; favourites: boolean }

/** `behind`: cards that have just been on the table go to the back of the queue. */
export function dealDeck(deck: Deck, size: number, seed: string, w: DealWorld, behind: ReadonlySet<string> = new Set()): DeckCard[] {
  return dealHandful({
    cards: deck.cards, hidden: w.hidden, today: w.today, apart: w.apart, favourites: w.favourites, seed, size,
    memory: (c) => (behind.has(c.id) ? { ...w.history.bySrc.get(c.id), lastOfferedAt: Number.MAX_SAFE_INTEGER } : w.history.bySrc.get(c.id)),
  });
}
/** How many a way of deciding is happiest with. */
export const handSize = (mode: string): number => (isOpenMode(mode) ? Math.min(HANDFUL, MODE_RANGE[mode][1]) : HANDFUL);

export interface Prefill {
  origin: string;
  question: string;
  pool: Chip[];
  /** suggested; follows the count until somebody chooses */
  wanted?: string;
  /** chosen for them by the way in: stays put */
  mode?: OpenMode;
  tool?: Tool;
  best3?: boolean;
  theyList?: boolean;
  emoji: string;
  deckId?: string;
  setId?: string;
  from?: UsRef;
  /** /new/again: the pick this one follows */
  after?: Pick;
}
export const DEFAULT_EMOJI = '⚖️';

export function fromDeck(deck: Deck, origin: string, seed: string, w: DealWorld): Prefill {
  const hand = dealDeck(deck, handSize(deck.mode), seed, w);
  return { origin, question: deck.question, pool: addChips([], hand.map(cardChip)), wanted: deck.mode, emoji: deck.emoji, deckId: deck.id };
}
export function fromSet(set: SavedSet, origin: string, seed: string, w: DealWorld): Prefill {
  const rows = Object.entries(set.options).map(([id, o]) => ({ id, ...o })).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  const max = isOpenMode(set.mode) ? MODE_RANGE[set.mode][1] : OPTIONS_MAX;
  const hiddenHere = new Set(rows.filter((r) => r.src && w.hidden.has(r.src)).map((r) => r.id));
  const on = rows.length <= max ? new Set(rows.map((r) => r.id)) : new Set(dealHandful({
    cards: rows, hidden: hiddenHere, today: w.today, apart: false, favourites: w.favourites, seed,
    size: set.mode === 'tide' ? max : handSize(set.mode), memory: (r) => w.history.byTitle.get(titleKey(r.title)),
  }).map((r) => r.id));
  return {
    origin, question: set.question, wanted: set.mode, emoji: set.emoji, setId: set.id,
    pool: rows.map((r) => ({ title: r.title, ...(r.emoji ? { emoji: r.emoji } : {}), ...(r.src ? { src: r.src } : {}), on: on.has(r.id) })),
  };
}
export function fromHandoff(d: { question: string; options: string[]; from?: UsRef }): Prefill {
  const question = cleanTitle(d.question, QUESTION_MAX);
  return { origin: `handoff:${question}|${d.options.length}|${d.from?.id ?? ''}`, question, pool: addChips([], d.options.map((title) => ({ title }))), emoji: d.from?.emoji ?? DEFAULT_EMOJI, from: d.from };
}
export function again(p: Pick, origin: string): Prefill {
  return {
    origin, question: p.question, wanted: p.mode, emoji: p.emoji, deckId: p.deckId, setId: p.setId, from: p.from, after: p,
    pool: p.order.flatMap((id) => {
      const o = p.options[id];
      return o ? [{ title: o.title, ...(o.emoji ? { emoji: o.emoji } : {}), ...(o.src ? { src: o.src } : {}), on: id !== p.result?.winner }] : [];
    }),
  };
}
export const blank = (origin: string, mode?: OpenMode): Prefill => ({ origin, question: '', pool: [], mode, emoji: DEFAULT_EMOJI });

/** The unsent form of this same way in, if there is one, laid over the prefill. */
export function withDraft(base: Prefill, saved: Draft | undefined): Prefill {
  if (!saved || saved.origin !== base.origin) return base;
  return {
    ...base, question: saved.question, pool: saved.pool, best3: saved.best3, theyList: saved.theyList,
    mode: isOpenMode(saved.mode) ? saved.mode : base.mode, tool: saved.tool ?? base.tool,
  };
}

/** The way of deciding and the instrument the form stands on now. */
export function settle(f: { pool: readonly Chip[]; mode?: OpenMode; wanted?: string; tool?: Tool }, paired: boolean): { n: number; mode: OpenMode; tool: Tool } {
  const n = countOn(f.pool);
  return { n, mode: f.mode ?? defaultMode(n, f.wanted, paired), tool: f.tool && toolFits(f.tool, n) ? f.tool : defaultTool(n) };
}

/** A chip as the pick stores it; the hint comes from the deck. */
export function toOption(c: Chip, cards: ReadonlyMap<string, DeckCard>): Option {
  const hint = c.src ? cards.get(c.src)?.hint : undefined;
  return { title: c.title, ...(c.emoji ? { emoji: c.emoji } : {}), ...(hint ? { hint } : {}), ...(c.src ? { src: c.src } : {}) };
}

/** Same question, same deck or set, nothing you have just both passed on. null when fewer than three are left. */
export function freshHandful(old: Pick, sets: readonly SavedSet[], seed: string, w: DealWorld): Option[] | null {
  const used = new Set(old.order.map((id) => titleKey(old.options[id]?.title ?? '')));
  const deck = w.decks.find((d) => d.id === old.deckId);
  if (deck) {
    const left = { ...deck, cards: deck.cards.filter((c) => !used.has(titleKey(c.title))) };
    const hand = dealDeck(left, HANDFUL, seed, w);
    return hand.length >= 3 ? hand.map((c) => toOption(cardChip(c) as Chip, new Map([[c.id, c]]))) : null;
  }
  const set = sets.find((s) => s.id === old.setId && !s.deletedAt);
  if (!set) return null;
  const left = Object.entries(set.options).filter(([, o]) => !used.has(titleKey(o.title))).map(([id, o]) => ({ id, ...o }));
  if (left.length < 3) return null;
  const cards = new Map(w.decks.flatMap((d) => d.cards.map((c) => [c.id, c] as const)));
  return dealHandful({
    cards: left, hidden: new Set(), today: w.today, apart: false, favourites: w.favourites, seed, size: HANDFUL,
    memory: (r) => w.history.byTitle.get(titleKey(r.title)),
  }).map((r) => toOption({ ...r, on: true }, cards));
}
