// One card of a report: a scene, a title, a sentence, and for the number card its figure.
import { useRef } from 'react';
import { ChevronRight } from 'lucide-react';
import { celebrate, sfx } from '@/core/fx';
import { go } from '@/core/nav';
import type { ReportCard } from '../types';
import { num, text } from '../strings';
import { Scene } from './Scenes';
import { useCountUp } from './parts';

function Figure({ n, label, lively, burst }: { n: number; label: string; lively: boolean; burst: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const shown = useCountUp(n, () => {
    if (!lively) return;
    sfx.play('tick');
    if (burst) celebrate('shells', { origin: ref.current, count: 14, power: 0.6, spread: 360 });
  });
  return (
    <div ref={ref} className="nums font-display text-[3.5rem] leading-none font-semibold text-tone">
      <span aria-hidden="true">{num(lively ? shown : n)}</span>
      <span className="sr-only">{`${num(n)} ${label}`}</span>
    </div>
  );
}

const TONE = { moment: 'cove', number: 'adventure', suggestion: 'play', waiting: 'together', new: 'adventure' } as const;
const LINK_LABEL = { moment: 'btn.seeMoment', number: null, suggestion: 'btn.takeUsThere', waiting: null, new: null } as const;

export function ReportCardView({ card, lively = false }: { card: ReportCard; lively?: boolean }) {
  const label = card.key === 'moment.feed' || card.slot === 'suggestion' ? LINK_LABEL[card.slot] : null;
  const body = (
    <>
      <Scene scene={card.scene} n={card.big} />
      <div className="flex flex-1 flex-col items-center gap-2 px-5 pt-5 pb-5 text-center">
        {card.big !== undefined && (
          <Figure key={card.key} n={card.big} label={card.title} lively={lively} burst={card.key.endsWith('.past')} />
        )}
        <h2 className="font-display text-2xl leading-tight font-semibold text-balance text-ink" aria-hidden={card.big !== undefined || undefined}>
          {card.title}
        </h2>
        <p className="text-lg leading-snug text-pretty text-ink-2">{card.line}</p>
        {card.link && label && (
          <span className="mt-2 inline-flex items-center gap-1 font-bold text-tone">
            {text(label)}
            <ChevronRight size={18} strokeWidth={2.6} aria-hidden="true" />
          </span>
        )}
      </div>
    </>
  );
  const link = card.link;
  return (
    <article data-tone={TONE[card.slot]} data-slot={card.slot} className="oh-card overflow-hidden" data-variant="raised" data-pad="none">
      {link ? (
        <button type="button" onClick={() => go(link)} className="flex w-full flex-col text-left">{body}</button>
      ) : (
        <div className="flex flex-col">{body}</div>
      )}
    </article>
  );
}
