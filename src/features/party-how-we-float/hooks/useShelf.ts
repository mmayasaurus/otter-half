// Everything the shelf, the history and the session screens agree on: which quizzes may be shown, which cards and
// sessions follow from that, and how a quiz is opened. A resting quiz leaves no gap, count or name anywhere.
import { useCallback, useMemo, useRef, useState } from 'react';
import { now, useCollection } from '@/core/sdk';
import type { Doc } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { toast } from '@/core/ui';
import { useDeck, useResolved } from '@/kits/party-deck-kit';
import { PartyError, createSession, useModuleSessions, useSealedAll, useSession } from '@/kits/party-play-kit';
import type { NewSession, PartySession } from '@/kits/party-play-kit';
import { ALL_QUIZ_IDS, CONTENT_ORDER, loadQuiz, quizDeck } from '../deck';
import { openingFor, quizIdOf, shelfOrder } from '../logic/open';
import { visibleReadings } from '../logic/reading';
import type { SavedReading } from '../logic/reading';
import { GUESS_STEP, MODE, MODULE_ID, RATE_STEP, READINGS } from '../types';
import type { FloatConfig, Quiz, QuizCard, StoredReading } from '../types';
import { usePair, usePartnerHere } from './usePair';

type ModuleSessions = ReturnType<typeof useModuleSessions>;

export interface Available {
  status: 'loading' | 'ready' | 'error';
  /** In content order. */
  cards: QuizCard[];
  byId: ReadonlyMap<string, QuizCard>;
  /** Known quizzes that may not be shown now. Never rendered. */
  resting: ReadonlySet<string>;
  retry: () => void;
}

export function useAvailable(): Available {
  const { status, cards: dealt } = useResolved(quizDeck, CONTENT_ORDER);
  const { retry } = useDeck(quizDeck);
  const fresh = useMemo((): Available => {
    const cards = dealt.flatMap((d) => (d.source === 'resting' || d.source === 'wildcard' ? [] : [d.card]));
    const resting = new Set(dealt.flatMap((d) => (d.source === 'resting' && !d.stale ? [d.id] : [])));
    return { status, cards, byId: new Map(cards.map((c) => [c.id, c])), resting, retry };
  }, [status, dealt, retry]);
  // Once known, the shelf stays up while the deck reads itself again: a skeleton would throw away an open question.
  const [last, setLast] = useState<Available | null>(null);
  if (fresh.status === 'ready' && last !== fresh) setLast(fresh);
  return fresh.status === 'loading' && last ? last : fresh;
}

export function stepsFor(quiz: Quiz): string[] {
  return quiz.kind === 'fuzzies' ? [RATE_STEP, GUESS_STEP] : quiz.questions.filter((q) => !q.retired).map((q) => q.id);
}

export function newSessionFor(quiz: Quiz, live: boolean): NewSession<FloatConfig, string> {
  return {
    moduleId: MODULE_ID, mode: MODE, pace: live ? 'live' : 'async', reveal: 'per-session',
    config: { v: 1, quizId: quiz.id, quizRev: quiz.rev }, steps: stepsFor(quiz),
  };
}

/** Sessions my partner opened and that hold answers of mine. One fixed slot per quiz keeps the hook count constant. */
function useJoined(resumable: readonly PartySession[], me: string): ReadonlySet<string> {
  const slots = ALL_QUIZ_IDS.map((quizId) => resumable.find((s) => s.createdBy !== me && quizIdOf(s) === quizId)?.id ?? '');
  const drafted = slots.map((id) => useSealedAll(id).mine.length > 0); // always twelve calls, in the same order
  const key = slots.filter((id, i) => id && drafted[i]).join(' ');
  return useMemo(() => new Set(key ? key.split(' ') : []), [key]);
}

export interface Shelf {
  status: 'loading' | 'ready' | 'error';
  available: Available;
  /** In shelf order. */
  cards: QuizCard[];
  readings: SavedReading[];
  /** Every stored card, also removed ones. */
  stored: Doc<StoredReading>[];
  /** Only sessions of quizzes that may be shown; `resumable` only where I have a hand in it. */
  toReveal: PartySession[];
  forMe: PartySession[];
  resumable: PartySession[];
  mineWaiting: PartySession[];
  /** My sessions of resting quizzes, to be taken back without a word. */
  hidden: PartySession[];
  canBank: boolean;
  lists: ModuleSessions;
  joined: ReadonlySet<string>;
}

export function useShelf(): Shelf {
  const { me } = usePair();
  const available = useAvailable();
  const lists = useModuleSessions(MODULE_ID);
  // The lists are empty until sessions have been read. Asking for one that cannot exist tells when they have.
  // It says "loading" again during every sync, so the first answer is kept.
  const read = useSession('none').status === 'missing';
  const [settled, setSettled] = useState(false);
  if (read && !settled) setSettled(true);
  const { docs: stored, loading } = useCollection<StoredReading>(READINGS);
  const joined = useJoined(lists.resumable, me.id);
  return useMemo(() => {
    const shown = (s: PartySession): boolean => available.byId.has(quizIdOf(s));
    const mine = (s: PartySession): boolean => s.createdBy === me.id || joined.has(s.id);
    const removed = new Set(stored.filter((r) => r.data?.removed).map((r) => r.id));
    const readings = visibleReadings(stored, new Set(available.byId.keys()), new Set(lists.toReveal.map((s) => s.id)));
    const status = available.status === 'error' ? 'error' : available.status === 'loading' || !settled || loading ? 'loading' : 'ready';
    return {
      status, available, stored, readings, lists, joined, canBank: lists.canBank,
      cards: shelfOrder(available.cards, readings, now()),
      toReveal: lists.toReveal.filter((s) => shown(s) && !removed.has(s.id)),
      forMe: lists.forMe.filter(shown),
      resumable: lists.resumable.filter((s) => shown(s) && mine(s)),
      mineWaiting: lists.mineWaiting.filter(shown),
      hidden: status === 'ready' ? [...lists.resumable, ...lists.mineWaiting].filter((s) => s.createdBy === me.id && available.resting.has(quizIdOf(s))) : [],
    };
  }, [available, stored, lists, joined, me.id, settled, loading]);
}

/** Opens a quiz: the session that is already going, or a new one (spec 2.6). */
export function useOpenQuiz(shelf: Shelf): { open: (quizId: string) => Promise<void>; busy: boolean } {
  const nav = useNav();
  const { me } = usePair();
  const here = usePartnerHere();
  const [busy, setBusy] = useState(false);
  const going = useRef(false);
  const open = useCallback(async (quizId: string) => {
    if (going.current) return;
    const o = openingFor(quizId, shelf.lists, me.id, shelf.joined);
    if ('id' in o) { nav.go(`/s/${o.id}`); return; }
    if (o.go === 'full') { toast('Plenty afloat already. Nice stack.'); return; }
    going.current = true;
    setBusy(true);
    try {
      const session = await createSession(newSessionFor(await loadQuiz(quizId), here));
      nav.go(`/s/${session.id}`);
    } catch (err) {
      const full = err instanceof PartyError && err.code === 'bank-full';
      if (!full) console.warn('[party-how-we-float] opening a quiz', err);
      toast(full ? 'Plenty afloat already. Nice stack.' : "That quiz didn't wash up. Try again?", full ? undefined : { tone: 'warn' });
    } finally {
      going.current = false;
      setBusy(false);
    }
  }, [shelf.lists, shelf.joined, me.id, here, nav]);
  return { open, busy };
}
