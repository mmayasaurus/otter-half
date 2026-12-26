// The phrase deck: three packs that are tiers, not toggles, and bottles worth 2 (spec 4.2).
import { defineDeck } from '@/kits/party-deck-kit';
import type { PackDef } from '@/kits/party-deck-kit';
import { DECK_ID, PHRASE_MAX, TITLE } from '../config';
import { cleanPhrase } from '../logic/compose';
import type { Phrase } from '../logic/types';

const pack = (id: string, title: string, blurb: string, count: number, load: PackDef<Phrase>['load']): PackDef<Phrase> =>
  ({ id, title, blurb, kind: 'core', maxHeat: 1, count, load });

export const phraseDeck = defineDeck<Phrase>({
  id: DECK_ID,
  title: TITLE,
  packs: [
    pack('easy', 'Easy', 'Things you can point at.', 140, () => import('./easy').then((m) => m.default)),
    pack('medium', 'Medium', 'A scene or a situation.', 140, () => import('./medium').then((m) => m.default)),
    pack('hard', 'Hard', 'Figures of speech, with a few emoji off the table.', 120, () => import('./hard').then((m) => m.default)),
  ],
  custom: {
    maxLen: PHRASE_MAX,
    // one offer in three while a bottle waits: only the medium slot can take one
    rate: 3,
    fromCustom: (c) => ({
      id: c.id, text: cleanPhrase(c.text), tier: 2, depth: 1, heat: 0, category: 'bottle', ...(c.tags?.topics ? { topics: c.tags.topics } : {}),
    }),
  },
  spacing: { noRepeatCategory: false, noConsecutiveDive: false },
  ceremony: false,
});

export const CATEGORY_LABEL: Readonly<Record<string, string>> = {
  everyday: 'Everyday', idioms: 'Idioms', places: 'Places', food: 'Food', feelings: 'Feelings', us: 'Things we do',
  bottle: 'From a bottle', own: 'Own words',
};
export const categoryLabel = (id: string): string => CATEGORY_LABEL[id] ?? 'A phrase';
export const CARD_CATEGORIES: readonly string[] = ['everyday', 'idioms', 'places', 'food', 'feelings', 'us'];
