// Write a fake that sounds true, and seal it (spec 3.3, 4.2).
import { useEffect, useRef, useState } from 'react';
import type { JSX, ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Lightbulb } from 'lucide-react';
import { rng } from '@/core/gamekit';
import { haptics, sfx, shake, useReducedMotion } from '@/core/fx';
import { Button, TextField, toast } from '@/core/ui';
import { PartyError, usePartnerState, useSealedStep } from '@/kits/party-play-kit';
import { SealButton, SessionShell, partySfx } from '@/kits/party-stage-kit';
import { FAKE_MAX, LOG } from '../config';
import { WRITE_TIPS } from '../content/tips';
import { usePair } from '../hooks/usePair';
import { checkFake, cleanFake } from '../logic/fake';
import type { FactsAnswer, FactsSession } from '../logic/types';
import { BackRow } from '../parts/BackRow';
import { NetGlyph } from '../parts/glyphs';
import { Lift } from '../parts/motion';
import { StemCard } from '../parts/StemCard';
import type { ShellBase } from './FactsSession';

const TAKEN = 'Barnacle already has that one in the net. Try another.';

export function ReadyPill({ children }: { children: ReactNode }): JSX.Element {
  return <p role="status" className="mx-auto mb-2 w-fit rounded-pill bg-accent-soft px-4 py-1.5 text-sm font-bold text-ink">{children}</p>;
}

/** Barnacle's net passes over the field. Give it a new `n` each time. */
function NetSwipe({ n }: { n: number }): JSX.Element | null {
  const reduced = useReducedMotion();
  if (n === 0 || reduced) return null;
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden rounded-[1rem]">
      <AnimatePresence>
        <motion.span key={n} className="absolute left-0 top-3 text-primary" initial={{ x: '105%', left: '100%', rotate: 14, opacity: 1 }}
          animate={{ x: '-110%', left: '0%', rotate: -12, opacity: [1, 1, 0] }} transition={{ duration: 0.75, ease: 'easeInOut' }}>
          <NetGlyph />
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function WriteView(p: {
  base: ShellBase; session: FactsSession; f: number; visible: readonly number[]; extras: ReactNode; lift: { n: number; words?: string };
  ready: 'reveal' | 'lineup' | null; back: readonly number[];
  onSealed: (step: number, words?: string) => void; onUnsealed: (step: number) => void; onBounced: (step: number) => void;
}): JSX.Element {
  const { session, visible } = p;
  const { partner } = usePair();
  /** The fact on screen: the open one, or an earlier one I went back to. */
  const [at, setAt] = useState(p.f);
  const fact = session.config.facts[at]!;
  const step = useSealedStep<FactsAnswer>(session.id, at);
  const { state, touch } = usePartnerState(session.id, at);
  const [text, setText] = useState('');
  const [taken, setTaken] = useState(0);
  const field = useRef<HTMLDivElement>(null);
  const place = visible.indexOf(at);
  const { mine } = step;
  const mineFake = mine?.answer && 'fake' in mine.answer ? mine.answer.fake : null;
  const shown = mine ? mineFake ?? '' : cleanFake(text);
  const check = checkFake(text, fact);

  useEffect(() => { setText(''); setTaken(0); }, [at]);

  const go = (to: number): void => { haptics.tap(); sfx.play('slide', { volume: 0.5 }); setAt(to); };
  const send = (answer: { fake: string } | null): void => {
    const here = at;
    step.seal(answer).catch((err) => { console.warn(LOG, 'seal', err); p.onBounced(here); });
    p.onSealed(here, answer?.fake);
    setAt(p.f);
  };
  const refuse = (): void => {
    setTaken((k) => k + 1);
    shake(field.current);
    sfx.play('whoosh', { volume: 0.6 });
    haptics.error();
  };
  const seal = (): void => { if (check === 'ok') send({ fake: cleanFake(text) }); };
  const enter = (): void => {
    if (check === 'taken') refuse();
    else if (check === 'ok') { partySfx.seal(); seal(); }
  };
  const unseal = async (): Promise<void> => {
    try {
      await step.unseal();
      p.onUnsealed(at);
      setText(mineFake ?? '');
    } catch (err) {
      toast(err instanceof PartyError && err.code === 'offline' ? 'That needs a connection. Try again in a moment.' : 'Sealed for good. They have written theirs too.', { tone: 'warn' });
    }
  };

  const tip = rng(`${session.seed}:${at}:tip`).pick([...WRITE_TIPS]);
  const back = p.back.filter((i) => i < at).at(-1);
  const forward = at === p.f ? undefined : p.back.find((i) => i > at && i < p.f) ?? p.f;
  return (
    <SessionShell {...p.base} step={place} steps={visible.length} partnerState={partner ? state : undefined} footer={(
      <>
        {p.ready ? <ReadyPill>{p.ready === 'reveal' ? 'A reveal is ready to pop' : 'The line-up is ready'}</ReadyPill> : null}
        {mine ? (
          <SealButton ready sealed onSeal={() => {}} onUnseal={step.canUnseal ? () => void unseal() : undefined}
            labels={{ sealed: step.canUnseal ? 'Sealed' : 'Sealed for good.', unseal: 'Change my fake' }} />
        ) : (
          <>
            {/* A fake that is taken must not sound like a sealed one: the press stops here, before the button hears it. */}
            <div onClickCapture={check === 'taken' ? (e) => { e.stopPropagation(); refuse(); } : undefined}>
              <SealButton ready={check === 'ok' || check === 'taken'} sealed={false} onSeal={seal} labels={{ seal: 'Seal it', notReady: 'Write a fake to seal' }} />
            </div>
            <Button variant="ghost" block className="mt-1" onClick={() => { haptics.tap(); send(null); }}>Barnacle, you bluff</Button>
          </>
        )}
      </>
    )}>
      {p.extras}
      <div className="relative flex flex-col gap-4">
        <Lift n={p.lift.n} words={p.lift.words} />
        <BackRow back={back} forward={forward} onGo={go} />
        <StemCard key={at} stem={fact.text} eyebrow={`Fishy fact ${place + 1}`} typing={shown} />
        {mine ? (
          <p className="text-center text-[0.9375rem] text-ink-2">{mineFake ? 'Your fake is in the bubble.' : 'No fake from you here. Barnacle has this one covered.'}</p>
        ) : (
          <div ref={field} className="relative">
            <NetSwipe n={taken} />
            <TextField key={at} label="Your fake" value={text} maxLength={FAKE_MAX} showCount autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="done"
              hint="Make it sound true. Match the shape of a real answer." error={taken > 0 && check === 'taken' ? TAKEN : undefined}
              onChange={(t) => { setText(t); touch(); }} onSubmit={enter} />
          </div>
        )}
        {mine ? null : (
          <p className="flex items-start gap-2 px-1 text-[0.9375rem] leading-snug text-ink-2">
            <Lightbulb size={18} aria-hidden="true" className="mt-0.5 flex-none text-shell" />{tip}
          </p>
        )}
      </div>
    </SessionShell>
  );
}
