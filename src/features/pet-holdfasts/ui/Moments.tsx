// "Since you were here": at most two cards, one after the other, then they are gone.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { COPY } from '../content/copy';
import { playlist } from '../logic/seen';
import type { Moment } from '../logic/seen';
import { fill } from '../logic/text';
import { LanternGlyph } from './Glyphs';

const STAY_MS = 5000;

function lineOf(m: Moment, title: string): string {
  if (m.kind === 'canopy') return fill(COPY.sinceCanopy, { title });
  if (m.kind === 'frond') return fill(COPY.sinceFrond, { title });
  return fill(COPY.sinceLantern, { title });
}

export function Moments({ moments, titleOf, onCanopy }: { moments: readonly Moment[]; titleOf(id: string): string | undefined; onCanopy(id: string): void }): ReactNode {
  const reduced = useReducedMotion();
  const [{ cards, rest }] = useState(() => playlist(moments));
  const [at, setAt] = useState(0);
  const card = cards[at];
  const last = at === cards.length - 1;
  useEffect(() => {
    if (!card) return;
    if (card.kind === 'canopy') onCanopy(card.itemId);
    const timer = setTimeout(() => setAt((n) => n + 1), STAY_MS);
    return () => clearTimeout(timer);
  }, [card]); // eslint-disable-line react-hooks/exhaustive-deps
  const more = !last ? '' : rest.other > 0 ? COPY.sinceMore : rest.lanterns === 1 ? COPY.sinceMoreLantern : rest.lanterns > 1 ? fill(COPY.sinceMoreLanterns, { n: rest.lanterns }) : '';
  const title = card && titleOf(card.itemId);
  return (
    <div role="status" aria-live="polite">
      <AnimatePresence mode="wait">
        {card && title && (
          <motion.button key={at} type="button" onClick={() => setAt((n) => n + 1)} className="mb-3 flex w-full items-center gap-3 rounded-card border border-line bg-shell-soft p-3.5 text-left shadow-card"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -14, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={reduced ? { duration: 0.2 } : { type: 'spring', stiffness: 380, damping: 26 }}>
            {card.kind === 'lantern' ? <LanternGlyph state="lit" size={34} /> : <span className="text-2xl" aria-hidden="true">🌿</span>}
            <span className="min-w-0">
              <span className="block text-xs font-bold text-ink-2">{COPY.sinceTitle}</span>
              <span className="block font-bold break-words text-ink">{lineOf(card, title)}</span>
              {more && <span className="block text-sm text-ink-2">{more}</span>}
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
