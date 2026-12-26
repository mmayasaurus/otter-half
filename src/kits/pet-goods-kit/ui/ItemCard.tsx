import { Heart } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from '@/core/ui';
import { ItemArt } from '../art/ItemArt';
import { getItem, itemName } from '../catalog';
import { S } from '../strings';
import type { ItemCardProps } from '../types';
import { Plate, RarityDot } from './bits';

export function ItemCard({ itemId, variant, owned, wished = false, onPress, footer, layout = 'tile', badge, meta, className }: ItemCardProps): ReactNode {
  const def = getItem(itemId);
  const art = { itemId, decorative: true, ...(variant ? { variant } : {}), ...(meta ? { meta } : {}) };
  const ribbon = owned ? (
    <span className="rounded-pill bg-good-soft px-2 py-0.5 text-xs font-bold text-ink">{typeof owned === 'string' ? owned : S.yours}</span>
  ) : null;
  const heart = wished ? (
    <span className="inline-flex text-accent"><Heart size={16} fill="currentColor" aria-hidden="true" /><span className="sr-only">{S.wished}</span></span>
  ) : null;
  const name = (
    <span className="min-w-0 text-sm font-bold leading-tight text-ink [overflow-wrap:anywhere]">{itemName(itemId, variant, meta)}</span>
  );
  const tagged = Boolean(badge || ribbon);
  const dot = def ? <RarityDot rarity={def.rarity} /> : null;

  const body = layout === 'row' ? (
    <>
      <Plate className="size-14"><ItemArt {...art} size={46} /></Plate>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-1.5">{dot}{name}</span>
        {footer}
      </span>
      <span className="flex shrink-0 items-center gap-2">{badge}{heart}{ribbon}</span>
    </>
  ) : (
    <>
      <Plate className={cx('relative min-h-29 w-full py-2.5', tagged && '!items-end !pb-2')}>
        {/* a tag has the top of the plate to itself, so tall things stand a little smaller under it */}
        <ItemArt {...art} size={tagged ? 74 : 84} />
        {tagged && <span className="absolute top-1.5 left-1.5 flex flex-wrap gap-1">{ribbon}{badge}</span>}
        {heart && <span className="absolute right-1.5 bottom-1.5">{heart}</span>}
      </Plate>
      <span className="flex items-start gap-1.5 px-0.5"><span className="mt-0.5 flex">{dot}</span>{name}</span>
      {footer && <span className="mt-auto flex flex-wrap items-center px-0.5">{footer}</span>}
    </>
  );
  const shell = cx(
    'min-h-11 min-w-0 rounded-card bg-surface text-left shadow-card',
    layout === 'row' ? 'flex w-full items-center gap-3 p-2 pr-3' : 'flex w-full flex-col gap-2 p-2 pb-2.5', className,
  );
  if (!onPress) return <div className={shell}>{body}</div>;
  return (
    <button type="button" onClick={onPress}
      className={cx(shell, 'transition-transform duration-150 ease-squish active:scale-[0.97] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-tone')}>
      {body}
    </button>
  );
}
