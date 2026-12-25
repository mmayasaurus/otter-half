// An island, charted together: shown on the outro that finished it, and once on the other partner's chart.
import { useEffect, useRef } from 'react';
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
      <div ref={box} className="flex items-end justify-center gap-1 px-4 pt-4" style={{ background: `var(--oh-${info.tint})` }}>
        <span className="sgv-bob"><OtterAvatar look={me.otter} size={56} mood="excited" /></span>
        <Landmark id={info.landmark} size={150} flag />
        {partner && <span className="sgv-bob"><OtterAvatar look={partner.otter} size={56} mood="excited" /></span>}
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
