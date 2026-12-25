// Which deck and which categories a question comes from. Pure over a tiny deck interface, so it can be tested.
import type { Tier } from '../decks';
import type { CategoryId, TriviaItem } from '../content/types';

export interface DrawDeck {
  /** Unseen questions in these categories (all of them when absent). */
  remaining(categories?: CategoryId[]): number;
  /** One question, or null when nothing at all may be dealt. */
  deal(categories?: CategoryId[]): Promise<TriviaItem | null>;
}
export interface DrawReq { tier: Tier; cat?: CategoryId; avoid?: readonly CategoryId[]; seed: string }

export class NoQuestions extends Error {
  constructor() {
    super('The tide is out on questions. Try again in a moment.');
    this.name = 'NoQuestions';
  }
}

const NEIGHBOUR = { 1: 2, 2: 1, 3: 2 } as const;

/**
 * Unseen questions in the wanted categories first. When those have run dry, every category that is switched on,
 * which is also what lets a difficulty start its next tide; then the difficulty next door.
 */
export async function drawItem(decks: Record<Tier, DrawDeck>, enabled: readonly CategoryId[], req: Omit<DrawReq, 'seed'>): Promise<TriviaItem> {
  const deck = decks[req.tier];
  if (req.tier === 'n') {
    const item = await deck.deal();
    if (item) return item;
    throw new NoQuestions();
  }
  const all = [...enabled];
  const avoid = req.avoid ?? [];
  const wanted = req.cat ? [req.cat] : all.filter((c) => !avoid.includes(c));
  if (wanted.length && deck.remaining(wanted) > 0) {
    const item = await deck.deal(wanted);
    if (item) return item;
  }
  const item = (await deck.deal(all)) ?? (await decks[NEIGHBOUR[req.tier]].deal(all));
  if (item) return item;
  throw new NoQuestions();
}
