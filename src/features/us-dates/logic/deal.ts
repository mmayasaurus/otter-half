// The Deck: the order cards are dealt in, the filter chips and the handful (spec 4.2). Pure.
import { rng } from '@/core/gamekit';
import type { DateCard, Idea } from '../types';

export const HANDFUL = 12;

export type DeckFilter = 'home' | 'out' | 'free' | 'short' | 'low' | 'apart' | 'access';
export const DECK_FILTERS: readonly DeckFilter[] = ['home', 'out', 'free', 'short', 'low', 'apart', 'access'];

export interface DealCtx {
  spaceId: string;
  me: string;
  apartMode: boolean;
}

const byId = (a: { id: string }, b: { id: string }): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Every live card id in my own stable order: a new category with every card while more than one is left. */
export function dealOrder(cards: readonly DateCard[], ctx: DealCtx): string[] {
  const r = rng(`${ctx.spaceId}:${ctx.me}:deal`);
  const buckets = new Map<string, DateCard[]>();
  for (const card of r.shuffle(cards.filter((c) => c.retired !== true).sort(byId))) {
    const bucket = buckets.get(card.cat);
    if (bucket) bucket.push(card);
    else buckets.set(card.cat, [card]);
  }
  const piles = r.shuffle([...buckets.keys()].sort()).map((cat) => buckets.get(cat) ?? []);
  const dealt: DateCard[] = [];
  for (let i = 0; piles.some((p) => i < p.length); i++) for (const p of piles) if (i < p.length) dealt.push(p[i]);
  const order = ctx.apartMode ? [...dealt.filter((c) => c.apart), ...dealt.filter((c) => !c.apart)] : dealt;
  return order.map((c) => c.id);
}

/** All chips have to agree. "At home" and "Out" together mean everywhere. */
export function passesChips(card: Idea | DateCard, chips: readonly string[]): boolean {
  const on = (chip: DeckFilter): boolean => chips.includes(chip);
  if (on('home') !== on('out') && card.place !== (on('home') ? 'home' : 'out')) return false;
  return (!on('free') || card.cost === 'free')
    && (!on('short') || card.len === 'short')
    && (!on('low') || card.energy === 'low')
    && (!on('apart') || card.apart)
    && (!on('access') || card.access);
}

export interface HandfulInput {
  /** my undecided cards in dealing order, laters last */
  queue: readonly string[];
  /** ids floated to me, in floated order */
  scouted: readonly string[];
  chips: readonly string[];
  cardOf(id: string): Idea | undefined;
}

/** The next twelve. Cards my partner scouted lead, whatever the chips say. */
export function handful({ queue, scouted, chips, cardOf }: HandfulInput): string[] {
  const waiting = new Set(queue);
  const first = [...new Set(scouted)].filter((id) => waiting.has(id) && cardOf(id));
  const lead = new Set(first);
  const rest = queue.filter((id) => {
    const card = cardOf(id);
    return card !== undefined && !lead.has(id) && passesChips(card, chips);
  });
  return [...first, ...rest].slice(0, HANDFUL);
}
