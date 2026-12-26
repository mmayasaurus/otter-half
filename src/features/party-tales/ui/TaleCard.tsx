// A tale on the shelf.
import type { JSX } from 'react';
import { Chip, cx } from '@/core/ui';
import { DepthBadge } from '@/kits/party-stage-kit';
import { MOOD_LABELS } from '@/kits/party-deck-kit';
import { Cover } from '../art/covers';
import type { TaleCard as Card } from '../content';
import { LOBBY, about, endingsLine, minutesOf } from '../strings';

/** Filled for an ending you found, hollow for one you have not. Always said in words beside it. */
export function EndingPips({ found, of }: { found: number; of: number }): JSX.Element {
  return (
    <span className="inline-flex items-center gap-2 text-[0.8125rem] font-bold text-ink-2">
      <span aria-hidden="true" className="inline-flex gap-1">
        {Array.from({ length: of }, (_, i) => (
          <span key={i} className={cx('h-3 w-3 rounded-full border-2', i < found ? 'border-shell bg-shell' : 'border-line-strong')} />
        ))}
      </span>
      {endingsLine(found, of)}
    </span>
  );
}

export function TaleCard({ card, found, featured = false, onOpen }: { card: Card; found: number; featured?: boolean; onOpen: () => void }): JSX.Element {
  const mood = card.mood?.[0];
  return (
    <button type="button" onClick={onOpen} data-tale={card.id}
      className={cx('block w-full overflow-hidden rounded-card bg-surface text-left text-ink shadow-card transition-transform duration-150 ease-squish active:scale-[.985]', !featured && 'flex items-stretch')}>
      <span className={cx('relative block overflow-hidden', featured ? 'aspect-[16/8.4] w-full' : 'w-[34%] flex-none')}>
        <Cover thumb={!featured} cover={card.cover} className="absolute inset-0 h-full w-full" />
        {featured ? <span className="absolute left-3 top-3 rounded-pill bg-surface px-3 py-1 text-[0.8125rem] font-extrabold text-ink shadow-card">{LOBBY.pick}</span> : null}
      </span>
      <span className={cx('flex min-w-0 flex-1 flex-col gap-1.5', featured ? 'p-4' : 'p-3.5')}>
        <span className={cx('font-display font-semibold leading-tight [overflow-wrap:anywhere]', featured ? 'text-[1.4375rem]' : 'text-[1.125rem]')}>{card.title}</span>
        <span className="text-[0.9375rem] leading-snug text-ink-2">{card.text}</span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <span className="text-[0.8125rem] font-bold text-ink-2">{about(minutesOf(card.words))}</span>
          {mood ? <Chip size="sm">{MOOD_LABELS[mood]}</Chip> : null}
          <DepthBadge depth={card.depth} />
        </span>
        <EndingPips found={found} of={card.endings} />
      </span>
    </button>
  );
}
