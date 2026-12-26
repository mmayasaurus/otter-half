// "What about this one?" (spec 3.2): the sky dims and one star comes down a thread of light into a card.
import { useState, type ReactElement } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Button, Menu, Sheet } from '@/core/ui';
import { openRef } from '@/kits/us-common-kit';
import { canPlan, plan } from '../actions';
import { KEY } from '../constants';
import { CATEGORY } from '../content/categories';
import { monthYear } from '../copy';
import { useDreams, useWishesApp } from '../hooks';
import { eligibleDreams, pickSpotlight, withRecent } from '../logic/dreams';
import { dreamRef, routes } from '../refs';
import { StarShape, WantMarks } from './common';
import { SkyBox } from './Sky';

/** Openings and "Another one" presses in this session: part of the seed, so every press is a new draw. */
let taps = 0;

export function useSpotlight(): { id: string | null; draw(): void; close(): void } {
  const { me, today } = useWishesApp();
  const { open } = useDreams();
  const [recent, setRecent] = useMySetting<string[]>(KEY.spotlight, []);
  const [id, setId] = useState<string | null>(null);
  const draw = (): void => {
    const hit = pickSpotlight(open, { at: now(), seed: `${today}.${me.id}.${++taps}`, recent });
    if (!hit) return;
    setId(hit.id);
    setRecent(withRecent(recent, hit.id)).catch(() => undefined); // only costs a repeat; the platform reports refusals
    sfx.play('flip');
  };
  return { id, draw, close: () => setId(null) };
}

export function Spotlight({ id, onAnother, onClose }: { id: string | null; onAnother(): void; onClose(): void }): ReactElement {
  const { go } = useNav();
  const { open } = useDreams();
  const reduced = useReducedMotion();
  const row = open.find((r) => r.id === id);
  return (
    <Sheet open={row !== undefined} onClose={onClose} title="What about this one?" padded={false}>
      {row && (
        <div className="px-5 pb-5">
          <SkyBox height={104} className="overflow-hidden rounded-card">
            <AnimatePresence mode="wait">
              <motion.div key={row.id} className="absolute top-0 left-1/2 flex w-10 -translate-x-1/2 flex-col items-center" initial={{ y: reduced ? 0 : -110, opacity: reduced ? 0 : 1 }} animate={{ y: 0, opacity: 1 }} exit={{ y: reduced ? 0 : -110, opacity: reduced ? 0 : 1 }} transition={{ duration: reduced ? 0.15 : 0.42, ease: 'easeOut' }}>
                <span className="h-12 w-0.5" style={{ background: 'linear-gradient(transparent, #ffd97a)' }} />
                <StarShape size={38} color="#fff4d6" />
              </motion.div>
            </AnimatePresence>
          </SkyBox>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={row.id} initial={{ opacity: 0, y: reduced ? 0 : -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} className="py-4 text-center" data-spotlight={row.id}>
              <h3 className="font-display text-2xl leading-tight font-semibold text-balance text-ink">{row.data.title}</h3>
              {row.data.why && <p className="mt-2 whitespace-pre-line text-ink-2">{row.data.why}</p>}
              <p className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm font-semibold text-ink-2">
                <span>{CATEGORY[row.data.cat].emoji} {CATEGORY[row.data.cat].label}</span>
                <span>Up there since {monthYear(row.data.createdAt)}</span>
                <WantMarks wants={row.data.wants} />
              </p>
            </motion.div>
          </AnimatePresence>
          <div className="flex flex-col gap-2">
            <Menu
              label="Let's do it"
              items={[
                canPlan() && { label: 'Plan it in Calendar', icon: '📅', onSelect: () => plan(row) },
                { label: 'Talk about it', icon: '💬', onSelect: () => openRef(dreamRef(row.id, row.data.title), { thread: true }) },
                { label: 'We already did it', icon: '✨', onSelect: () => go(routes.done(row.id)) },
              ]}
              trigger={(p) => <Button block {...p}>Let's do it</Button>}
            />
            <div className="flex gap-2">
              {eligibleDreams(open, now()).length > 1 && <Button className="flex-1" variant="secondary" onClick={onAnother}>Another one</Button>}
              <Button className="flex-1" variant="ghost" onClick={onClose}>Leave it up there</Button>
            </div>
          </div>
        </div>
      )}
    </Sheet>
  );
}
