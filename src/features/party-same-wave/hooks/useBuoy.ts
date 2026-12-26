// Everything a Buoy screen needs from the documents: the sheets, my draft, live markers, and what may be seen (spec 4.4, 5).
import { useCallback, useMemo } from 'react';
import { db, useDoc } from '@/core/sdk';
import type { Json } from '@/core/sdk';
import { useResolved } from '@/kits/party-deck-kit';
import { useSealedStep } from '@/kits/party-play-kit';
import type { MemberId } from '@/kits/party-play-kit';
import { DRAFTS, MARKS } from '../config';
import { pairDeck } from '../deck';
import type { BuoyFlowInput } from '../logic/flow';
import { rowOf, scoreBuoy } from '../logic/score';
import { allTargets, visibleTarget } from '../logic/targets';
import { has, unbox } from '../logic/types';
import type { BuoyRow, BuoySession, BuoySummary, ClueSheet, DraftDoc, MarkSheet, Marks, OpenMarks, Seat, WaveLine } from '../logic/types';
import { usePair } from './usePair';

const NO_LINES: WaveLine[] = [];
const NO_MARKS: Marks = {};

/** Lines whose card may not be shown any more: both phones agree on them (spec 4.8). */
function useResting(session: BuoySession, lines: readonly WaveLine[]): { settled: boolean; resting: ReadonlySet<number> } {
  const over = session.summary !== undefined;
  const ids = useMemo(() => (over ? [] : lines.map((l) => l.cardId)), [over, lines]);
  const { status, cards } = useResolved(pairDeck, ids);
  return useMemo(() => ({
    settled: over || status !== 'loading',
    resting: new Set(cards.flatMap((c, i) => (c.source === 'resting' && !c.stale ? [i] : []))),
  }), [over, status, cards]);
}

export function useBuoy(session: BuoySession) {
  const { me, partner } = usePair();
  const first = session.steps[0];
  const lines = first?.phase === 'clues' ? first.lines : NO_LINES;
  const mySeat: Seat = session.createdBy === me.id ? 0 : 1;
  const live = session.pace === 'live';
  const clueStep = useSealedStep<ClueSheet>(session.id, 0);
  const markStep = useSealedStep<MarkSheet>(session.id, 1);
  const draftId = `${session.id}.${me.id}`;
  const draftDoc = useDoc<DraftDoc>(DRAFTS, draftId);
  const openDoc = useDoc<OpenMarks>(MARKS, live ? session.id : null);
  const { settled, resting } = useResting(session, lines);

  const draft = useMemo(() => ({ c: unbox(draftDoc.data?.c), m: unbox(draftDoc.data?.m) }), [draftDoc.data]);
  const open = useMemo(() => (openDoc.data ? unbox(openDoc.data.m) : NO_MARKS), [openDoc.data]);
  const clues = useMemo(() => (clueStep.revealed && clueStep.mine && clueStep.partner
    ? { ...clueStep.mine.answer?.c, ...clueStep.partner.answer?.c } : undefined), [clueStep]);
  const marks = useMemo(() => (markStep.revealed && markStep.mine && markStep.partner
    ? { ...markStep.mine.answer?.m, ...markStep.partner.answer?.m } : undefined), [markStep]);

  const seats = useMemo((): [MemberId, MemberId] => (mySeat === 0 ? [me.id, partner?.id ?? '-'] : [session.createdBy, me.id]),
    [mySeat, me.id, partner, session.createdBy]);
  const revealed = session.revealedSteps;
  const seed = session.seed || session.id;

  const targetOf = useCallback((line: number): number | undefined => visibleTarget({ seed, lines, mySeat, revealed, open }, line),
    [seed, lines, mySeat, revealed, open]);
  const markOf = useCallback((line: number): number | null | undefined => (has(open, line) ? open[line] : marks?.[line]), [open, marks]);

  const summary = useMemo<BuoySummary | undefined>(() => {
    if (session.summary) return session.summary;
    const targets = allTargets({ seed, lines, revealed });
    if (!targets || !clues || !marks || !settled) return undefined;
    return scoreBuoy(lines, targets, clues, marks, { seats, pace: live ? 'live' : 'async', resting });
  }, [session.summary, seed, lines, revealed, clues, marks, settled, seats, live, resting]);

  /** One line as it can be shown in a reveal, or undefined while something about it is still hidden. */
  const rowAt = useCallback((line: number): BuoyRow | undefined => {
    if (session.summary) return session.summary.rows[line];
    const target = targetOf(line);
    const mark = markOf(line);
    const clue = clues?.[line];
    return lines[line] && target !== undefined && typeof mark === 'number' && typeof clue === 'string'
      ? rowOf(lines[line], target, clue, mark) : undefined;
  }, [session.summary, targetOf, markOf, clues, lines]);

  const save = useCallback((part: 'c' | 'm', line: number, value: string | number | null): void => {
    db.merge(DRAFTS, draftId, { [part]: { [line]: [value] } } as Json, { private: true })
      .catch((err) => console.warn('[party-same-wave] draft', err));
  }, [draftId]);
  /** Live: my marker for this line, final from this moment on. */
  const lockOpen = useCallback((line: number, pos: number | null): void => {
    db.merge(MARKS, session.id, { m: { [line]: [pos] } } as Json).catch((err) => console.warn('[party-same-wave] lock', err));
  }, [session.id]);

  const input: Omit<BuoyFlowInput, 'mine' | 'watched' | 'ahead'> = {
    lines, mySeat, pace: live ? 'live' : 'async', theirs: partner ? session.sealed[partner.id] ?? [] : [], revealed, clues, marks, open, draft, resting,
  };

  return {
    ready: settled && clueStep.status === 'ready' && markStep.status === 'ready' && !(draftDoc.loading && !draftDoc.data) && !(openDoc.loading && !openDoc.data),
    lines, mySeat, seats, live, input, clueStep, markStep, clues, resting, summary, targetOf, markOf, rowAt, save, lockOpen,
  };
}
export type BuoyData = ReturnType<typeof useBuoy>;
