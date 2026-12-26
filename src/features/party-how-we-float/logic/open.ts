// Which session a quiz opens, what a launch opens, and the order of the shelf (spec 2.6, 3.2 and 3.8). Pure.
import type { DealFilter } from '@/kits/party-deck-kit';
import type { PartySession } from '@/kits/party-play-kit';
import type { Entry, FloatConfig, QuizCard } from '../types';
import type { Given } from './held';
import type { SavedReading } from './reading';

export type Listed = Pick<PartySession, 'id' | 'config' | 'createdBy' | 'createdAt'>;
export interface Lists { toReveal: Listed[]; forMe: Listed[]; resumable: Listed[]; mineWaiting: Listed[]; canBank: boolean }

export const quizIdOf = (s: Pick<PartySession, 'config'>): string => (s.config as FloatConfig | undefined)?.quizId ?? '';

export type Opening = { go: 'reveal' | 'answer' | 'continue' | 'preview'; id: string } | { go: 'create' } | { go: 'full' };

/** The first open session of this quiz, or whether a new one may start. `drafted`: sessions that hold answers of mine. */
export function openingFor(quizId: string, lists: Lists, me: string, drafted: ReadonlySet<string> = new Set()): Opening {
  const mine = (s: Listed): boolean => s.createdBy === me || drafted.has(s.id);
  const find = (list: Listed[]): Listed | undefined => list.filter((s) => quizIdOf(s) === quizId)
    .sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1))[0];
  const reveal = find(lists.toReveal);
  if (reveal) return { go: 'reveal', id: reveal.id };
  const forMe = find(lists.forMe);
  if (forMe) return { go: 'answer', id: forMe.id };
  const going = find(lists.resumable.filter(mine)) ?? find(lists.resumable);
  // One my partner started without sealing anything is joined silently, which saves a duplicate. It asks for a free
  // place like a new one, so a full raft looks the same whether or not such a session exists.
  if (going && (mine(going) || lists.canBank)) return { go: 'continue', id: going.id };
  const waiting = find(lists.mineWaiting);
  if (waiting) return { go: 'preview', id: waiting.id };
  return { go: lists.canBank ? 'create' : 'full' };
}

export const SEASON_MS = 90 * 86_400_000;

/** Not done yet in content order, then those a season old, then the rest with the oldest card first. */
export function shelfOrder(cards: readonly QuizCard[], readings: readonly SavedReading[], now: number): QuizCard[] {
  const last = new Map<string, number>();
  for (const r of readings) last.set(r.data.quizId, Math.max(last.get(r.data.quizId) ?? 0, r.data.at));
  const group = (c: QuizCard): number => { const at = last.get(c.id); return at === undefined ? 0 : now - at >= SEASON_MS ? 1 : 2; };
  return cards.map((c, i) => ({ c, i })).sort((x, y) => group(x.c) - group(y.c) || (last.get(x.c.id) ?? 0) - (last.get(y.c.id) ?? 0) || x.i - y.i)
    .map(({ c }) => c);
}

/** The quiz a launch opens. `shelf` is in shelf order. */
export function pickLaunchQuiz(shelf: readonly QuizCard[], openQuizIds: ReadonlySet<string>, filter: DealFilter = {}): QuizCard | undefined {
  const closed = shelf.filter((c) => !openQuizIds.has(c.id));
  const deep = (closed.length ? closed : shelf).filter((c) => !filter.depth || (c.depth >= filter.depth[0] && c.depth <= filter.depth[1]));
  const strict = deep.filter((c) => (!filter.moods?.length || c.mood?.some((m) => filter.moods!.includes(m)))
    && (!filter.minutesMax || (c.minutes ?? 3) <= filter.minutesMax));
  return strict[0] ?? deep[0];
}

/** My answers from another session of the same quiz, moved to this session's steps by question id. */
export function copiedAnswers(from: { steps: readonly string[]; entries: readonly Entry[] }, toSteps: readonly string[]): Given[] {
  return from.entries.flatMap((e) => {
    const step = toSteps.indexOf(from.steps[e.step] ?? '');
    return step < 0 ? [] : [{ step, answer: e.answer, ...(e.note ? { note: e.note } : {}) }];
  }).sort((a, b) => a.step - b.step);
}
