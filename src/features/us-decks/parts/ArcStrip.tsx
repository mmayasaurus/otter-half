// The shape of the evening: small water, fuller water, a little sun to land on. No numbers, no names of depths;
// the header says where you are, so this is for the eyes only.
import type { ReactElement } from 'react';
import type { DealtCard } from '@/kits/us-prompt-kit';
import { COPY } from '../copy';

export function ArcStrip({ cards, at }: { cards: readonly Pick<DealtCard, 'role'>[]; at: number }): ReactElement {
  const last = cards.length - 1;
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="dk-arc" aria-hidden="true">
        {cards.map((card, i) => (
          <span key={i} className="dk-arc__mark" data-seen={i < at} data-now={i === at} data-sun={i === last ? '' : undefined}>
            {i === last ? <Sun on={i === at} /> : <Water full={card.role !== 'warm-up'} on={i <= at} />}
          </span>
        ))}
      </div>
      {last > 0 && at === last - 1 && <p className="text-center text-sm text-ink-2">{COPY.oneMore}</p>}
    </div>
  );
}

function Water({ full, on }: { full: boolean; on: boolean }): ReactElement {
  const rows = full ? [7.5, 12, 16.5] : [12];
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={on ? 3 : 2} strokeLinecap="round">
      {rows.map((y) => <path key={y} d={full ? `M3 ${y}q4.5-4 9 0t9 0` : `M6 ${y}q3-3 6 0t6 0`} />)}
    </svg>
  );
}

function Sun({ on }: { on: boolean }): ReactElement {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <path d="M6 17a6 6 0 0 1 12 0" fill={on ? 'currentColor' : 'none'} />
      <path d="M2.5 17h19M12 5v2.5M4.5 9l1.5 1.5M19.5 9 18 10.5" />
    </svg>
  );
}
