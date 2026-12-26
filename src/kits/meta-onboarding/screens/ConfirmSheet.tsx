// S10: "Is this your person?" Asked of whoever started the Raft, over any calm screen, until it is answered.
// Yes turns the sheet into the little pairing ceremony; no takes a second, plain step.
import { useEffect, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { celebrate, haptics, semitones, sfx } from '@/core/fx';
import { Button, Sheet } from '@/core/ui';
import { Figure, RaftScene } from '../art/scene';
import { useBasket } from '../basket';
import { ConceptLine } from '../concepts';
import { useBasketDocs, useBusy, useCrew, useJourneyDoc, type Crew } from '../hooks';
import { lateDrafts } from '../logic/basket';
import { handOver } from '../ops/basket';
import { confirmYes, declinePartner } from '../ops/pairing';
import { useEnv } from '../ports';
import { t } from '../strings';
import type { RewardReceipt } from '../types';
import { Frame } from './parts';

type Phase = { kind: 'ask' } | { kind: 'remove'; trouble?: string } | { kind: 'saved' } | { kind: 'done'; receipt: RewardReceipt | null } | { kind: 'already' };

/** `onClose` leaves the question for later; `onDone` runs once there is nothing more to say. */
export function ConfirmBody({ onDone, onPhase }: { onDone(): void; onPhase?(answered: boolean): void }): ReactElement | null {
  const env = useEnv();
  const live = useCrew();
  // The person asked about stays on screen even when the member list changes underneath.
  const [crew] = useState<Crew | null>(live);
  const [phase, setPhaseState] = useState<Phase>({ kind: 'ask' });
  const online = env.hooks.useOnline();
  const { busy, run } = useBusy();
  const partner = crew?.partner;
  const setPhase = (p: Phase) => { setPhaseState(p); onPhase?.(p.kind !== 'ask' && p.kind !== 'remove'); };
  if (!crew || !partner) return null;

  const yes = () => run(async () => {
    // Said before the write: saving the answer ends "is this due?", and a sheet that closes for that moment
    // unmounts this body, then opens again asking the same question.
    onPhase?.(true);
    const res = await confirmYes(env);
    if (res.kind === 'gone') return onDone();
    if (res.kind === 'saved') return setPhase({ kind: 'saved' });
    setPhase({ kind: 'done', receipt: res.receipt });
  });
  const remove = () => run(async () => {
    const res = await declinePartner(env).catch((error: unknown) => {
      console.warn('[meta-onboarding] remove:', error);
      return { ok: false as const, reason: 'failed' as const };
    });
    if (res.ok) {
      onDone();
      env.nav.go('/welcome/invite?fresh=1');
    } else if (res.reason === 'already-confirmed') setPhase({ kind: 'already' });
    else if (res.reason === 'gone') onDone();
    else setPhase({ kind: 'remove', trouble: t(res.reason === 'offline' ? 'confirm.remove.offline' : 'confirm.remove.failed') });
  });

  if (phase.kind === 'remove') {
    return (
      <div className="flex flex-col gap-4 pt-2">
        <h2 className="text-xl text-ink">{t('confirm.remove.title', { name: partner.name })}</h2>
        <p className="text-ink-2">{t(env.identity.removal === 'restart' ? 'confirm.remove.restart' : 'confirm.remove.body')}</p>
        <p aria-live="polite" className="text-ink-2 empty:hidden">{!online ? t('confirm.remove.offline') : phase.trouble ?? ''}</p>
        {env.identity.removal === 'restart' && online && !busy
          ? <env.parts.Hold label={t('confirm.remove.btn.restart')} onConfirm={() => void remove()} />
          : <Button block variant="secondary" disabled={!online} loading={busy} onClick={() => void remove()}>{t(env.identity.removal === 'restart' ? 'confirm.remove.btn.restart' : 'confirm.remove.btn')}</Button>}
        <Button block variant="ghost" disabled={busy} onClick={() => setPhase({ kind: 'ask' })}>{t('confirm.remove.btn.back')}</Button>
      </div>
    );
  }
  if (phase.kind === 'saved' || phase.kind === 'already') {
    return (
      <div className="flex flex-col gap-5 pt-2 text-center">
        <p role="status" className="text-lg text-ink">{t(phase.kind === 'saved' ? 'confirm.saved' : 'confirm.already')}</p>
        <Button block onClick={onDone}>{t('invite.btn.raft')}</Button>
      </div>
    );
  }
  if (phase.kind === 'done') return <Ceremony crew={{ ...crew, partner }} receipt={phase.receipt} onDone={onDone} />;
  return (
    <div className="flex flex-col items-center gap-4 pt-2 text-center">
      <motion.span className="rounded-pill bg-surface-2 p-2" style={{ boxShadow: `0 0 0 5px ${partner.color}` }} initial={{ y: 18, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
        <Figure look={partner.otter} memberId={partner.id} pose="wave" mood="excited" size={128} />
      </motion.span>
      <div aria-live="polite">
        <h2 className="text-[1.6rem] leading-tight text-ink">{t('confirm.title', { name: partner.name })}</h2>
        <p className="mt-1 text-lg text-ink-2">{t('confirm.body')}</p>
      </div>
      <Button size="lg" block loading={busy} onClick={() => void yes()}>{t('confirm.btn.yes', { name: partner.name })}</Button>
      <Button block variant="ghost" disabled={busy} onClick={() => setPhase({ kind: 'remove' })}>{t('confirm.btn.no')}</Button>
    </div>
  );
}

function Ceremony({ crew, receipt, onDone }: { crew: Crew; receipt: RewardReceipt | null; onDone(): void }): ReactElement {
  const env = useEnv();
  const paw = env.hooks.usePaw();
  useEffect(() => {
    haptics.success();
    celebrate('confetti', { count: 36, sound: false });
    const pearls = receipt?.pearls ?? 0;
    for (let i = 0; i < pearls; i++) sfx.play('pearl', { delay: 0.45 + i * 0.16, pitch: semitones([0, 2, 4, 7, 9][i % 5]), volume: 0.7 });
  }, [receipt]);
  return (
    <div className="flex flex-col items-center gap-3 text-center" data-ceremony>
      <div className="w-full overflow-hidden rounded-card bg-primary-soft pt-3">
        <RaftScene otters={[{ look: crew.me.otter, color: crew.me.color, memberId: crew.me.id, mood: 'love' }, crew.partner ? { look: crew.partner.otter, color: crew.partner.color, memberId: crew.partner.id, mood: 'love' } : null]} together height={210} />
      </div>
      <h2 className="text-[1.6rem] text-ink">{t('confirm.done.title')}</h2>
      <p className="max-w-full text-ink-2 [overflow-wrap:anywhere]">{t('confirm.done.body', { name: crew.partner?.name ?? '', raft: crew.raft.name })}</p>
      <env.parts.Chips receipt={receipt} />
      {(receipt?.pearls ?? 0) > 0 && <ConceptLine concept="pearls" />}
      <LateBasket />
      {!paw.complete && <div className="py-2"><env.parts.PawPad size={132} /></div>}
      <Button block onClick={onDone}>{t('invite.btn.raft')}</Button>
    </div>
  );
}

/** Things that never got tucked in can still be handed over, once, right here. */
function LateBasket(): ReactElement | null {
  const env = useEnv();
  const crew = useCrew();
  const { basket } = useBasket();
  const { journey } = useJourneyDoc();
  const { firstq } = useBasketDocs(crew?.me.id);
  const { busy, run } = useBusy();
  const [state, setState] = useState<'ask' | 'kept' | 'done'>('ask');
  const late = lateDrafts(basket, { answered: firstq.some((d) => d.memberId === crew?.me.id), chosenId: journey?.firstQuestionId });
  if (state === 'done') return <p role="status" className="font-bold text-ink-2">{t('confirm.late.done')}</p>;
  if (state === 'kept') return <p role="status" className="text-ink-2">{t('confirm.late.kept')}</p>;
  if (late.length === 0) return null;
  return (
    <div className="w-full rounded-card bg-surface-2 p-4 text-left" data-late-basket>
      <p className="text-ink">{t('confirm.late')}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" loading={busy} onClick={() => void run(async () => { await handOver(env); setState('done'); })}>{t('confirm.late.btn.yes')}</Button>
        <Button size="sm" variant="ghost" onClick={() => setState('kept')}>{t('confirm.late.btn.no')}</Button>
      </div>
    </div>
  );
}

export function ConfirmSheet({ open, onClose, onAnswered }: { open: boolean; onClose(): void; onAnswered(): void }): ReactElement {
  const crew = useCrew();
  return (
    <Sheet open={open} onClose={onClose} label={t('confirm.title', { name: crew?.partner?.name ?? t('friend') })}>
      <ConfirmBody onDone={onClose} onPhase={(answered) => { if (answered) onAnswered(); }} />
    </Sheet>
  );
}

/** /welcome/confirm: the same thing as a page, where the notice leads. */
export function ConfirmPage(): ReactElement | null {
  const env = useEnv();
  const raft = useCrew()?.raft;
  const [started] = useState(() => ({ due: false }));
  const waiting = Boolean(raft && raft.launched && raft.members.length > 1 && !raft.confirmedMemberId && raft.me === raft.firstAboard);
  if (waiting) started.due = true;
  const home = () => env.nav.go('/', { replace: true });
  useEffect(() => { if (raft && !started.due) env.nav.go('/', { replace: true }); }, [raft, started, env]);
  return (
    <Frame back={home}>
      {started.due && <div className="mx-auto max-w-[26rem] pb-safe-4 pt-6"><ConfirmBody onDone={home} /></div>}
    </Frame>
  );
}
