import type { Ref } from 'react';
import { Flag } from 'lucide-react';
import { cx } from '@/core/ui';
import { PartnerOtter, type OtterMood, type Who } from '@/kits/party-stage-kit';

/** Both otters and both scores. The one who picks the category wears a small flag. */
export function ScoreStrip({ people, scores, picker, moods, refs, note }: {
  people: readonly [Who, Who]; scores: readonly [number, number]; picker?: 0 | 1;
  moods?: readonly [OtterMood, OtterMood]; refs?: readonly [Ref<HTMLSpanElement>, Ref<HTMLSpanElement>]; note?: string;
}) {
  return (
    <div data-scores={scores.join('-')} className="flex items-center gap-2 rounded-card bg-surface-2 px-3 py-2">
      {people.map((who, i) => (
        <div key={who.id} className={cx('flex min-w-0 flex-1 items-center gap-2', i === 1 && 'order-3 flex-row-reverse text-right')}>
          <PartnerOtter who={who} size={40} mood={moods?.[i] ?? 'idle'} silent />
          <span className="min-w-0">
            <span className={cx('flex items-center gap-1 text-sm font-bold text-ink-2', i === 1 && 'flex-row-reverse')}>
              <span className="truncate">{who.name}</span>
              {picker === i ? <Flag size={14} className="flex-none text-tone" role="img" aria-label="picks the category" /> : null}
            </span>
            <span ref={refs?.[i]} className="nums block font-display text-xl font-semibold leading-tight text-ink">{scores[i]}</span>
          </span>
        </div>
      ))}
      <span className="order-2 flex-none px-1 text-center text-xs font-bold text-ink-3">{note ?? ''}</span>
    </div>
  );
}
