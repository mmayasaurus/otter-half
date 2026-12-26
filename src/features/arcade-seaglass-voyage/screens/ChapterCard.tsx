// An island, charted together: shown on the outro that finished it, and once on the other partner's chart.
import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { celebrate, sfx } from '@/core/fx';
import { Button, Card, OtterAvatar } from '@/core/ui';
import { useCalmEffects } from '@/kits/arcade-board-kit';
import { ALL_CHARTED, ALL_CHARTED_CAPPED, chapterInfo } from '../content/chapters';
import type { Voyage } from '../data/store';
import { OPEN_SEA } from '../logic/constants';
import { chapterTotals } from '../logic/chart';
import { campaignChapters, campaignLen } from '../logic/levels';
import { Landmark } from './map/Landmarks';

// Shown on the outro, an island's card is not shown again when the chart opens a moment later.
let shown = 0;
export const cardShown = (): number => shown;
export function showCard(chaptersDone: number): void { shown = Math.max(shown, chaptersDone); }

export function ChapterCard({ chapter, voyage, onOnward }: { chapter: number; voyage: Voyage; onOnward?: () => void }) {
  const { chart, me, partner } = voyage;
  const calm = useCalmEffects();
  const box = useRef<HTMLDivElement>(null);
  const info = chapterInfo(chapter);
  const totals = chapterTotals(chart.marks, chapter, campaignLen());
  const last = chapter >= campaignChapters() - 1;
  useEffect(() => {
    sfx.play('levelup');
    if (!calm) celebrate('confetti', { origin: box.current });
  }, [calm]);
  return (
    <Card padded={false} className="overflow-hidden" data-testid="sgv-chapter-card">
      <div ref={box} className="relative flex items-end justify-center gap-1 px-4 pt-4" style={{ background: `var(--oh-${info.tint})` }}>
        <span className="sgv-bob"><OtterAvatar look={me.otter} size={56} mood="excited" /></span>
        <Landmark id={info.landmark} size={150} flag />
        {partner && <span className="sgv-bob"><OtterAvatar look={partner.otter} size={56} mood="excited" /></span>}
        {partner && <PawsAcross mine={me.otter.fur} theirs={partner.otter.fur} calm={calm} />}
      </div>
      <div className="flex flex-col gap-2 p-4 text-center">
        <p className="font-display text-xl leading-tight">{info.name}, {partner ? 'charted together' : 'charted'}</p>
        <p className="text-ink-2">{info.arrival}</p>
        <p className="text-sm font-bold nums">
          You {totals.me} ★{partner ? ` · ${partner.name} ${totals.partner} ★ · ${totals.paired} paired` : ''}
        </p>
        <p className="text-sm text-ink-2">{last ? (OPEN_SEA ? ALL_CHARTED : ALL_CHARTED_CAPPED) : `Next: ${chapterInfo(chapter + 1).name}`}</p>
        {onOnward && <Button block className="mt-2" onClick={onOnward}>Onward</Button>}
      </div>
    </Card>
  );
}

/** Two paws reaching across the water and meeting in the middle, the way sea otters keep from drifting apart. */
function PawsAcross({ mine, theirs, calm }: { mine: string; theirs: string; calm: boolean }) {
  const arm = (d: string, colour: string) => (
    <><path d={d} fill="none" stroke="#22405C" strokeWidth="15" strokeLinecap="round" /><path d={d} fill="none" stroke={colour} strokeWidth="10" strokeLinecap="round" /></>
  );
  const reach = (from: number, delay: number) => ({
    initial: calm ? false as const : { x: from, opacity: 0 }, animate: { x: 0, opacity: 1 },
    transition: { type: 'spring' as const, stiffness: 260, damping: 15, delay },
  });
  return (
    <svg viewBox="0 0 176 44" width={176} height={44} className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 overflow-visible" aria-hidden="true">
      <motion.g {...reach(-40, 0.45)}>{arm('M6 34C34 38 60 34 84 24', mine)}</motion.g>
      <motion.g {...reach(40, 0.45)}>{arm('M170 34C142 38 116 34 92 24', theirs)}</motion.g>
      <motion.path
        d="M88 8c-3-6-12-4-10 3 1 4 6 6 10 9 4-3 9-5 10-9 2-7-7-9-10-3z" fill="#F0705A" stroke="#22405C" strokeWidth="2.5" strokeLinejoin="round"
        style={{ transformOrigin: '88px 14px' }} initial={calm ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 12, delay: 0.85 }}
      />
    </svg>
  );
}
