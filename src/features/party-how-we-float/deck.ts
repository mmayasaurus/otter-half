// The quiz shelf as a deck. The deck only says which quizzes may be shown (fences, heat cap, "Not for us"); nothing is
// ever dealt from it. Quiz bodies load one file at a time.
import { defineDeck } from '@/kits/party-deck-kit';
import type { Quiz, QuizCard } from './types';

export const quizDeck = defineDeck<QuizCard>({
  id: 'party-how-we-float.quizzes',
  title: 'How We Float',
  packs: [{
    id: 'hwf-core', title: 'Little quizzes', blurb: 'How you two tick, one line at a time.', kind: 'core', maxHeat: 1, count: 12,
    load: () => import('./content/shelf').then((m) => m.SHELF),
  }],
  ceremony: false,
});

export const ALL_QUIZ_IDS: string[] = Array.from({ length: 12 }, (_, i) => `float-${String(i + 1).padStart(4, '0')}`);
/** Shelf order of a first visit: Trip mode opens. */
export const CONTENT_ORDER: string[] = [ALL_QUIZ_IDS[1]!, ALL_QUIZ_IDS[0]!, ...ALL_QUIZ_IDS.slice(2)];

const LOADERS: Record<string, () => Promise<{ quiz: Quiz }>> = {
  'float-0001': () => import('./content/recharge'),
  'float-0002': () => import('./content/trips'),
  'float-0003': () => import('./content/clock'),
  'float-0004': () => import('./content/cheers'),
  'float-0005': () => import('./content/nest'),
  'float-0006': () => import('./content/battery'),
  'float-0007': () => import('./content/dares'),
  'float-0008': () => import('./content/forks'),
  'float-0009': () => import('./content/gifts'),
  'float-0010': () => import('./content/soothe'),
  'float-0011': () => import('./content/coins'),
  'float-0012': () => import('./content/fuzzies'),
};

export async function loadQuiz(id: string): Promise<Quiz> {
  const load = LOADERS[id];
  if (!load) throw new Error(`[party-how-we-float] unknown quiz ${id}`);
  return (await load()).quiz;
}
