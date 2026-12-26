// Melds on the table: overlapped groups that wrap, with a bar that says whose they are.
import type { JSX, ReactNode } from 'react';
import { cx } from '@/core/ui';
import { KitStyles } from './KitStyles';
import { CardView } from './PlayingCard';
import { heightOf, widthOf } from './geometry';
import { meldKind } from './melds';
import { GROUP_PAD } from './room';
import { StyleScope, useCardStyle } from './style';
import { TEXT } from './text';
import { HIDDEN, type CardId, type Seat } from './types';

export interface MeldRowProps {
  melds: CardId[][];
  /** A bar under each group: solid for seat 0, dotted for seat 1. */
  owner?: Seat;
  onMeldTap?(i: number): void;
  /** Melds that glow as lay-off targets. When given, only these can be tapped. */
  highlight?: number[];
  /** Cards that get the 'new' mark (just laid off). */
  fresh?: CardId[];
  /** An unmatched group drawn after the melds, washed out, with its label. */
  loose?: { cards: CardId[]; label: string };
  size?: 'sm' | 'md';
  rotated?: boolean;
  /** Default 'melds'. */
  zone?: string;
  label?: string;
}

/** The owner's bar and the space above it. */
const BAR = 7;

export function MeldRow(p: MeldRowProps): JSX.Element {
  const style = useCardStyle();
  const size = p.size ?? 'sm';
  const w = widthOf(size);
  const h = heightOf(w);
  const strip = size === 'sm' ? 18 : 26;
  const mirrored = style.leftHanded;
  const bar = p.owner !== undefined ? BAR : 0;

  const fan = (cards: CardId[], slot: number, extra: { fade?: number }): ReactNode => (
    <span className="relative block" style={{ width: w + strip * Math.max(0, cards.length - 1), height: h }}>
      {cards.map((c, i) => (
        <span key={`${c}-${i}`} className="absolute top-0" style={{ left: i * strip, zIndex: mirrored ? cards.length - i : i }}>
          <CardView quiet id={c} size={w} fade={extra.fade} mark={p.fresh?.includes(c) ? 'new' : undefined} markStrip={i < cards.length - 1 ? strip : undefined} anchor={{ slot: slot + i }} />
        </span>
      ))}
    </span>
  );

  let slot = 0;
  const kindOf = (cards: CardId[]) => (cards.includes(HIDDEN) ? null : meldKind(cards, { aceHigh: 'both' }));

  return (
    <StyleScope style={style}>
      <div
        role="group"
        aria-label={p.label ?? TEXT.melds}
        data-tc-zone={p.zone ?? 'melds'}
        data-tc-width={w}
        data-tc-height={h}
        data-tc-strip={strip}
        data-tc-tall={h + bar + 2 * GROUP_PAD}
        data-tc-turned={p.rotated ? '' : undefined}
        className={cx('isolate flex w-full flex-wrap items-end justify-center gap-x-2.5 gap-y-1.5', p.rotated && 'rotate-180')}
      >
        <KitStyles />
        {p.melds.map((cards, i) => {
          const from = slot;
          slot += cards.length;
          const glowing = p.highlight?.includes(i) ?? false;
          const tappable = !!p.onMeldTap && (p.highlight === undefined || glowing);
          const body = (
            <>
              <span className="relative block">
                {fan(cards, from, {})}
                {glowing && <span className="tck-ring tck-glow -inset-[3px]! ring-[3px] ring-accent ring-inset" style={{ borderRadius: w * 0.09 + 3, zIndex: 30 }} />}
              </span>
              {p.owner !== undefined && (
                <span className={cx('mt-1 block w-full border-t-[3px]', p.owner === 0 ? 'border-solid border-primary' : 'border-dotted border-accent')} data-owner={p.owner} />
              )}
            </>
          );
          const shared = { 'data-tc-group': '', 'aria-label': TEXT.meldName(kindOf(cards), cards), className: 'block flex-none rounded-lg p-0.5' };
          return tappable ? (
            <button key={i} type="button" onClick={() => p.onMeldTap!(i)} {...shared} className={cx(shared.className, 'cursor-pointer')}>
              {body}
            </button>
          ) : (
            <span key={i} role="img" {...shared}>
              {body}
            </span>
          );
        })}
        {/* Holds the height of an empty row. The animator opens room for new melds in front of it. */}
        <span data-tc-land="" aria-hidden="true" className="pointer-events-none -ml-2.5 inline-block flex-none" style={{ width: 0, height: h + bar + 2 * GROUP_PAD }} />
        {p.loose && p.loose.cards.length > 0 && (
          <span role="img" aria-label={TEXT.looseName(p.loose.label, p.loose.cards)} className="block flex-none p-0.5">
            <span className="mb-0.5 block text-center text-xs font-bold text-ink-2">{p.loose.label}</span>
            {fan(p.loose.cards, slot, { fade: 0.4 })}
          </span>
        )}
      </div>
    </StyleScope>
  );
}
