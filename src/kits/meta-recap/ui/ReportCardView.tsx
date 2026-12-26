// One card of a report: a scene, a title, a sentence, for the number card its figure, and the way to where it came from.
import { useRef } from 'react';
import { ChevronRight } from 'lucide-react';
import { celebrate, sfx } from '@/core/fx';
import { go } from '@/core/nav';
import type { ReportCard } from '../types';
import { num, text, type StringKey } from '../strings';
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

function linkLabel(card: ReportCard): StringKey {
  if (card.slot === 'suggestion') return 'btn.takeUsThere';
  if (card.slot === 'number') return card.link === '/purse' ? 'btn.seePurse' : card.link === '/report' ? 'btn.seeShelf' : 'btn.seeNumbers';
  return card.key === 'moment.feed' ? 'btn.seeMoment' : 'btn.floatHome';
}

/** The whole card as one sentence, for the live region of the reveal. */
export function spokenCard(card: ReportCard): string {
  const title = card.big === undefined ? card.title : `${num(card.big)} ${card.title}`;
  return `${title}. ${card.line}`;
}

export function ReportCardView({ card, lively = false }: { card: ReportCard; lively?: boolean }) {
  const { link } = card;
  const milestone = card.key.endsWith('.past') || card.key.endsWith('.exact');
  return (
    <article data-tone={TONE[card.slot]} data-slot={card.slot} className="oh-card relative overflow-hidden" data-variant="raised" data-pad="none">
      <Scene scene={card.scene} n={card.big} />
      <div className="flex flex-col items-center gap-2 px-5 pt-5 pb-4 text-center">
        {card.big !== undefined && <Figure key={card.key} n={card.big} label={card.title} lively={lively} burst={milestone} />}
        <h2 className="font-display text-2xl leading-tight font-semibold text-balance text-ink" aria-hidden={card.big !== undefined || undefined}>
          {card.title}
        </h2>
        <p className="text-lg leading-snug text-balance text-ink-2">{card.line}</p>
        {link && (
          // The button's own ::after covers the card: a tap anywhere follows it, and the heading stays a heading.
          <button
            type="button"
            onClick={() => go(link)}
            className="inline-flex min-h-11 items-center gap-1 rounded-pill px-3 font-bold text-tone after:absolute after:inset-0 after:content-['']"
          >
            {text(linkLabel(card))}
            <ChevronRight size={18} strokeWidth={2.6} aria-hidden="true" />
          </button>
        )}
      </div>
    </article>
  );
}
