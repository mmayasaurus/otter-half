// The grid of the bag. Up to eighty small drawings, so a cell renders again only when its own thing changes.
import { memo } from 'react';
import { Check, Pin } from 'lucide-react';
import { ItemIcon } from '@/kits/rpg-art';
import { COPY } from '../copy';
import { useGear } from '../gear-context';
import type { Bag } from '../gear-context';
import { viewItem } from '../logic/adapt';
import { badgeOf } from '../logic/bag';
import type { Badge } from '../logic/bag';
import type { ItemInstance } from '@/kits/rpg-engine';
import { RibbonGlyph, spokenName } from './bits';

const SPOKEN: Record<Badge, string> = { worn: COPY.badgeWorn, new: COPY.badgeNew, gift: COPY.badgeGift, kept: COPY.badgeKept };

const Cell = memo(function Cell({ item, art, name, badge, onItem }: { item: ItemInstance; art: string; name: string; badge?: Badge; onItem(uid: string): void }) {
  return (
    <button type="button" className="gear-cell" data-worn={badge === 'worn' || undefined} aria-label={badge ? `${name}, ${SPOKEN[badge]}` : name} onClick={() => onItem(item.uid)}>
      <ItemIcon baseId={item.baseId} art={art} rarity={item.rarity} plus={item.plus} twin={Boolean(item.twinOf)} size={48} />
      {badge && (
        <span className="gear-badge" data-badge={badge} aria-hidden="true">
          {badge === 'worn' ? <Check size={14} strokeWidth={3.2} /> : badge === 'gift' ? <RibbonGlyph size={12} /> : badge === 'kept' ? <Pin size={12} strokeWidth={2.6} /> : null}
        </span>
      )}
    </button>
  );
});

export function ItemGrid({ items, bag, mine, onItem }: { items: ItemInstance[]; bag: Bag; mine: boolean; onItem(uid: string): void }) {
  const { c, seen, pins, marksReady } = useGear();
  return (
    <ul className="gear-grid" aria-label={COPY.gridLabel} data-testid="grid">
      {items.map((item) => {
        const v = viewItem(item, c);
        const badge = badgeOf(item, { worn: bag.wornSet, seen, pins, mine: mine && marksReady });
        return <li key={item.uid}><Cell item={item} art={v.art} name={spokenName(v)} badge={badge} onItem={onItem} /></li>;
      })}
    </ul>
  );
}
