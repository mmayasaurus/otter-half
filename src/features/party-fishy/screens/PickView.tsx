// The line-up: the truth, your partner's fake and Barnacle's decoys, none of them saying who they are (spec 3.4).
import { useEffect, useMemo, useState } from 'react';
import type { JSX, ReactNode } from 'react';
import { motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button, toast } from '@/core/ui';
import { PartyError, usePartnerState, useSealedStep } from '@/kits/party-play-kit';
import { ChoiceRow, HostLine, SealButton, SessionShell } from '@/kits/party-stage-kit';
import { LOG } from '../config';
import { usePair } from '../hooks/usePair';
import { sameText } from '../logic/fake';
import { buildLineup } from '../logic/lineup';
import type { LineupOption } from '../logic/lineup';
import type { FactsAnswer, FactsSession, OptionId } from '../logic/types';
import { BackRow } from '../parts/BackRow';
import { HookGlyph } from '../parts/glyphs';
import { useDropIn } from '../parts/motion';
import { StemCard } from '../parts/StemCard';
import type { ShellBase } from './FactsSession';

/** Options that drop in like fish on a line; the chosen one hangs from a little hook. */
export function LineUp(p: { id: string; options: readonly LineupOption[]; value?: OptionId; onPick: (id: OptionId) => void; disabled?: boolean }): JSX.Element {
  const ref = useDropIn<HTMLDivElement>(p.id);
  const reduced = useReducedMotion();
  const [top, setTop] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]');
    setTop(el && ref.current ? el.getBoundingClientRect().top - ref.current.getBoundingClientRect().top : null);
  }, [ref, p.value]);
  return (
    <div ref={ref} className="relative">
      <ChoiceRow<OptionId> layout="stack" label="Which one is true?" options={p.options.map((o) => ({ id: o.id, label: o.text }))} value={p.value} onPick={p.onPick} disabled={p.disabled} />
      {p.value && top !== null ? (
        <motion.span key={p.value} aria-hidden="true" className="pointer-events-none absolute right-12 text-primary" style={{ top: top - 13, transformOrigin: '60% 0%' }}
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: -22, rotate: 0 }} animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, rotate: [0, 16, -10, 5, 0] }} transition={{ duration: 0.6 }}>
          <HookGlyph size={26} />
        </motion.span>
      ) : null}
    </div>
  );
}

export function PickView(p: {
  base: ShellBase; session: FactsSession; f: number; visible: readonly number[]; extras: ReactNode; back: readonly number[];
  fakes: (f: number) => { mine: string | null; theirs: string | null }; leadsToReveal: boolean;
  onSealed: (step: number, words?: string) => void; onUnsealed: (step: number) => void; onBounced: (step: number) => void;
}): JSX.Element {
  const { session } = p;
  const { me, partner } = usePair();
  /** The fact on screen: the open one, or an earlier one I went back to. */
  const [at, setAt] = useState(p.f);
  const n = session.config.facts.length;
  const fact = session.config.facts[at]!;
  const step = useSealedStep<FactsAnswer>(session.id, n + at);
  const { state, touch } = usePartnerState(session.id, n + at);
  const [pick, setPick] = useState<OptionId>();
  const { mine: myFake, theirs: theirFake } = p.fakes(at);
  const options = useMemo(() => buildLineup(fact, theirFake, myFake, session.seed, at, me.id), [fact, theirFake, myFake, session.seed, at, me.id]);
  const { mine } = step;
  const picked = mine ? (mine.answer && 'pick' in mine.answer ? mine.answer.pick : undefined) : pick;

  const go = (to: number): void => { haptics.tap(); sfx.play('slide', { volume: 0.5 }); setPick(undefined); setAt(to); };
  const send = (answer: { pick: OptionId } | null): void => {
    const here = n + at;
    step.seal(answer).catch((err) => { console.warn(LOG, 'seal', err); p.onBounced(here); });
    if (answer === null) { toast('Skip. Plenty more in the sea.', { key: 'fishy-skip' }); sfx.play('splash', { volume: 0.5 }); }
    p.onSealed(here, answer === null ? undefined : '');
    setPick(undefined);
    setAt(p.f);
  };
  const unseal = async (): Promise<void> => {
    try {
      await step.unseal();
      p.onUnsealed(n + at);
      setPick(picked);
    } catch (err) {
      toast(err instanceof PartyError && err.code === 'offline' ? 'That needs a connection. Try again in a moment.' : 'Sealed for good. They have picked too.', { tone: 'warn' });
    }
  };
  const back = p.back.filter((i) => i < at).at(-1);
  const forward = at === p.f ? undefined : p.back.find((i) => i > at && i < p.f) ?? p.f;
  return (
    <SessionShell {...p.base} step={p.visible.indexOf(at)} steps={p.visible.length} partnerState={partner ? state : undefined} footer={mine ? (
      <SealButton ready sealed onSeal={() => {}} onUnseal={step.canUnseal ? () => void unseal() : undefined}
        labels={{ sealed: step.canUnseal ? 'Sealed' : 'Sealed for good.', unseal: 'Change my pick' }} />
    ) : (
      <>
        <SealButton ready={pick !== undefined} sealed={false} onSeal={() => pick && send({ pick })}
          labels={{ seal: p.leadsToReveal ? 'Reel it in' : 'Seal my pick', notReady: 'Tap the one you believe' }} />
        <Button variant="ghost" block className="mt-1" onClick={() => send(null)}>Skip</Button>
      </>
    )}>
      {p.extras}
      <BackRow back={back} forward={forward} onGo={go} />
      <StemCard key={at} stem={fact.text} eyebrow="Which one is true?" size="md" />
      {sameText(myFake, theirFake) ? <HostLine text="Twin Tide: you both wrote the same fake. Barnacle threw it back." /> : null}
      <LineUp id={`${session.id}:${at}`} options={options} value={picked} disabled={Boolean(mine)} onPick={(id) => { setPick(id); touch(); sfx.play('tick'); }} />
    </SessionShell>
  );
}
