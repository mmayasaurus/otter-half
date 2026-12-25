// The shape of a session: warm up, go deepest in the middle, surface light (spec 4.1).
import type { Dealt } from '@/kits/party-deck-kit';
import type { Dilemma, DilemmaStep, Tone } from './types';
import { TONES } from './types';

export interface ArcCard { depth: number; bottle: boolean }

export function arrangeArc<T>(cards: readonly T[], of: (card: T) => ArcCard): T[] {
  const n = cards.length;
  if (n < 3) return [...cards];
  const depth = (c: T): number => (of(c).bottle ? 2 : of(c).depth);
  const sorted = [...cards].sort((x, y) => depth(x) - depth(y)); // Array.prototype.sort is stable
  const out = new Array<T>(n);
  sorted.forEach((card, i) => { out[i % 2 === 0 ? i / 2 : n - 1 - (i - 1) / 2] = card; });
  // A bottle never opens or closes a session: trade places with the nearest ordinary card further in.
  const trade = (from: number, step: 1 | -1): void => {
    if (!of(out[from]!).bottle) return;
    for (let i = from + step; i > 0 && i < n - 1; i += step) {
      if (of(out[i]!).bottle) continue;
      [out[from], out[i]] = [out[i]!, out[from]!];
      return;
    }
  };
  trade(0, 1);
  trade(n - 1, -1);
  return out;
}

const PREFIX_OF_PACK: { upTo: number; tone: Tone }[] = [
  { upTo: 90, tone: 'silly' }, { upTo: 165, tone: 'cozy' }, { upTo: 225, tone: 'thorny' }, { upTo: 300, tone: 'whatif' },
];
/** Card ids are stable forever, so the number alone says which pack a card was written for. */
export function toneOf(cardId: string): Tone | undefined {
  const n = Number(/^rth-(\d{4})$/.exec(cardId)?.[1] ?? NaN);
  return PREFIX_OF_PACK.find((p) => n >= 1 && n <= p.upTo)?.tone;
}

/** A dealt card as a snapshot, so a session stays readable whatever happens to the card later. Null = not a dilemma. */
export function toStep(d: Dealt<Dilemma>): DilemmaStep | null {
  if (d.source === 'resting' || d.source === 'wildcard') return null;
  const { card } = d;
  if (!card.a || !card.b) return null;
  const bottle = d.source === 'custom';
  const step: DilemmaStep = {
    cardId: d.id, source: d.source, a: card.a, b: card.b,
    depth: bottle ? 2 : (Math.min(3, card.depth) as 1 | 2 | 3),
  };
  if (card.lead) step.lead = card.lead;
  if (card.topics?.length) step.topics = [...card.topics];
  if (bottle) {
    if (d.authorId) step.authorId = d.authorId;
    return step;
  }
  const pack = toneOf(d.id);
  if (pack) step.pack = pack;
  if (card.followUps?.[0]) step.followUp = card.followUps[0];
  return step;
}

export function buildSteps(dealt: readonly Dealt<Dilemma>[]): DilemmaStep[] {
  const steps = dealt.map(toStep).filter((s): s is DilemmaStep => s !== null);
  return arrangeArc(steps, (s) => ({ depth: s.depth, bottle: s.source === 'custom' }));
}

export function isTone(x: string): x is Tone { return (TONES as readonly string[]).includes(x); }
