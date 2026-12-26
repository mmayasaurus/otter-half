// Writing float cards: saving, ticking, removing, and the steps that end a quiz (spec 4.8 and 5.3).
import { useCallback, useEffect, useRef } from 'react';
import { link } from '@/core/nav';
import { db, now } from '@/core/sdk';
import type { Doc } from '@/core/sdk';
import { toast } from '@/core/ui';
import { PartyError, finishPlay, removeKeepsake, useFinishReceipt, useSession, useStoryQueue } from '@/kits/party-play-kit';
import type { FinishInput, FinishResult, PartySession } from '@/kits/party-play-kit';
import { openerOf, placedLines } from '../logic/score';
import { BLANK, needsBlanking } from '../logic/reading';
import { MODE, MODULE_ID, READINGS } from '../types';
import type { Quiz, QuizCard, Reading, StoredReading } from '../types';

const warn = (what: string) => (err: unknown): void => console.warn(`[party-how-we-float] ${what}`, err);

/** Merged, never set, so a late write cannot undo a tick or a removal; skipped when the card is already there. */
export async function saveReading(id: string, reading: Reading): Promise<void> {
  await db.load(READINGS);
  if (!db.get(READINGS, id)) await db.merge(READINGS, id, reading as unknown as Record<string, unknown>);
}

export async function removeReading(id: string): Promise<void> {
  await db.merge(READINGS, id, { ...BLANK });
  await removeKeepsake(`k.${id}`);
}

export async function tickTried(id: string, by: string, on: boolean): Promise<void> {
  await db.merge(READINGS, id, { tried: on ? { by, at: now() } : null });
}

/** If a removed card got its content back from a late offline write, blank it again. */
export function useTidyCards(stored: readonly Doc<StoredReading>[]): void {
  const seen = useRef(new Set<string>());
  useEffect(() => {
    for (const r of stored) {
      if (!r.data || !needsBlanking(r.data) || seen.current.has(`${r.id}@${r.rev}`)) continue;
      seen.current.add(`${r.id}@${r.rev}`);
      removeReading(r.id).catch(warn('tidying a removed card'));
    }
  }, [stored]);
}

export const FUZZY_TITLE = 'What melts you two.';

export function titleOfReading(quiz: Quiz, reading: Reading, a: string, b: string): string {
  return quiz.kind === 'fuzzies' ? FUZZY_TITLE : openerOf(quiz, placedLines(quiz, reading.places, a, b)).title;
}

/** What goes to Play Kit at the end. A quiz with a topic leaves no line, keepsake or title anywhere else. */
export function finishInput(quiz: Quiz, card: Pick<QuizCard, 'text' | 'glyph' | 'topics'>, reading: Reading, id: string, members: [string, string],
  kept = true): FinishInput {
  const by = [...members].sort() as [string, string];
  const quiet = Boolean(card.topics?.length);
  return {
    tier: 'standard', outcome: { kind: 'shared' }, participants: by, mode: MODE, stats: { quizzes: 1 },
    ...(quiet ? { feed: null } : {}),
    ...(quiet || !kept ? {} : { keepsake: {
      moduleId: MODULE_ID, kind: 'reading', title: `Float card: ${card.text}`, by,
      preview: { text: titleOfReading(quiz, reading, by[0], by[1]), glyph: card.glyph }, link: link(MODULE_ID, `/r/${id}`),
    } }),
    summaryLine: quiet || !kept ? 'Popped a float card.' : `Popped a float card: ${card.text}.`,
  };
}

/** Runs once `due`: watched, card written, paid. Each part is safe to repeat, so a failure is simply tried again next time. */
export function useFinish(p: { session: PartySession; quiz: Quiz; card: QuizCard; reading: Reading; members: [string, string]; due: boolean; kept?: boolean }):
  { receipt: FinishResult | undefined } {
  const { session, quiz, card, reading, members, due, kept } = p;
  const receipt = useFinishReceipt(session.id);
  const { markWatched } = useSession(session.id);
  const started = useRef(false);
  useEffect(() => {
    if (!due || started.current) return;
    started.current = true;
    const run = async (): Promise<void> => {
      // All three start at once: offline each may wait for its own answer, and none depends on another's.
      const results = await Promise.allSettled([
        markWatched(), saveReading(session.id, reading), finishPlay(session, finishInput(quiz, card, reading, session.id, members, kept)),
      ]);
      const failed = results.filter((r) => r.status === 'rejected');
      if (failed.length) started.current = false;
      failed.forEach((r) => warn('finishing')((r as PromiseRejectedResult).reason));
    };
    void run();
  }, [due, session, quiz, card, reading, members, kept, markWatched]);
  return { receipt };
}

/** "Tell me later": the kit's shared story list, one line per difference. */
export function useLater(): { has: (line: string) => boolean; add: (line: string) => void } {
  const { items, add } = useStoryQueue();
  return {
    has: useCallback((line: string) => items.some((i) => i.text === line && i.moduleId === MODULE_ID), [items]),
    add: useCallback((line: string) => {
      add(line, { moduleId: MODULE_ID }).catch((err) => {
        warn('tell me later')(err);
        toast(err instanceof PartyError && err.code === 'queue-full' ? 'The list is full. Tell each other a story first.' : 'That did not stick. Try once more.', { tone: 'warn' });
      });
    }, [add]),
  };
}

const QUIET = new Set(['too-late', 'offline', 'missing', 'invalid']);

/** Takes one session of mine back as soon as it is on screen, without a word (spec 2.6 and 4.9). */
export function SilentWithdraw({ id }: { id: string }): null {
  const { withdraw, status } = useSession(id);
  const done = useRef(false);
  useEffect(() => {
    if (status !== 'ready' || done.current) return;
    done.current = true;
    withdraw().catch((err) => { if (!(err instanceof PartyError && QUIET.has(err.code))) warn('taking a session back')(err); });
  }, [status, withdraw]);
  return null;
}
