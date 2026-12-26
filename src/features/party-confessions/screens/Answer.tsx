// One card on screen: tap, and it seals itself (spec 3.3). Both decks share the frame; what is asked differs.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { motion } from 'motion/react';
import { sfx, useReducedMotion } from '@/core/fx';
import { useMySetting } from '@/core/services';
import { Button, IconButton, toast } from '@/core/ui';
import { CardMenu } from '@/kits/party-deck-kit';
import { PartyError, useSealedStep } from '@/kits/party-play-kit';
import { HostLine, SealButton, SessionShell, partySfx } from '@/kits/party-stage-kit';
import { Lift } from '../components/Lift';
import { AUTO_SEAL_MS, CONFIRM_SETTING } from '../config';
import { DECKS } from '../decks';
import { useAutoSeal } from '../hooks/useAutoSeal';
import { nameOf, usePair } from '../hooks/usePair';
import type { ConfSession, Have } from '../logic/types';
import type { Tile } from '../logic/who';
import { tileOf, toStored } from '../logic/who';
import { AnswerNever } from './AnswerNever';
import { AnswerWhich } from './AnswerWhich';

/** The hold: a thin bar in a row that keeps its height, so nothing jumps under a thumb. */
function SealingBar({ holding, again }: { holding: boolean; again: string }) {
  const reduced = useReducedMotion();
  return (
    <div data-sealing={holding} className="-my-1 flex h-6 items-center gap-3 px-1">
      {holding ? (
        <>
          <span className="text-[0.8125rem] font-bold text-ink-2">Sealing…</span>
          {reduced ? null : (
            <span aria-hidden="true" className="h-1.5 flex-1 overflow-hidden rounded-pill bg-line">
              <motion.span key={again} className="block h-full rounded-pill bg-primary" style={{ transformOrigin: '0% 50%' }}
                initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: AUTO_SEAL_MS / 1000, ease: 'linear' }} />
            </span>
          )}
        </>
      ) : null}
    </div>
  );
}

export interface AnswerProps {
  session: ConfSession; index: number;
  /** Position among the cards I can see, and how many those are. */
  place: number; count: number;
  /** A reveal is waiting for me. */
  ready: boolean;
  lift: number; hostLine: string | null;
  /** Move focus to the card when it appears: the previous one has just been sealed. */
  focus: boolean;
  base: Omit<Parameters<typeof SessionShell>[0], 'children'>; quiet: ReactNode;
  onBack?: () => void; onForward?: () => void;
  onSealed: (skipped: boolean) => void; onUnsealed: () => void; onFailed: () => void;
}

export function AnswerStep(p: AnswerProps) {
  const { session, index } = p;
  const step = session.steps[index]!;
  const { deck } = session.config;
  const { me, partner, other } = usePair();
  const [confirm] = useMySetting<boolean>(CONFIRM_SETTING, false);
  const { status, mine, partnerSealed, canUnseal, seal, unseal } = useSealedStep<string, Have>(session.id, index);
  const [pick, setPick] = useState<string>();
  const [guess, setGuess] = useState<Have>();
  const sent = useRef(false);
  const card = useRef<HTMLDivElement>(null);
  const [focusFirst] = useState(p.focus);
  useEffect(() => { if (focusFirst) card.current?.focus({ preventScroll: true }); }, [focusFirst]);

  const send = (answer: string | null): void => {
    if (sent.current) return;
    sent.current = true;
    const extra = answer !== null && deck === 'never' && guess ? { prediction: guess } : undefined;
    seal(answer, extra).catch((err) => {
      sent.current = false;
      console.warn('[party-confessions] seal', err);
      toast('That did not seal. Try once more.', { tone: 'warn' });
      p.onFailed();
    });
    if (answer === null) { toast('Skip. Plenty more in the sea.', { key: 'conf-skip' }); sfx.play('splash', { volume: 0.5 }); }
    p.onSealed(answer === null);
  };

  const complete = pick !== undefined && (deck === 'which' || guess !== undefined);
  const answer = status === 'ready' && !mine && complete ? `${pick}:${guess ?? ''}` : undefined;
  const holding = useAutoSeal(answer, !confirm, () => { partySfx.seal(); send(pick!); });

  const takeBack = async (): Promise<void> => {
    try {
      await unseal();
      setPick(undefined);
      setGuess(undefined);
      sent.current = false;
      p.onUnsealed();
    } catch (err) {
      const code = err instanceof PartyError ? err.code : '';
      toast(code === 'offline' ? 'That needs a connection. Try again in a moment.' : 'Sealed for good. They have answered too.', { tone: 'warn' });
    }
  };

  const shown = mine ? mine.answer ?? undefined : pick;
  const waitingFor = deck === 'never' && pick !== undefined ? `Now guess about ${nameOf(other)}` : 'Tap one to begin';
  const body = {
    step, partnerName: partner?.name, disabled: Boolean(mine),
    actions: step.source === 'custom' ? undefined : (
      <CardMenu deck={DECKS[deck]} cardId={step.cardId} onRetired={mine ? undefined : () => send(null)} />
    ),
    bar: mine || confirm ? null : <SealingBar holding={holding} again={answer ?? ''} />,
  };

  const footer = mine ? (
    <div className="flex flex-col items-center gap-1 text-center">
      {canUnseal ? <Button variant="ghost" block onClick={() => void takeBack()}>Change my answer</Button>
        : <p className="py-3 text-[0.9375rem] font-bold text-ink-2">{partnerSealed ? 'Sealed for good.' : 'Sealed. You can change it once this phone is back online.'}</p>}
    </div>
  ) : (
    <>
      {confirm ? <SealButton ready={answer !== undefined} sealed={false} onSeal={() => send(pick!)} labels={{ notReady: waitingFor }} /> : null}
      <Button variant="ghost" block className={confirm ? 'mt-1' : ''} onClick={() => send(null)}>Skip</Button>
    </>
  );

  return (
    <SessionShell {...p.base} step={p.place} steps={p.count} footer={(
      <>
        {p.ready ? <p role="status" className="mx-auto mb-2 w-fit rounded-pill bg-accent-soft px-4 py-1.5 text-sm font-bold text-ink">A bubble is ready to pop</p> : null}
        {footer}
      </>
    )}>
      {p.quiet}
      <div ref={card} tabIndex={-1} className="relative flex flex-col gap-3 outline-none">
        <Lift at={p.lift} />
        {p.onBack || p.onForward ? (
          <div className="-mb-1 flex items-center justify-between">
            {p.onBack ? <IconButton label="Back one card" icon={ChevronLeft} onClick={p.onBack} /> : <span />}
            {p.onForward ? <Button size="sm" variant="ghost" onClick={p.onForward}>Forward</Button> : null}
          </div>
        ) : null}
        {deck === 'which'
          ? <AnswerWhich {...body} value={shown === undefined ? undefined : tileOf(shown, me.id)} onPick={(t: Tile) => setPick(toStored(t, me.id, partner?.id ?? null))} />
          : <AnswerNever {...body} value={shown as Have | undefined} guess={mine ? mine.prediction : guess} onPick={setPick} onGuess={setGuess} />}
        {mine && mine.answer === null ? <p className="text-center text-[0.9375rem] text-ink-2">You let this one swim by.</p> : null}
        {p.hostLine ? <HostLine text={p.hostLine} /> : null}
      </div>
    </SessionShell>
  );
}
