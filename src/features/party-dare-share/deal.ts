// Choosing the next card: filters, the fallback ladder, the otter's pick and the ways a card can be finished.
// Pure apart from the deck handle it is given.
import type { Card, DealFilter, Dealt, DeckHandle, Need } from '@/kits/party-deck-kit';
import { COZY_MOODS, LIVELY_MOODS, type DareApart, type DareP, type ShareP } from './decks';
import { OTTER_BIAS, type DsConfig, type How, type Kind, type Place, type Seat, type TurnEntry } from './game';

export interface Filters { energy: 'any' | 'cozy' | 'lively'; noProps: boolean }
export const NO_FILTERS: Filters = { energy: 'any', noProps: false };

export interface DealInput {
  /** The turn this card is for (state.n + 1). */
  turnNo: number;
  /** config.warm and not rested for this game. */
  warmOn: boolean;
  /** config.warm */
  quiet: boolean;
  onePhone: boolean;
  /** Only minutesMax and moods are honoured. */
  launchFilter?: DsConfig['deal'];
}

export function dealFilter(kind: Kind, f: Filters, ctx: DealInput): DealFilter {
  const filter: DealFilter = {
    packs: ['core', ...(kind === 'dare' && !f.noProps ? ['props'] : []), ...(ctx.warmOn ? ['warm'] : [])],
    have: ctx.quiet ? [] : ['camera'],
    include: { custom: !ctx.onePhone, ours: false, wildcards: false, saved: false },
  };
  const moods = ctx.launchFilter?.moods?.length
    ? (ctx.launchFilter.moods as DealFilter['moods'])
    : f.energy === 'cozy' ? COZY_MOODS : f.energy === 'lively' ? LIVELY_MOODS : undefined;
  if (moods) filter.moods = moods;
  if (kind === 'share') filter.depth = ctx.turnNo <= 2 ? [1, 2] : [1, 3];
  if (ctx.launchFilter?.minutesMax) filter.minutesMax = ctx.launchFilter.minutesMax;
  return filter;
}

export type Hand = Pick<DeckHandle<ShareP> | DeckHandle<DareP>, 'deal' | 'skip'>;
type Playable = Extract<Dealt<unknown>, { source: 'pack' | 'custom' | 'ours' | 'saved' | 'reask' }>;
export interface Drawn { kind: Kind; cardId: string; bottle: boolean; authorId?: string; setting: Place }

const playable = (d: Dealt<unknown> | undefined): d is Playable =>
  d !== undefined && d.source !== 'wildcard' && d.source !== 'resting';

async function ladder(deck: Hand, filter: DealFilter, notThis?: string): Promise<Playable | null> {
  const steps: DealFilter[] = [filter];
  if (filter.moods) steps.push({ ...filter, moods: undefined });
  if (filter.depth) steps.push({ ...filter, moods: undefined, depth: undefined });
  for (const step of steps) {
    for (let tries = 0; tries < 2; tries++) {
      const [d] = await deck.deal(1, step) as Dealt<unknown>[];
      if (d === undefined) break;
      if (playable(d) && d.id !== notThis) return d;
    }
  }
  return null;
}

/**
 * One card of a kind. When the filters leave nothing it lets go of the energy, then of the depth; null means the
 * corner of the deck is really dealt out. A bottle I wrote myself goes back for my partner, and I get a pack card.
 */
export async function drawCard(deck: Hand, kind: Kind, filter: DealFilter, ctx: { me: string; place: Place; notThis?: string }): Promise<Drawn | null> {
  let d = await ladder(deck, filter, ctx.notThis);
  if (d?.source === 'custom' && d.authorId === ctx.me) {
    await deck.skip(d.id);
    d = await ladder(deck, { ...filter, include: { ...filter.include, custom: false } }, ctx.notThis);
  }
  if (!d) return null;
  const drawn: Drawn = { kind, cardId: d.id, bottle: d.source === 'custom', setting: ctx.place };
  if (d.source === 'custom' && d.authorId) drawn.authorId = d.authorId;
  return drawn;
}

/** Weights for [share, dare]: after two of mine in a row of one kind, the otter leans to the other. */
export function otterWeights(log: readonly TurnEntry[], seat: Seat): [number, number] {
  const [last, before] = log.filter((e) => e.seat === seat).slice(-2).reverse();
  if (!last || !before || last.kind !== before.kind) return [1, 1];
  return last.kind === 'share' ? [1, OTTER_BIAS] : [OTTER_BIAS, 1];
}

export interface Completion { primary: How; others: How[] }

export function completionOptions(i: { kind: Kind; bottle: boolean; setting: Place; quiet: boolean;
  card?: { needs?: Need[]; apart?: DareApart } }): Completion {
  if (i.kind === 'share') {
    return i.setting === 'together' ? { primary: 'aloud', others: ['typed'] } : { primary: 'typed', others: ['aloud'] };
  }
  if (i.setting === 'together') {
    const camera = !i.bottle && !i.quiet && (i.card?.needs?.includes('camera') ?? false);
    return { primary: 'did', others: camera ? ['photo'] : [] };
  }
  const via = i.bottle ? 'report' : i.card?.apart?.via ?? 'report';
  if (via === 'report' || (via === 'photo' && i.quiet)) return { primary: 'report', others: [] };
  return { primary: via, others: ['report'] };
}

export type AnyCard = Card<ShareP> | Card<DareP>;
