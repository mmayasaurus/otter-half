// The last page: the ending washes up, and then what the two of you make of it (spec 3.8).
import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { motion } from 'motion/react';
import { useNav } from '@/core/nav';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { toast } from '@/core/ui';
import { PartyError, useStoryQueue } from '@/kits/party-play-kit';
import { FollowUp, PartnerOtter, SummaryCard, TalkingOverlay } from '@/kits/party-stage-kit';
import { MODULE_ID } from '../config';
import type { EndView, ReaderModel } from '../hooks/model';
import { howYouGotHere } from '../logic/text';
import { ENDING, MAP, endingAt, sawTitle } from '../strings';
import { PathMap } from '../ui/PathMap';

const PAUSE_MS = 600;

export function Ending({ model, end }: { model: ReaderModel; end: EndView }): JSX.Element | null {
  const nav = useNav();
  const still = useReducedMotion();
  const stories = useStoryQueue();
  const [up, setUp] = useState(false);
  const [talking, setTalking] = useState(false);
  const [later, setLater] = useState(false);
  const plate = useRef<HTMLDivElement>(null);
  const cheer = useRef(end);
  cheer.current = end;

  useEffect(() => {
    const wait = setTimeout(() => setUp(true), PAUSE_MS);
    return () => clearTimeout(wait);
  }, []);
  const settled = end.rewards !== undefined; // the run is written, so "new" is known
  const cheered = useRef(false);
  useEffect(() => {
    if (!up || !settled || cheered.current || !cheer.current.fresh) return;
    cheered.current = true;
    if (cheer.current.isNew) {
      sfx.play('levelup');
      haptics.success();
      celebrate('shells', { ...(plate.current ? { origin: plate.current } : {}), count: 26 });
    } else sfx.play('success', { volume: 0.7 });
  }, [up, settled]);

  if (!up) return null;
  const { ending } = end;
  const split = model.walk.stops.some((s) => s.kind === 'split');
  const book = { label: split ? sawTitle(model.other.name) : ENDING.asBook, onPress: () => nav.go(`/book/${end.runId}`) };
  const shelf = { label: ENDING.toShelf, onPress: () => nav.go('/', { replace: true }) };
  const tellLater = (): void => {
    setLater(true);
    stories.add(ending.ask, { moduleId: MODULE_ID }).catch((err) => {
      setLater(false);
      toast(err instanceof PartyError && err.code === 'queue-full' ? ENDING.queueFull : ENDING.notSaved);
    });
  };
  const lines = [...(end.isNew || !settled ? [endingAt(Math.max(1, end.found), model.card.endings, model.card.title)] : []),
    howYouGotHere(model.walk.stops)].filter(Boolean);
  return (
    <>
      <motion.div ref={plate} data-ending={ending.id} initial={still ? { opacity: 0 } : { opacity: 0, y: 60, rotate: -2 }} animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={still ? { duration: 0.2 } : { type: 'spring', stiffness: 110, damping: 14 }}
        className="flex flex-col items-center gap-2 rounded-card border-2 border-shell bg-shell-soft px-5 pb-5 pt-6 text-center text-ink shadow-card">
        <span aria-hidden="true" className="text-[3.25rem] leading-none">{ending.glyph}</span>
        <span className="text-[0.8125rem] font-extrabold uppercase tracking-[0.06em] text-ink-2">{model.solo ? ENDING.withBarnacle : ENDING.eyebrow}</span>
        <h2 className="font-display text-[1.75rem] font-semibold leading-tight [overflow-wrap:anywhere]">{ending.title}</h2>
        <p className="max-w-[30ch] text-[1rem] leading-snug text-ink-2">{ending.line}</p>
        <span aria-hidden="true" className="mt-2 flex -space-x-2">
          <PartnerOtter who={model.me} size={56} mood={end.isNew ? 'delighted' : 'idle'} silent /><PartnerOtter who={model.other} size={56} mood={end.isNew ? 'delighted' : 'idle'} silent />
        </span>
      </motion.div>
      <SummaryCard title={!settled ? model.card.title : end.isNew ? ENDING.fresh : ENDING.again} lines={lines}
        {...(end.rewards ? { rewards: end.rewards } : {})}
        primary={end.toMoonpath ? { label: ENDING.toMoonpath, onPress: end.toMoonpath } : book}
        secondary={end.toMoonpath ? book : shelf} />
      <FollowUp text={ending.ask} onTellMeLater={tellLater} laterDone={later} onTalking={() => setTalking(true)} />
      <section className="flex flex-col gap-2">
        <h2 className="font-display text-[1.1875rem] font-semibold">{MAP.title}</h2>
        <PathMap tale={model.tale} runs={end.runs} draw={end.fresh ? model.walk.path : undefined} />
      </section>
      {talking ? <TalkingOverlay onResume={() => setTalking(false)} /> : null}
    </>
  );
}
