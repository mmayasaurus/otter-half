// The cards on the tables: the kit's ItemCard with one spoken name, wish and ownership marks, and a long-press heart.
import { Heart } from 'lucide-react';
import { useRef } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import { haptics } from '@/core/fx';
import { OtterAvatar } from '@/kits/pet-otter-kit';
import { ItemCard, PriceTag, getItem, itemName } from '@/kits/pet-goods-kit';
import type { ItemId } from '@/kits/pet-goods-kit';
import type { Member } from '@/core/sdk';
import { COPY, KIND_WORD, RARITY_WORD } from '../content/copy';
import { actionsFor, formOf } from '../logic/availability';
import { LONG_PRESS_MOVE_PX, LONG_PRESS_MS } from '../logic/constants';
import type { MarketCtx, TableSlot } from '../logic/types';
import './market.css';

export interface StallGridProps {
  slots: readonly TableSlot[];
  ctx: MarketCtx;
  partner: Member | null;
  onOpen(itemId: ItemId, variant?: string): void;
  onHeart(itemId: ItemId): void;
  /** The cards turn over one after another, from this place in the row; left out, they simply lie there. */
  dealt?: { from: number; reduced: boolean };
  /** Sits in the free place of an odd table, or peeks over the edge below an even one. */
  corner?: ReactNode;
}

export function StallGrid({ slots, dealt, corner, ...rest }: StallGridProps): ReactNode {
  return (
    <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3 p-0">
      {slots.map((s, i) => (
        <li key={`${s.itemId}#${s.variant ?? ''}`} className={dealt ? (dealt.reduced ? 'tm-fade' : 'tm-flip') : undefined}
          style={dealt && !dealt.reduced ? { animationDelay: `${(dealt.from + i) * 60 + 260}ms` } : undefined}>
          <MarketCard slot={s} {...rest} />
        </li>
      ))}
      {corner && slots.length % 2 === 1 && <li aria-hidden="true" className="pointer-events-none -mr-4 flex items-end justify-center overflow-hidden">{corner}</li>}
    </ul>
  );
}

function MarketCard({ slot, ctx, partner, onOpen, onHeart }: { slot: TableSlot } & Omit<StallGridProps, 'slots' | 'dealt' | 'corner'>): ReactNode {
  const press = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);
  const held = useRef(false);
  const { itemId, variant } = slot;
  const def = getItem(itemId);
  if (!def?.price) return null;

  const form = formOf(def, variant);
  const acts = actionsFor(def, variant, ctx);
  const mine = ctx.owns(itemId, ctx.me, form);
  const raft = ctx.owns(itemId, 'raft', form);
  const theirs = partner !== null && ctx.owns(itemId, partner.id, form);
  const wished = ctx.myWishes.includes(itemId);
  const wanted = partner !== null && ctx.partnerWishes.includes(itemId);
  const label = [
    itemName(itemId, variant), KIND_WORD[def.kind], RARITY_WORD[def.rarity], COPY.price(acts.price, acts.currency),
    mine ? COPY.card.ownYours : raft ? COPY.card.ownRaft : null, wished ? COPY.card.wished : null,
    wanted ? COPY.card.onTheirs(partner.name) : null, theirs ? COPY.card.partnerHas(partner.name) : null,
  ].filter(Boolean).join(', ');

  const drop = (): void => { if (press.current) clearTimeout(press.current.timer); press.current = null; };
  const down = (e: PointerEvent): void => {
    held.current = false;
    drop();
    if (acts.heart === 'no') return;
    press.current = {
      x: e.clientX, y: e.clientY,
      timer: setTimeout(() => { held.current = true; press.current = null; haptics.tap(); onHeart(itemId); }, LONG_PRESS_MS),
    };
  };
  const move = (e: PointerEvent): void => {
    if (press.current && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > LONG_PRESS_MOVE_PX) drop();
  };
  const click = (): void => {
    if (held.current) { held.current = false; return; }
    onOpen(itemId, variant);
  };
  return (
    <button type="button" aria-label={label} data-item={itemId} onClick={click} onContextMenu={(e) => e.preventDefault()}
      onPointerDown={down} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} onPointerLeave={drop}
      className="flex h-full w-full touch-pan-y rounded-card text-left select-none transition-transform duration-150 ease-squish active:scale-[0.97] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-tone">
      <ItemCard itemId={itemId} {...(variant ? { variant } : {})} wished={wished} owned={mine ? COPY.card.yours : raft ? COPY.card.raft : false} className="h-full"
        footer={(
          <span className="flex w-full flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <PriceTag price={def.price} affordable={ctx.wallet[acts.currency] >= acts.price} />
            {wanted && <span className="inline-flex items-center gap-1 text-accent"><Heart size={14} fill="currentColor" aria-hidden="true" /><OtterAvatar memberId={partner.id} size={24} /></span>}
            {theirs && <span className="text-xs text-ink-2">{COPY.card.partnerHas(partner.name)}</span>}
          </span>
        )} />
    </button>
  );
}
