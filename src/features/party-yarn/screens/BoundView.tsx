// From two titles to a book: the pop (when it was not seen yet), the press, and the summary (spec 3.6, 8).
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useConnection, useMe } from '@/core/sdk';
import { Button } from '@/core/ui';
import { leaveTo, useFinishReceipt } from '@/kits/party-play-kit';
import { SessionShell, SummaryCard } from '@/kits/party-stage-kit';
import { LoosePages } from '../components/LoosePages';
import { plural } from '../components/Bits';
import { YarnMenu } from '../components/YarnMenu';
import { TITLE } from '../config';
import { usePartnerWho } from '../hooks/people';
import type { Flow } from '../hooks/useYarnFlow';
import { authored } from '../logic/book';
import { areTwins } from '../logic/title';
import type { BookDoc } from '../logic/types';
import { BINDING_OFFLINE } from './PagesView';
import { TitlePop, hasPopped } from './VoteView';
import type { StageProps } from './WriteView';

const PRESS_MS = 800;
const REST_MS = 700;

/** Pages stack up, a spine wraps round them and the title is pressed on letter by letter. */
function Press({ title, pages }: { title: string | undefined; pages: number }) {
  const reduced = useReducedMotion();
  const letters = Array.from(title ?? '');
  return (
    <div className="flex flex-col items-center gap-5 py-6">
      <div className="relative h-56 w-44" aria-hidden="true">
        {Array.from({ length: Math.min(6, pages) }, (_, i) => (
          <motion.span key={i} className="absolute inset-y-2 left-3 right-1 rounded-[0.6rem] border border-line bg-surface shadow-card"
            initial={reduced ? false : { y: -70 - i * 10, rotate: i % 2 ? 7 : -7, opacity: 0 }} animate={{ y: -i * 1.5, x: i * 1.5, rotate: 0, opacity: 1 }} transition={{ duration: 0.3, delay: i * 0.06 }} />
        ))}
        {title ? (
          <motion.div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-[0.8rem] bg-primary p-4 text-primary-ink shadow-pop" style={{ transformOrigin: 'left center' }}
            initial={reduced ? { opacity: 0 } : { rotateY: -95, opacity: 0.6 }} animate={{ rotateY: 0, opacity: 1 }} transition={{ duration: reduced ? 0.15 : 0.35 }}>
            <span className="absolute inset-y-0 left-0 w-3 bg-ink/20" />
            <p className="pl-2 text-center font-display text-lg font-semibold leading-snug [overflow-wrap:anywhere]">
              {letters.map((c, i) => (
                <motion.span key={i} initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.05, delay: 0.25 + (i / letters.length) * 0.55 }}>{c}</motion.span>
              ))}
            </p>
          </motion.div>
        ) : null}
      </div>
      <p role="status" className="font-semibold text-ink-2">{title ? 'Bound.' : 'Binding…'}</p>
    </div>
  );
}

function Summary({ id, book }: { id: string; book: BookDoc }) {
  const nav = useNav();
  const receipt = useFinishReceipt(id);
  const lines = authored(book.pages);
  const authors = new Set(lines.map((p) => p.by)).size;
  const twist = lines.some((p) => p.turn === book.twist.turn);
  const read = { label: 'Read it aloud', onPress: () => nav.go(`/b/${id}/read`) };
  const back = book.launch?.returnTo;
  return (
    <SummaryCard title={book.title} lines={[`${plural(lines.length, 'line')}, ${plural(authors, 'author')}${twist ? ', 1 twist' : ''}.`]}
      {...(receipt ? { rewards: { shells: receipt.shells, pearls: receipt.pearls } } : {})}
      primary={back ? { label: 'Back to your evening', onPress: () => leaveTo(back) } : read}
      secondary={back ? read : { label: 'Back to the shelf', onPress: () => nav.go('/', { replace: true }) }} />
  );
}

export function BoundView({ flow, live, onExit }: StageProps) {
  const me = useMe();
  const partner = usePartnerWho();
  const { online } = useConnection();
  const { book, binding, titles, yarn } = flow;
  const { pa, pb } = titles.info;
  const twins = areTwins(pa, pb);
  const [stage, setStage] = useState<'pop' | 'press' | 'summary'>(() => (titles.step.revealed && pa !== null && pb !== null && !hasPopped(flow) ? 'pop' : 'press'));
  const [reading, setReading] = useState(false);
  const bound = book !== undefined;

  useEffect(() => {
    if (stage !== 'press' || !bound) return undefined;
    sfx.play('success', { delay: PRESS_MS / 1000 });
    const timers = [
      setTimeout(() => { celebrate('confetti'); haptics.success(); }, PRESS_MS),
      setTimeout(() => setStage('summary'), PRESS_MS + REST_MS),
    ];
    return () => timers.forEach(clearTimeout);
  }, [stage, bound]);
  // One proposal or none: there is no pop to watch, and the step should not wait on the Sandbar for one.
  const { revealed, watched, markWatched } = titles.step;
  useEffect(() => { if (stage !== 'pop' && revealed && !watched) markWatched().catch(() => undefined); }, [stage, revealed, watched, markWatched]);

  const stuck = !bound && (!online || binding.failed);
  return (
    <SessionShell title={TITLE} me={me} partner={partner} partnerState={live.partnerState} onExit={onExit} menu={bound ? undefined : <YarnMenu flow={flow} />}>
      <div className="flex flex-col gap-6">
        {stage === 'pop' ? (
          <TitlePop flow={flow} instant={false} onDone={() => { if (twins) celebrate('hearts'); setTimeout(() => setStage('press'), twins ? 1_800 : 900); }} />
        ) : stage === 'summary' && book ? <Summary id={yarn.id} book={book} /> : (
          <>
            <Press title={book?.title} pages={flow.pages.length} />
            {stuck ? (
              <div className="flex flex-col gap-2">
                <p role="status" className="text-center font-semibold text-ink-2">{BINDING_OFFLINE}</p>
                <Button block onClick={() => setReading(true)}>Read the pages</Button>
                {online ? <Button block variant="secondary" loading={binding.busy} onClick={() => void binding.bind()}>Try again</Button> : null}
              </div>
            ) : null}
          </>
        )}
      </div>
      {reading ? <LoosePages yarn={yarn} pages={flow.pages} onClose={() => setReading(false)} /> : null}
    </SessionShell>
  );
}

/** Kept apart from the screens so that the yarn screen can tell which views belong to the same moment. */
export const isCeremony = (view: Flow['view']): boolean => view === 'binding' || view === 'bound';
