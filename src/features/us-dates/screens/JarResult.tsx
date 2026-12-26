// What the jar picked: a small ceremony once, then the card (spec 3.6 D, 8).
import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useNav } from '@/core/nav';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button, cx, OtterAvatar, Screen, toast } from '@/core/ui';
import { Clam, useSealedPair } from '@/kits/us-seal-kit';
import { Announce, OfflineLine } from '../components/bits';
import { DateCardFace, EmojiTile } from '../components/DateCardFace';
import { ScheduleSheet } from '../components/ScheduleSheet';
import { longDay, NO_OVERLAP, pickLine, resultLine } from '../copy';
import { RANK_OPTIONS, useDates, type Order } from '../context';
import { pairIdOf, type CurrentDraw } from '../logic/jar';
import { ideaState, openPlan } from '../logic/pile';
import { COLL, schedule } from '../store';
import type { Shake } from './Jar';

/** Results without a pair have nothing that remembers a first look, so this visit does. */
const watched = new Set<string>();

type Step = 'clams' | 'cards' | 'tide' | 'done';

export function JarResult({ current, shake, onSetUp }: { current: CurrentDraw; shake: Shake; onSetUp(): void }): ReactElement {
  const { draw, phase } = current;
  const { me, partner, partnerName, ctx, today, cardOf, titleOf } = useDates();
  const nav = useNav();
  const still = useReducedMotion();
  const pair = useSealedPair<Order>(COLL.ranks, pairIdOf(draw.id), RANK_OPTIONS);
  const picked = phase.phase === 'picked' ? phase : null;
  const winner = picked ? cardOf(picked.cardId) : undefined;
  const both = picked ? picked.via === 'overlap' || picked.via === 'tide' : true;
  const [when, setWhen] = useState(false);

  const [step, setStep] = useState<Step>(() => {
    if (still || watched.has(draw.id) || pair.state.seenAt) return 'done';
    return both ? 'clams' : 'cards';
  });
  const [celebrated] = useState(() => watched.has(draw.id) || pair.state.seenAt !== undefined);
  const { markSeen } = pair;
  useEffect(() => {
    if (step === 'done') return;
    const next: Step = step === 'clams' ? 'cards' : step === 'cards' && picked?.via === 'tide' ? 'tide' : 'done';
    if (step === 'tide') {
      sfx.play('splash');
      haptics.light();
    }
    const timer = setTimeout(() => setStep(next), step === 'clams' ? 750 : step === 'cards' ? 900 : 950);
    return () => clearTimeout(timer);
  }, [step, picked?.via]);
  useEffect(() => {
    if (step !== 'done' || watched.has(draw.id)) return;
    watched.add(draw.id);
    if (both) markSeen();
    if (celebrated) return;
    if (picked) {
      celebrate('stars');
      sfx.play('success');
      sfx.tone(659.25, 0.2, { delay: 0.18 });
      haptics.success();
    } else sfx.play('slide');
  }, [step, draw.id, both, markSeen, celebrated, picked]);

  const again = (): void => {
    if (!shake(draw.filters, { draw, ordering: false })) toast('Nothing fits those settings right now.');
  };
  const otters = (mood: 'happy' | 'worried' | 'love'): ReactNode => (
    <div aria-hidden="true" className={cx('relative z-10 -mt-3 flex justify-center', partner ? 'gap-16' : '')}>
      <span className={cx(mood === 'worried' && !still && 'dates-shrug')}><OtterAvatar look={me.otter} size={84} mood={mood} /></span>
      {partner && <span className={cx(mood === 'worried' && !still && 'dates-shrug')}><OtterAvatar look={partner.otter} size={84} mood={mood} /></span>}
    </div>
  );

  if (step !== 'done') {
    return (
      <Screen title="Date Jar">
        <button type="button" onClick={() => setStep('done')} aria-label="Skip to the result" className="flex min-h-[60dvh] w-full flex-col items-center justify-center gap-8">
          {step === 'clams' ? (
            <div className="flex items-end gap-6">
              <Opening color={me.color} />
              {partner && <Opening color={partner.color} />}
            </div>
          ) : (
            <div className="relative flex w-full items-start justify-center gap-3">
              {draw.cardIds.map((id, i) => {
                const card = cardOf(id);
                const wins = picked ? id === picked.cardId : false;
                const falls = step === 'tide' ? !wins : !wins && picked?.via !== 'tide';
                return (
                  <motion.span key={id} className="flex w-24 flex-col items-center gap-2 text-center text-sm leading-tight font-semibold" initial={{ opacity: 0, y: -20 }}
                    animate={falls ? { opacity: 0, y: 90, rotate: i % 2 ? 14 : -14 } : { opacity: 1, y: 0, scale: wins && picked?.via !== 'tide' ? 1.08 : 1 }} transition={{ duration: 0.45, delay: falls ? 0.3 : 0.06 * i }}>
                    {card && <EmojiTile card={card} size="lg" />}{titleOf(id)}
                  </motion.span>
                );
              })}
              {step === 'tide' && (
                <span className="pointer-events-none absolute -inset-x-4 -inset-y-6 overflow-hidden">
                  <svg viewBox="0 0 400 160" preserveAspectRatio="none" className="dates-wash size-full" aria-hidden="true">
                    <path d="M0 40c40-34 80-34 120 0s80 34 120 0 80-34 120 0l40 14v106H0Z" fill="var(--oh-cove)" opacity="0.75" />
                    <path d="M0 40c40-34 80-34 120 0s80 34 120 0 80-34 120 0" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
                  </svg>
                </span>
              )}
            </div>
          )}
        </button>
      </Screen>
    );
  }

  if (!picked) {
    return (
      <Screen title="Date Jar">
        <OfflineLine />
        <div className="flex flex-col items-center gap-5 pt-10 text-center">
          {otters('worried')}
          <p role="status" className="font-display text-2xl leading-snug text-balance">{pickLine(NO_OVERLAP, draw.id)}</p>
          <div className="mt-2 flex w-full flex-col gap-2">
            <Button block onClick={again}>Shake again</Button>
            <Button block variant="secondary" onClick={() => nav.go('/pile')}>Open the Yes pile</Button>
            <Button block variant="ghost" onClick={onSetUp}>Change the settings</Button>
          </div>
        </div>
      </Screen>
    );
  }

  const plan = openPlan(picked.cardId, ctx);
  const planned = plan && ideaState(picked.cardId, ctx, today) === 'pencilled' ? plan : null;
  const pop = still ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.2 } }
    : { initial: celebrated ? false as const : { scale: 0.8, y: 60 }, animate: { scale: [0.8, 1.05, 1], y: 0 }, transition: { duration: 0.45 } };
  return (
    <Screen title="The jar has spoken">
      <OfflineLine />
      <Announce>{`The jar picked ${titleOf(picked.cardId)}.`}</Announce>
      <AnimatePresence>
        <motion.div {...(celebrated ? {} : pop)} className="mx-auto w-full max-w-[340px]">
          <div className="overflow-hidden rounded-card border-2 border-together shadow-pop">
            {winner ? <DateCardFace card={winner} /> : <p className="bg-surface p-6 text-center font-display text-2xl font-semibold">{titleOf(picked.cardId)}</p>}
          </div>
        </motion.div>
      </AnimatePresence>
      {otters('love')}
      <p className="mt-1 text-center font-display text-lg text-balance" data-testid="jar-line">{resultLine(picked, me.id, partnerName)}</p>
      <div className="mt-4 flex flex-col gap-2">
        {planned ? (
          <>
            <p role="status" className="text-center text-ink-2">Pencilled in for {planned.day === today ? 'tonight' : longDay(planned.day, today)}.</p>
            <Button block onClick={() => nav.go(`/idea/${picked.cardId}`)}>Open the idea</Button>
          </>
        ) : winner && (
          <>
            <Button block onClick={() => { sfx.play('place'); haptics.light(); schedule(winner, today, { fromDraw: draw.id }); }}>Tonight</Button>
            <Button block variant="secondary" onClick={() => setWhen(true)}>Another day</Button>
          </>
        )}
        <div className="flex flex-wrap justify-center gap-x-2">
          <Button variant="ghost" size="sm" onClick={again}>Shake again</Button>
          <Button variant="ghost" size="sm" onClick={onSetUp}>Change the settings</Button>
        </div>
      </div>
      {winner && <ScheduleSheet idea={winner} open={when} onClose={() => setWhen(false)} fromDraw={draw.id} />}
    </Screen>
  );
}

/** A clam that was shut a moment ago. */
function Opening({ color }: { color: string }): ReactElement {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOpen(true), 200);
    return () => clearTimeout(timer);
  }, []);
  return <Clam color={color} state={open ? 'open' : 'sealed'} size={130} label="" />;
}
