// The parts every result page is made of.
import { useState, type ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { now, useConnection, useMe, usePartner } from '@/core/sdk';
import { Badge, Button, Card, confirmDialog, OtterAvatar, toast } from '@/core/ui';
import type { Dictionary } from '@/kits/word-kit';
import { SealedWaiting, type SealedRound } from '@/kits/word-duo-kit';
import { ID, MAX_OPEN } from '../config';
import { OTTER_LINES, pickLine } from '../data/copy';
import { bankRound, createNext, createRound, type RoundRef } from '../hooks/rounds';
import { useArrive } from '../hooks/useArrive';
import { useMeanwhile } from '../hooks/useMeanwhile';
import { useRounds } from '../hooks/useRounds';
import type { FlotsamEntry, RoundDoc, Setup, UntangleEntry } from '../logic/types';
import { isBankable, openRounds, playedAt, playPath } from '../logic/views';
import { ChallengePanel } from './ChallengePanel';

export const setupOf = (round: RoundDoc): Setup => ({ kind: round.kind, style: round.style ?? 'clash', way: round.way });
export const roomPath = (id: string, round: Pick<RoundDoc, 'kind' | 'way'>): string => (round.way === 'live' ? `/live/${id}` : playPath(id, round));

export interface SealedViewProps {
  roundRef: RoundRef;
  sealed: SealedRound<unknown>;
  mine: ReactNode;
  note: string;
  /** For banking; the entry as it was sealed. */
  entry: FlotsamEntry | UntangleEntry;
  dict: Dictionary | null;
  seconds: number | null;
  children?: ReactNode;
}
/** Mine is in, theirs is not. */
export function SealedView({ roundRef, sealed, mine, note, entry, dict, seconds, children }: SealedViewProps) {
  const { round, roundId, me, partner } = roundRef;
  const actions = useMeanwhile(roundId);
  const { online } = useConnection();
  const [busy, setBusy] = useState(false);
  const bank = async (): Promise<void> => {
    if (!dict || seconds === null) return;
    const yes = await confirmDialog({
      title: 'Bank it as a solo run?', body: `${partner?.name ?? 'Your partner'} no longer has to play this one. It counts for you as it is.`, confirmLabel: 'Bank it', cancelLabel: 'Keep waiting',
    });
    if (!yes) return;
    setBusy(true);
    try {
      await bankRound(roundRef, dict, entry, seconds);
    } catch (err) {
      console.warn('word-flotsam: banking failed', err);
      toast('That did not work. Try again in a moment.');
    }
    setBusy(false);
  };
  return (
    <div className="flex flex-col gap-5" data-testid="sealed">
      <SealedWaiting round={sealed} moduleId={ID} mine={mine} actions={actions} />
      <p className="text-center text-sm text-ink-2 text-balance">{note}</p>
      <ChallengePanel ref={roundRef} />
      {isBankable(round, me.id, partner?.id ?? null, now()) && (
        <Button block variant="secondary" loading={busy} disabled={!online || !dict || seconds === null} onClick={() => void bank()}>Bank it as a solo run</Button>
      )}
      {children}
    </div>
  );
}

export interface ScoreboardProps {
  /** 0 = level, above 0 = mine */
  margin: number;
  mine: ReactNode;
  theirs: ReactNode;
  crown: string;
  verdict: string;
  seed: string;
  headline?: ReactNode;
  /** The whole result in one sentence, for screen readers. */
  spoken: string;
  badges?: ReactNode;
  onReplay?(): void;
}
/** The two of us and what we made of it. */
export function Scoreboard({ margin, mine, theirs, crown, verdict, seed, headline, spoken, badges, onReplay }: ScoreboardProps) {
  const me = useMe();
  const partner = usePartner();
  if (!partner) return null;
  const side = (m: typeof me, name: string, up: boolean, score: ReactNode): ReactNode => (
    <div className="min-w-0">
      <OtterAvatar look={m.otter} size={72} mood={margin === 0 ? 'love' : up ? 'excited' : 'happy'} className={`mx-auto ${margin !== 0 && up ? 'flotsam-roll' : ''}`} />
      <div className="nums font-display text-4xl leading-tight font-bold">{score}</div>
      <p className="truncate font-bold">{name}</p>
    </div>
  );
  return (
    <Card className="text-center" data-testid="scoreboard">
      <p className="sr-only">{spoken}</p>
      {headline}
      <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-end gap-3">
        {side(me, 'You', margin > 0, mine)}
        <span className="pb-8 text-ink-2" aria-hidden="true">{margin === 0 ? '=' : '·'}</span>
        {side(partner, partner.name, margin < 0, theirs)}
      </div>
      <p className="mt-2 flex flex-wrap justify-center gap-2"><Badge tone={margin === 0 ? 'accent' : 'neutral'}>{crown}</Badge>{badges}</p>
      <p className="mt-3 font-display text-lg leading-snug text-balance" data-testid="verdict">{verdict}</p>
      <p className="mt-1 text-sm text-ink-2">“{pickLine(OTTER_LINES, `otter.${seed}`)}”</p>
      {onReplay && <Button className="mt-2" size="sm" variant="ghost" onClick={onReplay}>Replay</Button>}
    </Card>
  );
}

/** The next round is one tap away. */
export function NextSteps({ roundRef, dict }: { roundRef: RoundRef; dict: Dictionary }) {
  const nav = useNav();
  const arrive = useArrive();
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const { rows } = useRounds();
  const [busy, setBusy] = useState(false);
  const { round, roundId } = roundRef;
  const live = round.way === 'live';
  const follow = rows.find((r) => r.id === round.next);
  const waiting = follow && playedAt(follow.data, me.id) === null ? follow : null;
  const full = openRounds(rows, [me.id, ...(partner ? [partner.id] : [])]) >= MAX_OPEN;
  const again = async (): Promise<void> => {
    setBusy(true);
    try {
      const id = live ? await createNext(roundId, setupOf(round), dict, me) : (await createRound(setupOf(round), dict, me)).id;
      arrive(roomPath(id, round), { replace: true });
    } catch (err) {
      console.warn('word-flotsam: rematch failed', err);
      setBusy(false);
      toast('A rematch needs a connection. Try again in a moment.');
    }
  };
  return (
    <div className="flex flex-col gap-2">
      {waiting
        ? <Button block size="lg" onClick={() => nav.go(roomPath(waiting.id, waiting.data), { replace: true })}>{waiting.data.createdBy === me.id ? 'On to the next rack' : `Join ${partner?.name ?? 'them'} for another`}</Button>
        : <Button block size="lg" loading={busy} disabled={!online || full} onClick={() => void again()}>{live ? 'Another rack' : 'Rematch'}</Button>}
      {!waiting && full && <p className="text-center text-sm text-ink-2">Five racks are already waiting on the tideline. Race one first.</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => nav.go('/solo')}>Solo run</Button>
        <Button variant="secondary" onClick={() => nav.go('/')}>To the shore</Button>
      </div>
    </div>
  );
}
