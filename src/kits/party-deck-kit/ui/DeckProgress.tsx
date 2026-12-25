import { Skeleton } from '@/core/ui';
import { tideName } from '../constants';
import { progressPhrase } from '../logic/seen';
import type { Deck } from '../types';
import { useDeck } from '../useDeck';
import { Water } from './Water';

/** What a screen reader hears as the position: one value per phrase, so it says no more than the phrase does. */
const STEP: Record<string, number> = { 'fresh deck': 0, 'just dipped in': 10, 'wading in': 30, 'about halfway': 50,
  'well past halfway': 75, 'nearly through': 95 };

/** How far through the tide the couple is: a filling meter and a phrase, never a count. */
export function DeckProgress({ deck, compact = false }: { deck: Deck<unknown>; compact?: boolean }) {
  const { status, progress, cycle } = useDeck(deck);
  if (status === 'loading') return <Skeleton height={compact ? 24 : 36} className="rounded-pill" />;
  const phrase = progressPhrase(progress);
  const name = tideName(cycle);
  const tide = name[0].toUpperCase() + name.slice(1);
  const step = STEP[phrase];
  return (
    <div>
      <div role="progressbar" aria-label={deck.def.title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={step}
        aria-valuetext={`${tide}, ${phrase}`}
        className={`relative overflow-hidden rounded-pill border border-line-strong bg-surface-2 ${compact ? 'h-6' : 'h-9'}`}>
        {/* The water starts at the left edge and fills to the right, with a wave along its top. */}
        <div className="absolute inset-y-0 left-0 overflow-hidden rounded-pill transition-[width] duration-700 ease-glide"
          style={{ width: progress > 0 ? `max(${progress * 100}%, 1.5rem)` : 0 }}>
          <Water level={0.74} crestHeight={compact ? 5 : 8} />
        </div>
      </div>
      {!compact && <p className="mt-1.5 text-sm text-ink-2">{tide} · {phrase}</p>}
    </div>
  );
}
